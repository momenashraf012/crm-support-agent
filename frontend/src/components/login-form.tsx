'use client';

import { type FormEvent, useState } from 'react';

const MESSAGES: Record<number, string> = {
  400: 'اكتب إيميل صحيح وباسورد.',
  401: 'الإيميل أو الباسورد غلط.',
  429: 'محاولات كتير. استنى دقيقة وجرّب تاني.',
  504: 'الـ backend مش شغال. شغّله وجرّب تاني.',
};

export function LoginForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
        }),
      });
      if (response.ok) {
        // تحميل كامل، عشان ما يفضلش حاجة في الذاكرة من مستخدم قبله
        window.location.assign('/');
        return;
      }
      setError(MESSAGES[response.status] ?? 'حصلت مشكلة. جرّب تاني.');
    } catch {
      setError('الاتصال اتقطع. جرّب تاني.');
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <label>
        الإيميل
        <input
          name="email"
          type="email"
          dir="ltr"
          autoComplete="username"
          required
        />
      </label>
      <label>
        الباسورد
        <input
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
        />
      </label>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        {busy ? 'بيسجل الدخول…' : 'سجّل دخول'}
      </button>
    </form>
  );
}
