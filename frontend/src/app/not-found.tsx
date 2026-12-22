import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="notice">
      <h1>الصفحة دي مش موجودة</h1>
      <Link className="button" href="/" prefetch={false}>
        ابدأ محادثة
      </Link>
    </main>
  );
}
