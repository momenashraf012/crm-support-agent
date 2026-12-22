'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Conversation, User } from '@/lib/types';

export function Sidebar({
  user,
  conversations,
}: {
  user: User;
  conversations: Conversation[];
}) {
  const pathname = usePathname();
  const current = (active: boolean) => (active ? 'page' : undefined);

  async function logOut() {
    await fetch('/api/session', { method: 'DELETE' });
    window.location.assign('/login');
  }

  return (
    <aside className="sidebar">
      <p className="brand">مكتب الدعم</p>
      <nav className="places" aria-label="الأقسام">
        <Link
          href="/"
          prefetch={false}
          aria-current={current(pathname.startsWith('/chat'))}
        >
          المساعد
        </Link>
        <Link href="/tickets" aria-current={current(pathname === '/tickets')}>
          التذاكر
        </Link>
        <Link href="/logs" aria-current={current(pathname === '/logs')}>
          السجل
        </Link>
      </nav>

      <nav className="conversations" aria-label="المحادثات">
        <Link className="new-chat" href="/" prefetch={false}>
          محادثة جديدة
        </Link>
        <ul>
          {conversations.map(({ sessionId, title }) => (
            <li key={sessionId}>
              <Link
                href={`/chat/${sessionId}`}
                prefetch={false}
                aria-current={current(pathname === `/chat/${sessionId}`)}
                dir="auto"
              >
                {title || 'محادثة'}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="account">
        <span>
          {user.name}
          <small>{user.role === 'ADMIN' ? 'مدير' : 'موظف دعم'}</small>
        </span>
        <button className="link-button" onClick={logOut}>
          اخرج
        </button>
      </div>
    </aside>
  );
}
