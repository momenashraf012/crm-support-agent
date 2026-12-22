'use client';

import { useRouter } from 'next/navigation';
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { messageOf, post } from '@/lib/api';
import { describeStep } from '@/lib/labels';
import type {
  ChatReply,
  Message,
  PendingAction,
  Transcript,
} from '@/lib/types';
import { ActionSlip } from './action-slip';

const EXAMPLES = [
  'إيه التذاكر المفتوحة؟ ومين ماسكها؟',
  'فيه تذاكر محدش ماسكها؟',
  'لخصلي تذكرة 1',
  'اكتب رد للعميل على تذكرة 2',
  'خلي حالة تذكرة 1 تم الحل',
];

export function Chat({
  sessionId,
  initial,
}: {
  sessionId: string;
  initial: Transcript;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(initial.messages);
  const [actions, setActions] = useState<PendingAction[]>(
    initial.pendingActions,
  );
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, waiting, error]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || waiting) return;
    setMessages((old) => [...old, { role: 'user', text: message, steps: [] }]);
    setDraft('');
    setError('');
    setWaiting(true);
    try {
      const answer = await post<ChatReply>('/agent/chat', {
        message,
        sessionId,
      });
      setMessages((old) => [
        ...old,
        { role: 'assistant', text: answer.reply, steps: answer.steps },
      ]);
      // اللي اتنفذ أو اتلغى بيفضل ظاهر، والجديد بينضاف
      setActions((old) => [
        ...old.filter((a) => !answer.pendingActions.some((b) => b.id === a.id)),
        ...answer.pendingActions,
      ]);
      router.refresh();
    } catch (problem) {
      // الـ backend ما حفظش السؤال، فنرجعه للخانة بدل ما يضيع
      setMessages((old) => old.slice(0, -1));
      setDraft(message);
      setError(messageOf(problem));
    } finally {
      setWaiting(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void send(draft);
    }
  }

  return (
    <div className="chat">
      <div className="thread" aria-live="polite">
        {messages.length === 0 && !waiting && (
          <section className="start">
            <h1>عايز تعرف إيه عن التذاكر؟</h1>
            <ul>
              {EXAMPLES.map((example) => (
                <li key={example}>
                  <button onClick={() => void send(example)}>{example}</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {messages.map((message, index) =>
          message.role === 'user' ? (
            <p key={index} className="question" dir="auto">
              {message.text}
            </p>
          ) : (
            <article key={index} className="answer">
              {message.steps.length > 0 && (
                <ol className="steps" aria-label="المساعد عمل إيه">
                  {message.steps.map((step, i) => (
                    <li key={i} data-failed={step.ok === false || undefined}>
                      {describeStep(step)}
                    </li>
                  ))}
                </ol>
              )}
              <div className="prose" dir="auto">
                {/* من غير صور: رد الموديل ممكن يتأثر بكلام مكتوب جوه تذكرة */}
                <Markdown
                  remarkPlugins={[remarkGfm]}
                  disallowedElements={['img']}
                  components={{
                    a: ({ href, children }) => (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {children}
                      </a>
                    ),
                    table: ({ children }) => (
                      <div className="table-scroll">
                        <table>{children}</table>
                      </div>
                    ),
                  }}
                >
                  {message.text}
                </Markdown>
              </div>
            </article>
          ),
        )}

        {actions.map((action) => (
          <ActionSlip key={action.id} action={action} />
        ))}

        {waiting && <p className="waiting">بيراجع البيانات…</p>}
        {error && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
        <div ref={end} />
      </div>

      <form className="composer" onSubmit={submit}>
        <textarea
          aria-label="رسالتك"
          placeholder="اسأل، أو اطلب تعديل"
          dir="auto"
          rows={2}
          maxLength={4000}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          autoFocus
        />
        <button className="button" disabled={waiting || !draft.trim()}>
          ابعت
        </button>
      </form>
    </div>
  );
}
