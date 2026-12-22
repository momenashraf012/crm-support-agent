import type { Metadata } from 'next';
import Link from 'next/link';
import { FilterLinks, pick } from '@/components/filter-links';
import { readRequired } from '@/lib/backend';
import {
  describeStep,
  formatDate,
  formatDuration,
  formatNumber,
  RUN_LABEL,
} from '@/lib/labels';
import type { LogsPage as Logs } from '@/lib/types';

export const metadata: Metadata = { title: 'السجل' };

/** بيرتب الـ JSON للقراءة. لو مقصوص أو مكسور، بيعرضه زي ما هو. */
function pretty(json: string) {
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string | string[];
    before?: string | string[];
  }>;
}) {
  const query = await searchParams;
  const status = pick(RUN_LABEL, query.status);
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (typeof query.before === 'string' && /^\d{1,9}$/.test(query.before)) {
    params.set('before', query.before);
  }
  const { runs, nextBefore, last24Hours } = await readRequired<Logs>(
    `/logs?${params}`,
  );
  const older = new URLSearchParams({
    ...(status && { status }),
    before: String(nextBefore),
  });

  return (
    <div className="page">
      <header>
        <h1>السجل</h1>
        <FilterLinks path="/logs" options={RUN_LABEL} selected={status} />
      </header>
      <p className="summary">
        آخر 24 ساعة: الأسئلة <b>{formatNumber(last24Hours.questions)}</b>، من
        غير رد <b>{formatNumber(last24Hours.failed)}</b>، نداءات الموديل{' '}
        <b>{formatNumber(last24Hours.llmCalls)}</b>، الـ tokens{' '}
        <b>{formatNumber(last24Hours.tokens)}</b>.
      </p>

      {runs.length === 0 ? (
        <p className="empty">
          مفيش حاجة هنا لسه. أي سؤال تبعته للمساعد هيظهر هنا بخطواته.
        </p>
      ) : (
        <ul className="runs">
          {runs.map((run) => (
            <li key={run.id}>
              <details>
                <summary>
                  <span className="run-question" dir="auto">
                    {run.question}
                  </span>
                  <span className="run-status" data-status={run.status}>
                    {RUN_LABEL[run.status]}
                  </span>
                  <span className="run-meta">
                    <bdi>{run.user.name}</bdi>،{' '}
                    <bdi>{formatDate(run.createdAt)}</bdi>
                  </span>
                  <bdi className="run-time">
                    {formatDuration(run.durationMs)}
                  </bdi>
                </summary>
                <div className="run-details">
                  <dl>
                    <div>
                      <dt>الـ skill</dt>
                      <dd>{run.skill ?? 'من غير'}</dd>
                    </div>
                    <div>
                      <dt>نداءات الموديل</dt>
                      <dd>{run.llmCalls}</dd>
                    </div>
                    <div>
                      <dt>tokens داخلة</dt>
                      <dd>{formatNumber(run.inputTokens)}</dd>
                    </div>
                    <div>
                      <dt>tokens خارجة</dt>
                      <dd>{formatNumber(run.outputTokens)}</dd>
                    </div>
                  </dl>
                  {run.error && (
                    <p className="problem" dir="auto">
                      {run.error}
                    </p>
                  )}
                  {run.steps.length === 0 ? (
                    <p>ما استخدمش أي tool.</p>
                  ) : (
                    <ol className="trace">
                      {run.steps.map((step, index) => (
                        <li key={index} data-failed={!step.ok || undefined}>
                          <h2>
                            {describeStep(step)} <code>{step.tool}</code>{' '}
                            <bdi>{formatDuration(step.durationMs ?? 0)}</bdi>
                          </h2>
                          <h3>المدخلات</h3>
                          <pre dir="ltr">{pretty(step.args)}</pre>
                          <h3>النتيجة</h3>
                          <pre dir="ltr">{pretty(step.output)}</pre>
                        </li>
                      ))}
                    </ol>
                  )}
                  <Link href={`/chat/${run.sessionId}`} prefetch={false}>
                    افتح المحادثة
                  </Link>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      {nextBefore && (
        <Link className="older" href={`/logs?${older}`}>
          الأقدم
        </Link>
      )}
    </div>
  );
}
