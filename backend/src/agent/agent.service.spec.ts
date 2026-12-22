import type { ResponseOutputItem } from 'openai/resources/responses/responses.js';
import type { ActionsService } from '../actions/actions.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import type { LlmReply, LlmService } from '../llm/llm.service.js';
import type { LogsService } from '../logs/logs.service.js';
import type { MemoryService } from '../memory/memory.service.js';
import type { SkillRegistryService } from '../skills/skill-registry.service.js';
import type { ToolRegistryService } from '../tools/tool-registry.service.js';
import { AgentService, MAX_ITERATIONS } from './agent.service.js';

const user: AuthUser = {
  id: 7,
  name: 'Sara',
  email: 'sara@example.com',
  role: 'AGENT',
};

// موديل وهمي: مفيش نداء حقيقي لـ OpenAI ولا تكلفة
const usage = { inputTokens: 10, outputTokens: 1 };
const callTool = (name: string, args: object): LlmReply => ({
  usage,
  text: '',
  output: [
    {
      type: 'function_call',
      call_id: `call_${name}`,
      name,
      arguments: JSON.stringify(args),
    } as ResponseOutputItem,
  ],
});
const say = (text: string): LlmReply => ({ text, output: [], usage });

function setup() {
  const generate = vi.fn<LlmService['generate']>();
  const selectSkill = vi
    .fn<LlmService['selectSkill']>()
    .mockResolvedValue({ skill: 'ticket_overview', usage });
  const execute = vi
    .fn<ToolRegistryService['execute']>()
    .mockResolvedValue({ ok: true, output: { id: 1, assignedUserId: 7 } });
  const save = vi.fn<MemoryService['save']>().mockResolvedValue(undefined);
  const record = vi.fn<LogsService['record']>().mockResolvedValue(undefined);
  const listForSession = vi.fn().mockResolvedValue([]);
  const skill = {
    name: 'ticket_overview',
    description: 'd',
    instructions: 'SKILL STEPS',
  };

  const agent = new AgentService(
    { generate, selectSkill } as unknown as LlmService,
    { execute, getDefinitions: () => [] } as unknown as ToolRegistryService,
    {
      getAll: () => [skill],
      get: () => skill,
    } as unknown as SkillRegistryService,
    { getHistory: async () => [], save } as unknown as MemoryService,
    { listForSession } as unknown as ActionsService,
    { record } as unknown as LogsService,
  );
  return {
    agent,
    generate,
    selectSkill,
    execute,
    save,
    listForSession,
    record,
  };
}

describe('AgentService', () => {
  it('runs tools until the model answers', async () => {
    const { agent, generate, selectSkill, save, record } = setup();
    generate
      .mockResolvedValueOnce(callTool('get_ticket', { ticketId: 1 }))
      .mockResolvedValueOnce(callTool('get_user', { userId: 7 }))
      .mockResolvedValueOnce(say('Sara'));

    const result = await agent.chat(user, 'مين المسؤول عن تذكرة 1؟');

    expect(result.reply).toBe('Sara');
    expect(result.steps.map((s) => s.tool)).toEqual(['get_ticket', 'get_user']);
    // الـ skill بتتختار مرة واحدة مهما كان عدد اللفات
    expect(selectSkill).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][1]).toContain('SKILL STEPS');
    // نتيجة الـ tool لازم توصل للموديل بنفس الـ call_id
    expect(generate.mock.calls[1][0]).toContainEqual({
      type: 'function_call_output',
      call_id: 'call_get_ticket',
      output: JSON.stringify({ id: 1, assignedUserId: 7 }),
    });
    expect(save).toHaveBeenCalledTimes(1);
    // skill + 3 لفات = 4 نداءات
    expect(record.mock.lastCall![0]).toMatchObject({
      status: 'OK',
      llmCalls: 4,
      inputTokens: 40,
      outputTokens: 4,
      steps: [{ tool: 'get_ticket' }, { tool: 'get_user' }],
    });
  });

  it('stops after the iteration limit', async () => {
    const { agent, generate, save } = setup();
    generate.mockResolvedValue(callTool('get_ticket', { ticketId: 1 }));

    const result = await agent.chat(user, 'hi');

    expect(generate).toHaveBeenCalledTimes(MAX_ITERATIONS);
    expect(result.reply).toContain('مقدرتش');
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('logs a failure but saves no broken conversation', async () => {
    const { agent, generate, save, record } = setup();
    generate
      .mockResolvedValueOnce(callTool('get_ticket', { ticketId: 1 }))
      .mockRejectedValue(new Error('down'));

    await expect(agent.chat(user, 'hi')).rejects.toThrow('down');
    expect(save).not.toHaveBeenCalled();
    expect(record.mock.lastCall![0]).toMatchObject({
      status: 'FAILED',
      error: 'down',
      steps: [{ tool: 'get_ticket' }],
    });
  });

  it('tells the model the real status of each change', async () => {
    const { agent, generate, listForSession } = setup();
    listForSession.mockResolvedValue([
      { summary: 'change A', status: 'EXECUTED' },
      { summary: 'change B', status: 'PENDING' },
    ]);
    generate.mockResolvedValueOnce(say('ok'));

    const result = await agent.chat(user, 'اتنفذ؟');

    expect(generate.mock.calls[0][1]).toContain('change A: EXECUTED');
    expect(result.pendingActions).toEqual([
      { summary: 'change B', status: 'PENDING' },
    ]);
  });
});
