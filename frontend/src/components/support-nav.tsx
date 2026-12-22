import Link from 'next/link';

export function SupportNav({ current }: { current: 'send' | 'track' }) {
  return (
    <nav aria-label="خدمة العملاء">
      <Link
        href="/support"
        aria-current={current === 'send' ? 'page' : undefined}
      >
        ابعت شكوى
      </Link>
      <Link
        href="/support/track"
        aria-current={current === 'track' ? 'page' : undefined}
      >
        تابع شكوتك
      </Link>
    </nav>
  );
}
