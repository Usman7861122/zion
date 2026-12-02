import { useState, type FormEvent } from 'react';
import type { ContactField } from '../../data/contactFields';

type Rules = { maxFiles: number; maxMB: number; accept: string; label: string };
type Props = { endpoint: string; locations: string[]; extraFields?: ContactField[]; rules: Rules };
type State = 'idle' | 'sending' | 'sent' | 'error';

const field =
  'mt-2 block min-h-12 w-full rounded-lg border border-forest-900/25 bg-cream-50 px-4 py-3 text-forest-900 transition-colors placeholder:text-ink-muted/60 focus:border-forest-900';

export default function ContactForm({ endpoint, locations, extraFields = [], rules }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');
  const [state, setState] = useState<State>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.delete('attachments');
    files.forEach((f) => fd.append('attachments', f, f.name));
    const data = Object.fromEntries(fd) as Record<string, string>;
    const next: Record<string, string> = {};
    if (!data.name?.trim()) next.name = 'Please enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(data.email ?? '')) next.email = 'Please enter a valid email, like name@example.com.';
    if (!data.message?.trim()) next.message = 'Please tell us how we can help.';
    for (const f of extraFields) if (f.required && !String(fd.get(f.name) ?? '').trim()) next[f.name] = 'This field is required.';
    setErrors(next);
    if (Object.keys(next).length) return;

    if (!endpoint) {
      setState('error');
      return;
    }
    setState('sending');
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: fd });
      if (!res.ok) throw new Error('bad status');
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
    if (all.length > rules.maxFiles) setFileError(`You can attach up to ${rules.maxFiles} files.`);
    else if (tooBig) setFileError(`"${tooBig.name}" is larger than ${rules.maxMB} MB.`);
    else { setFileError(''); setFiles(all); }
    const input = document.getElementById('cf-files') as HTMLInputElement | null;
    if (input) input.value = '';
  }

  if (state === 'sent') {
    return (
      <div role="status" className="border border-gold-500 bg-cream-50 p-10 text-center">
        <p className="text-3xl font-light">Thank you.</p>
        <p className="mt-3 text-ink-muted">We received your message and will contact you very soon.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 sm:grid-cols-2">
      <div className="sm:col-span-1">
        <label htmlFor="cf-name" className="text-sm font-semibold">Name</label>
        <input id="cf-name" name="name" autoComplete="name" className={field} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'cf-name-err' : undefined} />
        {errors.name && <p id="cf-name-err" className="mt-2 text-sm text-[#9b2c2c]">{errors.name}</p>}
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-phone" className="text-sm font-semibold">Phone number</label>
        <input id="cf-phone" name="phone" type="tel" autoComplete="tel" className={field} />
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="cf-email" className="text-sm font-semibold">Email</label>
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
      <div className="sm:col-span-2">
        <label htmlFor="cf-msg" className="text-sm font-semibold">Message</label>
        <textarea id="cf-msg" name="message" rows={5} className={field} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'cf-msg-err' : undefined} />
        {errors.message && <p id="cf-msg-err" className="mt-2 text-sm text-[#9b2c2c]">{errors.message}</p>}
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
        <label htmlFor="cf-files" className="text-sm font-semibold">Attach files <span className="font-normal text-ink-muted">(optional)</span></label>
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
      <div className="sm:col-span-2">
        <button type="submit" disabled={state === 'sending'} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
          {state === 'sending' ? 'Sending…' : 'Send message'}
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
