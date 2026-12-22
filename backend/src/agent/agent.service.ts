import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type { ResponseInputItem } from 'openai/resources/responses/responses.js';
import { ActionsService } from '../actions/actions.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { LlmService, type LlmUsage } from '../llm/llm.service.js';
import { LogsService } from '../logs/logs.service.js';
import { MemoryService } from '../memory/memory.service.js';
import { SkillRegistryService } from '../skills/skill-registry.service.js';
import type { ToolContext } from '../tools/tool.js';
import { ToolRegistryService } from '../tools/tool-registry.service.js';
import { AGENT_INSTRUCTIONS } from './agent.instructions.js';

export const MAX_ITERATIONS = 6;
const MAX_LOGGED_OUTPUT = 2000;
const GAVE_UP = 'مقدرتش أوصل لإجابة. جرّب تسأل سؤال محدد أكتر.';

/** اللي بيتجمع أثناء الشغل. لو حصل error في النص، بنسجل اللي وصلناله. */
interface Trace {
  skill: string | null;
  steps: {
    tool: string;
    args: string;
    ok: boolean;
    durationMs: number;
    output: string;
  }[];
  llmCalls: number;
  inputTokens: number;
  outputTokens: number;
}

@Injectable()
export class AgentService {
  private readonly logger = new Logger(AgentService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly tools: ToolRegistryService,
    private readonly skills: SkillRegistryService,
    private readonly memory: MemoryService,
    private readonly actions: ActionsService,
    private readonly logs: LogsService,
  ) {}

  async chat(
    user: AuthUser,
    message: string,
    sessionId: string = randomUUID(),
  ) {
    const context = { user, sessionId };
    // بيتأكد كمان إن المحادثة دي بتاعة المستخدم، فلازم ييجي الأول
    const history = await this.memory.getHistory(sessionId, user.id);

    const startedAt = Date.now();
    const trace: Trace = {
      skill: null,
      steps: [],
      llmCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
    };
    const log = (status: 'OK' | 'GAVE_UP' | 'FAILED', error?: string) =>
      this.logs.record({
        ...trace,
        userId: user.id,
        sessionId,
        question: message,
        status,
        error,
        durationMs: Date.now() - startedAt,
      });

    try {
      const { reply, gaveUp } = await this.run(
        context,
        history,
        message,
        trace,
      );
      const actions = await this.actions.listForSession(context);
      await log(gaveUp ? 'GAVE_UP' : 'OK');
      return {
        reply,
        sessionId,
        skill: trace.skill,
        steps: trace.steps.map(({ tool, args, ok, durationMs }) => ({
          tool,
          args,
          ok,
          durationMs,
        })),
        pendingActions: actions.filter((action) => action.status === 'PENDING'),
      };
    } catch (error) {
      await log('FAILED', error instanceof Error ? error.message : 'Unknown');
      throw error;
    }
  }

  private async run(
    context: ToolContext,
    history: ResponseInputItem[],
    message: string,
    trace: Trace,
  ) {
    const { user, sessionId } = context;
    const count = (usage: LlmUsage) => {
      trace.llmCalls++;
      trace.inputTokens += usage.inputTokens;
      trace.outputTokens += usage.outputTokens;
    };

    // 1) skill واحدة للطلب كله، بره الـ loop عشان ما ندفعش تمنها كل لفة
    const choice = await this.llm.selectSkill(
      [...userTexts(history).slice(-3), message],
      this.skills.getAll(),
    );
    count(choice.usage);
    const skill = this.skills.get(choice.skill);
    trace.skill = skill?.name ?? null;

    const instructions = [
      AGENT_INSTRUCTIONS,
      `Current user: id ${user.id}, role ${user.role}.`,
      describeActions(await this.actions.listForSession(context)),
      skill?.instructions,
    ]
      .filter(Boolean)
      .join('\n\n');

    // 2) الـ agent loop
    const newItems: ResponseInputItem[] = [{ role: 'user', content: message }];
    let reply: string | undefined;

    for (let i = 0; i < MAX_ITERATIONS; i++) {
      const response = await this.llm.generate(
        [...history, ...newItems],
        instructions,
        this.tools.getDefinitions(),
      );
      count(response.usage);
      newItems.push(...(response.output as ResponseInputItem[]));

      const calls = response.output.filter(
        (item) => item.type === 'function_call',
      );
      if (calls.length === 0) {
        // مفيش tool مطلوبة = الموديل خلص
        reply = response.text;
        break;
      }

      for (const call of calls) {
        const startedAt = Date.now();
        const result = await this.tools.execute(
          call.name,
          call.arguments,
          context,
        );
        const output = JSON.stringify(result.output);
        newItems.push({
          type: 'function_call_output',
          // بيربط النتيجة بالطلب بتاعها
          call_id: call.call_id,
          output,
        });
        trace.steps.push({
          tool: call.name,
          args: call.arguments,
          ok: result.ok,
          durationMs: Date.now() - startedAt,
          output: output.slice(0, MAX_LOGGED_OUTPUT),
        });
      }
    }

    const gaveUp = reply === undefined;
    if (gaveUp) {
      this.logger.warn(`Stopped after ${MAX_ITERATIONS} iterations`);
      newItems.push({ role: 'assistant', content: GAVE_UP });
    }

    // 3) الحفظ في الآخر: لو الموديل وقع في النص، مش هنسيب محادثة ناقصة
    await this.memory.save(sessionId, user.id, newItems);
    return { reply: reply ?? GAVE_UP, gaveUp };
  }
}

/** الموديل مش بيشوف ضغطة التأكيد، فبنقوله حالة كل تعديل من الـ DB في كل طلب. */
function describeActions(actions: { summary: string; status: string }[]) {
  if (actions.length === 0) return '';
  return (
    'Changes requested in this conversation, newest first, with their real status now:\n' +
    actions.map((a) => `- ${a.summary}: ${a.status}`).join('\n')
  );
}

function userTexts(items: ResponseInputItem[]): string[] {
  return items.flatMap((item) =>
    'role' in item && item.role === 'user' && typeof item.content === 'string'
      ? [item.content]
      : [],
  );
}
