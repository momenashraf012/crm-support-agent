import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Chat } from '@/components/chat';
import { read } from '@/lib/backend';
import type { Transcript } from '@/lib/types';

export const metadata: Metadata = { title: 'المساعد' };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export default async function ChatPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  if (!UUID.test(sessionId)) notFound();
  // null = محادثة لسه ما بدأتش
  const transcript = await read<Transcript>(`/conversations/${sessionId}`);
  return (
    <Chat
      key={sessionId}
      sessionId={sessionId}
      initial={transcript ?? { messages: [], pendingActions: [] }}
    />
  );
}
