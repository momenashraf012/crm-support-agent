'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { formatCode } from '@/lib/labels';

const MESSAGES: Record<number, string> = {
  400: 'راجع الخانات: لازم اسم وإيميل صحيح، وتفاصيل المشكلة 10 حروف على الأقل.',
  429: 'بعت شكاوى كتير. استنى ساعة وجرّب تاني.',
  504: 'السيرفر مش متاح دلوقتي. جرّب بعد شوية.',
};

export function ComplaintForm() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: value('name'),
          email: value('email'),
          company: value('company') || undefined,
          subject: value('subject'),
          description: value('description'),
        }),
      });
      if (response.ok) setCode((await response.json()).code);
      else
        setError(MESSAGES[response.status] ?? 'الشكوى ما اتبعتتش. جرّب تاني.');
    } catch {
      setError('الاتصال اتقطع، والشكوى ما اتبعتتش. جرّب تاني.');
    }
    setBusy(false);
  }

  if (code) {
    return (
      <section className="receipt" role="status">
        <h2>شكوتك وصلت</h2>
        <p>احتفظ بالكود ده، هتحتاجه عشان تتابعها:</p>
        <strong dir="ltr">{formatCode(code)}</strong>
        <Link href={`/support/track?code=${code}`}>تابع شكوتك</Link>
      </section>
    );
  }

  return (
    <form onSubmit={submit}>
      <label>
        الاسم
        <input
          name="name"
          autoComplete="name"
          minLength={2}
          maxLength={100}
          required
        />
      </label>
      <label>
        الإيميل
        <input
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          maxLength={200}
          required
        />
      </label>
      <label>
        الشركة <small>لو بتتواصل باسم شركة</small>
        <input name="company" autoComplete="organization" maxLength={100} />
      </label>
      <label>
        المشكلة باختصار
        <input
          name="subject"
          placeholder="مثلًا: الطلب ما وصلش"
          minLength={3}
          maxLength={150}
          required
        />
      </label>
      <label>
        احكيلنا اللي حصل
        <textarea
          name="description"
          rows={5}
          minLength={10}
          maxLength={4000}
          required
        />
      </label>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        {busy ? 'بتتبعت…' : 'ابعت الشكوى'}
      </button>
    </form>
  );
}
