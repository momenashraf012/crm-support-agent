import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** كل محادثة جديدة ليها رقم من الأول، فالرابط بيفضل ثابت. */
export default function NewChat() {
  redirect(`/chat/${randomUUID()}`);
}
