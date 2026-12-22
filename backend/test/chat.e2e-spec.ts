import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ResponseInputItem } from 'openai/resources/responses/responses.js';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { LlmService } from '../src/llm/llm.service.js';
import { newTicketCode } from '../src/tickets/ticket-code.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// محتاج الـ DB شغالة. بيعمل بيانات خاصة بيه وبيمسحها، ومش بيلمس بياناتك.
// الموديل بس هو الوهمي.
const TAG = `e2e-${Date.now()}`;
const PASSWORD = 'e2e-password';
const usage = { inputTokens: 10, outputTokens: 1 };

describe('CRM agent API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const generate = vi.fn<LlmService['generate']>();
  const ids = { agent: 0, other: 0, admin: 0, customer: 0 };
  const tokens = { agent: '', other: '', admin: '' };

  const email = (who: string) => `${TAG}-${who}@example.com`;
  const login = (who: string, password = PASSWORD) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: email(who), password });
  const post = (who: keyof typeof tokens, path: string, body = {}) =>
    request(app.getHttpServer())
      .post(path)
      .set('Authorization', `Bearer ${tokens[who]}`)
      .send(body);
  const get = (who: keyof typeof tokens, path: string) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${tokens[who]}`);
  const newTicket = (assignedUserId: number | null) =>
    prisma.ticket.create({
      data: {
        publicCode: newTicketCode(),
        subject: `${TAG} subject`,
        description: 'd',
        customerId: ids.customer,
        assignedUserId,
      },
    });
  const statusOf = async (id: number) =>
    (await prisma.ticket.findUniqueOrThrow({ where: { id } })).status;

  /** الموديل الوهمي ينادي tool واحدة، وبعدها يرد بنتيجتها. */
  const modelCalls = (name: string, args: object) =>
    generate
      .mockResolvedValueOnce({
        text: '',
        usage,
        output: [
          {
            type: 'function_call',
            call_id: 'c1',
            name,
            arguments: JSON.stringify(args),
          },
        ],
      })
      .mockImplementationOnce(async (input: ResponseInputItem[]) => ({
        text: (input.at(-1) as { output: string }).output,
        output: [],
        usage,
      }));
  const proposeClose = async (who: keyof typeof tokens, ticketId: number) => {
    modelCalls('update_ticket_status', { ticketId, status: 'CLOSED' });
    const { body } = await post(who, '/agent/chat', { message: 'اقفلها' });
    return body;
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(LlmService)
      .useValue({
        generate,
        selectSkill: async () => ({ skill: 'ticket_update', usage }),
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const passwordHash = await hashPassword(PASSWORD);
    for (const who of ['agent', 'other', 'admin'] as const) {
      const user = await prisma.user.create({
        data: {
          name: who,
          email: email(who),
          passwordHash,
          role: who === 'admin' ? 'ADMIN' : 'AGENT',
        },
      });
      ids[who] = user.id;
      tokens[who] = (await login(who).expect(200)).body.accessToken;
    }
    ids.customer = (
      await prisma.customer.create({
        data: { name: 'c', email: email('customer') },
      })
    ).id;
  });

  afterAll(async () => {
    if (prisma) {
      const customer = { email: { startsWith: TAG } };
      await prisma.ticket.deleteMany({ where: { customer } });
      await prisma.customer.deleteMany({ where: customer });
      await prisma.user.deleteMany({ where: { email: { startsWith: TAG } } });
    }
    await app?.close();
  });

  beforeEach(() => {
    generate.mockReset();
  });

  it('needs a valid login everywhere', async () => {
    const http = request(app.getHttpServer());
    await http.post('/agent/chat').send({ message: 'hi' }).expect(401);
    await http.get('/actions').expect(401);
    await http
      .get('/auth/me')
      .set('Authorization', `Bearer ${tokens.agent}x`)
      .expect(401);
    const me = await http
      .get('/auth/me')
      .set('Authorization', `Bearer ${tokens.agent}`)
      .expect(200);
    expect(Object.keys(me.body).sort()).toEqual([
      'email',
      'id',
      'name',
      'role',
    ]);
  });

  it('keeps each conversation private', async () => {
    const ticket = await newTicket(ids.agent);
    modelCalls('get_ticket', { ticketId: ticket.id });
    const first = await post('agent', '/agent/chat', { message: 'أول سؤال' });
    expect(first.status).toBe(200);
    expect(first.body.reply).toContain(TAG);
    const { sessionId } = first.body;

    await post('other', '/agent/chat', { message: 'x', sessionId }).expect(404);

    generate.mockResolvedValueOnce({ text: 'ok', output: [], usage });
    await post('agent', '/agent/chat', { message: 'y', sessionId }).expect(200);
    expect(generate.mock.lastCall![0][0]).toEqual({
      role: 'user',
      content: 'أول سؤال',
    });

    const list = await get('agent', '/conversations').expect(200);
    expect(list.body[0]).toMatchObject({ sessionId, title: 'أول سؤال' });
    expect((await get('other', '/conversations')).body).toEqual([]);
    const opened = await get('agent', `/conversations/${sessionId}`);
    expect(opened.body.messages[0].text).toBe('أول سؤال');
    await get('other', `/conversations/${sessionId}`).expect(404);
  });

  it('changes a ticket only after its user confirms, and only once', async () => {
    const ticket = await newTicket(ids.agent);
    const chat = await proposeClose('agent', ticket.id);
    expect(chat.pendingActions).toHaveLength(1);
    const { id } = chat.pendingActions[0];
    expect(await statusOf(ticket.id)).toBe('OPEN');

    await post('other', `/actions/${id}/confirm`).expect(404);
    await post('admin', `/actions/${id}/confirm`).expect(404);
    expect(await statusOf(ticket.id)).toBe('OPEN');

    const results = await Promise.all([
      post('agent', `/actions/${id}/confirm`),
      post('agent', `/actions/${id}/confirm`),
    ]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(1);
    expect(await statusOf(ticket.id)).toBe('CLOSED');
  });

  it('does not run a cancelled or expired change', async () => {
    const ticket = await newTicket(ids.agent);
    const first = await proposeClose('agent', ticket.id);
    await post('agent', `/actions/${first.pendingActions[0].id}/cancel`).expect(
      200,
    );
    await post(
      'agent',
      `/actions/${first.pendingActions[0].id}/confirm`,
    ).expect(409);

    const second = await proposeClose('agent', ticket.id);
    const { id } = second.pendingActions[0];
    await prisma.pendingAction.update({
      where: { id },
      data: { expiresAt: new Date(0) },
    });
    await post('agent', `/actions/${id}/confirm`).expect(410);
    expect(await statusOf(ticket.id)).toBe('OPEN');
  });

  it('refuses to prepare a change that is not allowed', async () => {
    const ticket = await newTicket(ids.other);
    const chat = await proposeClose('agent', ticket.id);
    expect(chat.pendingActions).toEqual([]);
    expect(chat.reply).toContain('assigned to you');
  });

  it('checks again at the time of the confirmation', async () => {
    const moved = await newTicket(ids.agent);
    const a = await proposeClose('agent', moved.id);
    await prisma.ticket.update({
      where: { id: moved.id },
      data: { assignedUserId: ids.other },
    });
    await post('agent', `/actions/${a.pendingActions[0].id}/confirm`).expect(
      403,
    );

    const changed = await newTicket(ids.agent);
    const b = await proposeClose('agent', changed.id);
    await prisma.ticket.update({
      where: { id: changed.id },
      data: { status: 'IN_PROGRESS' },
    });
    await post('agent', `/actions/${b.pendingActions[0].id}/confirm`).expect(
      409,
    );
    expect(await statusOf(changed.id)).toBe('IN_PROGRESS');
  });

  it('assigns a ticket and saves a reply draft', async () => {
    const ticket = await newTicket(null);
    modelCalls('assign_ticket', { ticketId: ticket.id, userId: ids.agent });
    const assign = await post('agent', '/agent/chat', { message: 'هاتها ليا' });
    await post(
      'agent',
      `/actions/${assign.body.pendingActions[0].id}/confirm`,
    ).expect(200);

    modelCalls('save_reply_draft', { ticketId: ticket.id, body: ' أهلًا ' });
    const draft = await post('agent', '/agent/chat', { message: 'احفظ الرد' });
    await post(
      'agent',
      `/actions/${draft.body.pendingActions[0].id}/confirm`,
    ).expect(200);

    const saved = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: { replyDrafts: true },
    });
    expect(saved.assignedUserId).toBe(ids.agent);
    expect(saved.replyDrafts.map((d) => d.body)).toEqual(['أهلًا']);
  });

  it('logs each question, and shows an agent only their own', async () => {
    generate.mockRejectedValueOnce(new Error('down'));
    await post('other', '/agent/chat', { message: `${TAG} q` }).expect(500);

    const own = await get('other', '/logs').expect(200);
    expect(own.body.runs).toHaveLength(1);
    expect(own.body.runs[0]).toMatchObject({
      question: `${TAG} q`,
      status: 'FAILED',
    });
    expect(own.body.last24Hours).toMatchObject({ questions: 1, failed: 1 });

    const agent = await get('agent', '/logs').expect(200);
    const names = agent.body.runs.map(
      (run: { user: { name: string } }) => run.user.name,
    );
    expect(new Set(names)).toEqual(new Set(['agent']));

    const admin = await get('admin', '/logs?status=FAILED').expect(200);
    expect(admin.body.runs[0].question).toBe(`${TAG} q`);
    await get('admin', '/logs?before=abc').expect(400);
  });

  it('lists tickets with names', async () => {
    const { id } = await newTicket(ids.agent);
    const { body } = await get('agent', '/tickets?status=OPEN').expect(200);
    expect(body.tickets.find((t: { id: number }) => t.id === id)).toMatchObject(
      { customer: { name: 'c' }, assignedUser: { name: 'agent' } },
    );
    await get('agent', '/tickets?status=NOPE').expect(400);
  });

  it('lets a customer send and follow a complaint without a login', async () => {
    const http = () => request(app.getHttpServer());
    const complaint = {
      name: 'كريم',
      // نفس العميل بحروف كبيرة: المفروض ما يتكررش
      email: email('customer').toUpperCase(),
      subject: `${TAG} الطلب ما وصلش`,
      description: 'طلبت من أسبوع ولسه ما وصلش',
    };
    const sent = await http().post('/support/tickets').send(complaint);
    expect(sent.status).toBe(201);
    expect(Object.keys(sent.body)).toEqual(['code']);

    const customers = await prisma.customer.findMany({
      where: { email: { startsWith: TAG } },
      include: { tickets: { where: { subject: complaint.subject } } },
    });
    expect(customers).toHaveLength(1);
    // الاسم القديم ما اتغيرش، لأننا مش متأكدين إن ده صاحب الإيميل
    expect(customers[0].name).toBe('c');
    expect(customers[0].tickets[0]).toMatchObject({
      status: 'OPEN',
      assignedUserId: null,
    });

    const { code } = sent.body;
    const typed = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
    const followed = await http().get(`/support/tickets/${typed}`).expect(200);
    expect(Object.keys(followed.body).sort()).toEqual([
      'createdAt',
      'status',
      'subject',
    ]);
    await http().get('/support/tickets/ZZZZ-ZZZZ').expect(404);
    await http()
      .get(`/support/tickets/${customers[0].tickets[0].id}`)
      .expect(404);
  });

  it('finds a customer by name, however it is spelled', async () => {
    const customer = await prisma.customer.create({
      data: { name: `هدى أحمد ${TAG}`, email: email('hoda') },
    });
    await prisma.ticket.create({
      data: {
        publicCode: newTicketCode(),
        subject: 'خصم مرتين',
        description: 'd',
        customerId: customer.id,
      },
    });
    for (const text of [`هدي احمد ${TAG}`, email('HODA')]) {
      modelCalls('search_customers', { text });
      const { body } = await post('agent', '/agent/chat', { message: 'هدى' });
      const found = JSON.parse(body.reply);
      expect(found).toHaveLength(1);
      expect(found[0].tickets[0].subject).toBe('خصم مرتين');
    }
    // علامات البحث الخاصة بتتعامل كحروف عادية
    modelCalls('search_customers', { text: '%' });
    const none = await post('agent', '/agent/chat', { message: 'x' });
    expect(none.body.reply).toContain('No customer matches');
  });

  it('refuses a bad complaint, and too many of them', async () => {
    const send = (body: object) =>
      request(app.getHttpServer()).post('/support/tickets').send(body);
    await send({ name: 'x' }).expect(400);
    for (let i = 0; i < 3; i++) await send({}).expect(400);
    await send({}).expect(429);
  });

  it.each([{}, { message: '   ' }, { message: 'hi', sessionId: 'abc' }])(
    'rejects bad input: %j',
    async (body) => {
      await post('agent', '/agent/chat', body).expect(400);
    },
  );

  // آخر test، لأنه بيستهلك حد محاولات الـ login
  it('gives one answer for a wrong email or password, then slows down', async () => {
    const wrong = await login('agent', 'nope').expect(401);
    const unknown = await login('nobody').expect(401);
    expect(unknown.body.message).toBe(wrong.body.message);
    await login('agent').expect(429);
  });
});
