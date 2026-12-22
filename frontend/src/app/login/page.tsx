import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = { title: 'تسجيل الدخول' };

export default function LoginPage() {
  return (
    <main className="login">
      <h1>مكتب الدعم</h1>
      <p>اسأل عن أي تذكرة أو عميل، واطلب التعديل بالكلام.</p>
      <LoginForm />
      <p>
        عميل وعندك مشكلة؟ <Link href="/support">ابعت شكوى</Link>
      </p>
    </main>
  );
}
