// Zion contact form backend (AWS Lambda, Node 22, Function URL).
// Two actions, both POST with a JSON body:
//   { action: 'presign', files: [{ name, type, size }] }  -> returns upload URLs (files go straight to a private S3 bucket)
//   { action: 'submit', fields, answers, uploads, website, startedAt } -> emails the message (with the files attached) to the clinic
// Environment variables: BUCKET, FROM_EMAIL, TO_EMAIL, ALLOWED_ORIGINS (comma list), SES_REGION (optional)

import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { randomUUID } from 'node:crypto';

const { BUCKET, FROM_EMAIL, TO_EMAIL, ALLOWED_ORIGINS = 'https://zionpt.com,https://www.zionpt.com' } = process.env;
const s3 = new S3Client({});
const ses = new SESv2Client({ region: process.env.SES_REGION || process.env.AWS_REGION });
const recipients = (TO_EMAIL || '').split(',').map((x) => x.trim()).filter(Boolean); // one or more addresses, comma separated
const origins = ALLOWED_ORIGINS.split(',').map((s) => s.trim());

const MAX_FILES = 5;
const MAX_FILE = 10 * 1024 * 1024;
const MAX_TOTAL = 25 * 1024 * 1024; // SES allows 40 MB per message; base64 adds about 35%
const OK_EXT = ['pdf', 'jpg', 'jpeg', 'png', 'heic', 'doc', 'docx'];
const MIN_FILL_MS = 3000; // a person needs more than 3 seconds to fill the form

const clean = (v, max) => String(v ?? '').replace(/[\r\u0000]/g, '').trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/\s+/g, ' ');
const safeName = (n) => oneLine(n, 120).replace(/[^\w.\- ()]/g, '_') || 'file';
const extOf = (n) => (n.split('.').pop() || '').toLowerCase();

const reply = (status, body, origin) => ({
  statusCode: status,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': origins.includes(origin) ? origin : origins[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  const method = event.requestContext?.http?.method;
  if (method === 'OPTIONS') return reply(204, {}, origin);
  if (method !== 'POST') return reply(405, { error: 'Method not allowed' }, origin);
  if (!origins.includes(origin)) return reply(403, { error: 'Not allowed' }, origin);

  let data;
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    data = JSON.parse(raw || '{}');
  } catch {
    return reply(400, { error: 'Bad request' }, origin);
  }

  try {
    if (data.action === 'presign') return reply(200, await presign(data), origin);
    if (data.action === 'submit') return reply(200, await submit(data), origin);
    return reply(400, { error: 'Unknown action' }, origin);
  } catch (e) {
    if (e.status) return reply(e.status, { error: e.message }, origin);
    console.error('Unexpected error', e?.name); // never log message content: it can hold health information
    return reply(500, { error: 'Server error' }, origin);
  }
};

const fail = (status, message) => Object.assign(new Error(message), { status });

async function presign({ files }) {
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FILES) throw fail(400, 'Please attach up to 5 files.');
  let total = 0;
  const day = new Date().toISOString().slice(0, 10);
  const out = [];
  for (const f of files) {
    const name = safeName(f.name);
    const size = Number(f.size);
    if (!OK_EXT.includes(extOf(name))) throw fail(400, 'This file type is not allowed.');
    if (!Number.isFinite(size) || size <= 0 || size > MAX_FILE) throw fail(400, 'A file is too large (10 MB each).');
    total += size;
    if (total > MAX_TOTAL) throw fail(400, 'The files are too large together (25 MB in total).');
    const key = `uploads/${day}/${randomUUID()}/${name}`;
    const type = clean(f.type, 100) || 'application/octet-stream';
    const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: type, ContentLength: size }), { expiresIn: 600 });
    out.push({ key, url, type });
  }
  return { uploads: out };
}

async function submit(d) {
  // Bot traps: a hidden field that people never see, and a form that was sent too fast. Pretend it worked.
  if (clean(d.website, 200) !== '') return { ok: true };
  const started = Number(d.startedAt);
  if (!Number.isFinite(started) || Date.now() - started < MIN_FILL_MS) return { ok: true };

  const f = d.fields || {};
  const name = oneLine(f.name, 120);
  const email = oneLine(f.email, 200);
  const phone = oneLine(f.phone, 40);
  const location = oneLine(f.location, 80) || 'Any location or telehealth';
  const message = clean(f.message, 5000);
  const dob = oneLine(f.dob, 20);
  const insuranceName = oneLine(f.insuranceName, 120);
  const insuranceId = oneLine(f.insuranceId, 60);
  const bodyPart = oneLine(f.bodyPart, 120);
  const emailOk = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email);
  if (!name || !phone || (email && !emailOk)) throw fail(400, 'Please check your name, phone and email.');

  const answers = (Array.isArray(d.answers) ? d.answers : []).slice(0, 30)
    .map((a) => ({ label: oneLine(a.label, 120), value: clean(a.value, 2000) })).filter((a) => a.label && a.value);

  // Fetch the uploaded files from S3 so they can be attached.
  const keys = (Array.isArray(d.uploads) ? d.uploads : []).slice(0, MAX_FILES);
  const files = [];
  let total = 0;
  for (const key of keys) {
    if (typeof key !== 'string' || !key.startsWith('uploads/') || key.includes('..')) throw fail(400, 'Bad file.');
    const obj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    const buf = Buffer.from(await obj.Body.transformToByteArray());
    total += buf.length;
    if (buf.length > MAX_FILE || total > MAX_TOTAL) throw fail(400, 'Files are too large.');
    files.push({ name: key.split('/').pop(), type: obj.ContentType || 'application/octet-stream', buf });
  }

  const lines = [
    'New appointment request from the zionpt.com booking form',
    '',
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Email: ${email || '-'}`,
    `Date of birth: ${dob || '-'}`,
    `Insurance: ${insuranceName || '-'}`,
    `Insurance ID: ${insuranceId || '-'}`,
    `Part of body being treated: ${bodyPart || '-'}`,
    `Preferred location: ${location}`,
    ...answers.map((a) => `${a.label}: ${a.value}`),
    '',
    'Message:',
    message || '-',
    '',
    files.length ? `Attachments: ${files.map((x) => x.name).join(', ')}` : 'Attachments: none',
    '',
    email ? 'You can reply to this email to answer the patient.' : 'No email was given. Please call the patient on the phone number above.',
  ];
  const raw = buildMime({
    from: `Zion Physical Therapy Website <${FROM_EMAIL}>`,
    to: recipients.join(', '),
    replyTo: email ? `${word(name.replace(/[<>",]/g, ''))} <${email}>` : undefined,
    subject: `Appointment request from ${name}`,
    text: lines.join('\n'),
    files,
  });
  await ses.send(new SendEmailCommand({ FromEmailAddress: FROM_EMAIL, Destination: { ToAddresses: recipients }, Content: { Raw: { Data: raw } } }));
  // The files now live only in the email. Remove them from storage (a 1-day bucket rule is the backup).
  await Promise.all(keys.map((Key) => s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key })).catch(() => null)));
  return { ok: true };
}

const b64 = (buf) => Buffer.from(buf).toString('base64').replace(/(.{76})/g, '$1\r\n');
const word = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`);

function buildMime({ from, to, replyTo, subject, text, files }) {
  const boundary = `zion_${randomUUID()}`;
  const head = [
    `From: ${from}`, `To: ${to}`, ...(replyTo ? [`Reply-To: ${replyTo}`] : []), `Subject: ${word(subject)}`,
    'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${boundary}"`, '',
  ].join('\r\n');
  const parts = [`--${boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(Buffer.from(text, 'utf8'))}`];
  for (const f of files) {
    const n = word(f.name);
    parts.push(`--${boundary}\r\nContent-Type: ${f.type}; name="${n}"\r\nContent-Disposition: attachment; filename="${n}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(f.buf)}`);
  }
  return Buffer.from(`${head}\r\n${parts.join('\r\n')}\r\n--${boundary}--\r\n`);
}
