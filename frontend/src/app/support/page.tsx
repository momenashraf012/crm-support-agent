import type { Metadata } from 'next';
import { ComplaintForm } from '@/components/complaint-form';
import { SupportNav } from '@/components/support-nav';

export const metadata: Metadata = { title: 'ابعت شكوى' };

export default function SupportPage() {
  return (
    <main className="support">
      <SupportNav current="send" />
      <h1>إيه المشكلة اللي قابلتك؟</h1>
      <ComplaintForm />
    </main>
  );
}
