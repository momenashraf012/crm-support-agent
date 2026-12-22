'use client';

export default function ErrorPage() {
  return (
    <main className="notice">
      <h1>الصفحة ما قدرتش تجيب البيانات</h1>
      <p>
        اتأكد إن الـ backend شغال (<code>npm run start:dev</code>) وإن Docker
        مفتوح، وبعدها حمّل الصفحة تاني.
      </p>
      <button className="button" onClick={() => window.location.reload()}>
        حمّل الصفحة تاني
      </button>
    </main>
  );
}
