import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ContactField } from '../../data/contactFields';

type Rules = { maxFiles: number; maxMB: number; maxTotalMB: number; accept: string; label: string };
type Props = { endpoint: string; locations: string[]; extraFields?: ContactField[]; rules: Rules };
type State = 'idle' | 'sending' | 'sent' | 'error';

const field =
  'mt-2 block min-h-12 w-full rounded-lg border border-forest-900/25 bg-cream-50 px-4 py-3 text-forest-900 transition-colors placeholder:text-ink-muted/60 focus:border-forest-900';

export default function ContactForm({ endpoint, locations, extraFields = [], rules }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');
  const startedAt = useRef(Date.now()); // bot trap: forms sent within seconds are dropped by the server
  useEffect(() => { startedAt.current = Date.now(); }, []);
  const [state, setState] = useState<State>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const str = (k: string) => String(fd.get(k) ?? '');
    const next: Record<string, string> = {};
    if (!str('name').trim()) next.name = 'Please enter your name.';
    if (!str('phone').trim()) next.phone = 'Please enter your phone number.';
    if (str('email').trim() && !/^\S+@\S+\.\S+$/.test(str('email').trim())) next.email = 'Please enter a valid email, like name@example.com.';
    for (const f of extraFields) if (f.required && !fd.getAll(f.name).join('').trim()) next[f.name] = 'This field is required.';
    setErrors(next);
    if (Object.keys(next).length) return;

    if (!endpoint) {
      setState('error');
      return;
    }
    setState('sending');
    try {
      const post = async (body: unknown) => {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error('bad status');
        return res.json();
      };
      // 1. Files go straight to private storage with one-time upload links.
      let uploads: string[] = [];
      if (files.length) {
        const signed = await post({ action: 'presign', files: files.map((f) => ({ name: f.name, type: f.type, size: f.size })) });
        await Promise.all(signed.uploads.map(async (u: { url: string; key: string; type: string }, i: number) => {
          const put = await fetch(u.url, { method: 'PUT', headers: { 'Content-Type': u.type }, body: files[i] });
          if (!put.ok) throw new Error('upload failed');
        }));
        uploads = signed.uploads.map((u: { key: string }) => u.key);
      }
      // 2. Then the message itself.
      await post({
        action: 'submit',
        fields: { name: str('name'), phone: str('phone'), email: str('email'), dob: str('dob'), insuranceName: str('insuranceName'), insuranceId: str('insuranceId'), location: str('location'), bodyPart: str('bodyPart'), message: str('message') },
        answers: extraFields.map((f) => ({ label: f.label, value: fd.getAll(f.name).join(', ') })),
        uploads,
        website: str('website'), // hidden trap field: must stay empty
        startedAt: startedAt.current,
      });
      setState('sent');
      form.reset();
      setFiles([]);
    } catch {
      setState('error');
    }
  }

  function onFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const all = [...files, ...picked];
    const tooBig = all.find((f) => f.size > rules.maxMB * 1024 * 1024);
    const totalMB = all.reduce((n, f) => n + f.size, 0) / 1024 / 1024;
    if (all.length > rules.maxFiles) setFileError(`You can attach up to ${rules.maxFiles} files.`);
    else if (tooBig) setFileError(`"${tooBig.name}" is larger than ${rules.maxMB} MB.`);
    else if (totalMB > rules.maxTotalMB) setFileError(`Files can be ${rules.maxTotalMB} MB in total.`);
    else { setFileError(''); setFiles(all); }
    const input = document.getElementById('cf-files') as HTMLInputElement | null;
    if (input) input.value = '';
  }

  if (state === 'sent') {
    return (
      <div role="status" className="border border-gold-500 bg-cream-50 p-10 text-center">
        <p className="text-3xl font-light">Thank you.</p>
        <p className="mt-3 text-ink-muted">We received your request and our front desk will contact you very soon.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 sm:grid-cols-2">
      {/* Bot trap. People never see or reach this field; bots fill it in. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden' }}>
        <label htmlFor="cf-website">Leave this field empty</label>
        <input id="cf-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-name" className="text-sm font-semibold">Name *</label>
        <input id="cf-name" name="name" autoComplete="name" className={field} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'cf-name-err' : undefined} />
        {errors.name && <p id="cf-name-err" className="mt-2 text-sm text-[#9b2c2c]">{errors.name}</p>}
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-phone" className="text-sm font-semibold">Phone number *</label>
        <input id="cf-phone" name="phone" type="tel" autoComplete="tel" className={field} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'cf-phone-err' : undefined} />
        {errors.phone && <p id="cf-phone-err" className="mt-2 text-sm text-[#9b2c2c]">{errors.phone}</p>}
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-email" className="text-sm font-semibold">Email <span className="font-normal text-ink-muted">(optional)</span></label>
        <input id="cf-email" name="email" type="email" autoComplete="email" className={field} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'cf-email-err' : undefined} />
        {errors.email && <p id="cf-email-err" className="mt-2 text-sm text-[#9b2c2c]">{errors.email}</p>}
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-loc" className="text-sm font-semibold">Preferred location</label>
        <select id="cf-loc" name="location" className={field} defaultValue="">
          <option value="">Any location or telehealth</option>
          {locations.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-dob" className="text-sm font-semibold">Date of birth <span className="font-normal text-ink-muted">(optional)</span></label>
        <input id="cf-dob" name="dob" type="date" autoComplete="bday" className={field} />
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-body" className="text-sm font-semibold">Part of body being treated <span className="font-normal text-ink-muted">(optional)</span></label>
        <input id="cf-body" name="bodyPart" maxLength={120} className={field} />
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-ins" className="text-sm font-semibold">Insurance name <span className="font-normal text-ink-muted">(optional)</span></label>
        <input id="cf-ins" name="insuranceName" maxLength={120} autoComplete="off" className={field} />
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-insid" className="text-sm font-semibold">Insurance ID number <span className="font-normal text-ink-muted">(optional)</span></label>
        <input id="cf-insid" name="insuranceId" maxLength={60} autoComplete="off" className={field} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="cf-msg" className="text-sm font-semibold">Message <span className="font-normal text-ink-muted">(optional)</span></label>
        <textarea id="cf-msg" name="message" rows={5} className={field} />
      </div>
      {extraFields.map((f) => (
        <div key={f.name} className={f.half ? 'sm:col-span-1' : 'sm:col-span-2'}>
          {f.type === 'radio' || f.type === 'checkbox' ? (
            <fieldset>
              <legend className="text-sm font-semibold">{f.label}{f.required ? ' *' : ''}</legend>
              <div className="mt-3 grid gap-2">
                {(f.options ?? []).map((o) => (
                  <label key={o} className="flex items-center gap-3 text-forest-900">
                    <input type={f.type} name={f.name} value={o} className="size-5 accent-forest-900" />{o}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              <label htmlFor={`cf-${f.name}`} className="text-sm font-semibold">{f.label}{f.required ? ' *' : ''}</label>
              {f.type === 'textarea' ? (
                <textarea id={`cf-${f.name}`} name={f.name} rows={4} className={field} />
              ) : f.type === 'select' ? (
                <select id={`cf-${f.name}`} name={f.name} className={field} defaultValue="">
                  <option value="">Please choose</option>
                  {(f.options ?? []).map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : (
                <input id={`cf-${f.name}`} name={f.name} className={field} />
              )}
            </>
          )}
          {errors[f.name] && <p className="mt-2 text-sm text-[#9b2c2c]">{errors[f.name]}</p>}
        </div>
      ))}
      <div className="sm:col-span-2">
        <label htmlFor="cf-files" className="text-sm font-semibold">Upload documents <span className="font-normal text-ink-muted">(optional)</span></label>
        <p className="mt-1 text-sm text-ink-muted">Please upload any documents you can, such as insurance card (front/back), doctor script and/or any other history you want to share.</p>
        <p id="cf-files-help" className="mt-1 text-sm text-ink-muted">{rules.label}. Up to {rules.maxFiles} files, {rules.maxMB} MB each.</p>
        <input id="cf-files" name="attachments" type="file" multiple accept={rules.accept} aria-describedby="cf-files-help" onChange={(e) => onFiles(e.target.files)}
          className="mt-3 block w-full cursor-pointer rounded-lg border border-dashed border-forest-900/30 bg-cream-50 p-4 text-sm text-forest-900 file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-forest-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-cream-50" />
        {fileError && <p role="alert" className="mt-2 text-sm text-[#9b2c2c]">{fileError}</p>}
        {files.length > 0 && (
          <ul className="mt-3 grid gap-2">
            {files.map((f, i) => (
              <li key={f.name + i} className="flex items-center justify-between gap-3 rounded-lg border border-sand-300/70 bg-cream-50 px-4 py-2 text-sm">
                <span className="min-w-0 truncate">{f.name} <span className="text-ink-muted">({(f.size / 1024 / 1024).toFixed(1)} MB)</span></span>
                <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="shrink-0 font-medium text-forest-900 underline" aria-label={`Remove ${f.name}`}>Remove</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-sm text-ink-muted sm:col-span-2">Your details and documents are sent securely to our front desk team by email. They are not stored on our website.</p>
      <div className="sm:col-span-2">
        <button type="submit" disabled={state === 'sending'} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
          {state === 'sending' ? 'Sending…' : 'Request appointment'}
        </button>
        {state === 'error' && (
          <p role="alert" className="mt-4 text-sm text-[#9b2c2c]">
            We could not send your message just now. Please call us at (212) 353-8693 and we will help right away.
          </p>
        )}
      </div>
    </form>
  );
}
