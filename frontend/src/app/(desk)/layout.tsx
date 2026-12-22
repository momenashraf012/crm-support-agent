import type { ReactNode } from 'react';
import { Sidebar } from '@/components/sidebar';
import { readRequired } from '@/lib/backend';
import type { Conversation, User } from '@/lib/types';

export default async function DeskLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [user, conversations] = await Promise.all([
    readRequired<User>('/auth/me'),
    readRequired<Conversation[]>('/conversations'),
  ]);
  return (
    <div className="desk">
      <Sidebar user={user} conversations={conversations} />
      <main className="work">{children}</main>
    </div>
  );
}
