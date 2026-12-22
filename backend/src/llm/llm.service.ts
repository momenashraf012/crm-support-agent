import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI, { OpenAIError, RateLimitError } from 'openai';
import type {
  FunctionTool,
  ResponseInputItem,
  ResponseOutputItem,
  ResponseUsage,
} from 'openai/resources/responses/responses.js';
import type { Skill } from '../skills/skill-registry.service.js';

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LlmReply {
  output: ResponseOutputItem[];
  text: string;
  usage: LlmUsage;
}

export interface SkillChoice {
  skill: string | null;
  usage: LlmUsage;
}

/** المكان الوحيد اللي بيكلم الموديل، سواء OpenAI أو مزود متوافق معاه زي Groq. */
@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly isOpenAI: boolean;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is missing. Add it to backend/.env');
    }
    // فاضي = OpenAI نفسها
    const baseURL = config.get<string>('OPENAI_BASE_URL') || undefined;
    this.isOpenAI = !baseURL;
    this.client = new OpenAI({ apiKey, baseURL, timeout: 60_000 });
    this.model = config.get<string>('OPENAI_MODEL') ?? 'gpt-6-luna';
  }

  /** نداء واحد للموديل: يا يرد بنص، يا يطلب tool. */
  async generate(
    input: ResponseInputItem[],
    instructions: string,
    tools: FunctionTool[],
  ): Promise<LlmReply> {
    return this.call(async () => {
      const response = await this.client.responses.create({
        model: this.model,
        instructions,
        input,
        tools,
        parallel_tool_calls: false,
        reasoning: { effort: 'low' },
        // مش بنخزن المحادثة عند OpenAI، فبنرجعله تفكيره المشفر مع كل طلب.
        // Groq مش بيدعم الاختيارين دول.
        ...(this.isOpenAI && {
          store: false,
          include: ['reasoning.encrypted_content' as const],
        }),
      });
      return {
        // مع مزود تاني بنشيل التفكير: مش مشفر، وبيستهلك من الحد المجاني
        output: this.isOpenAI
          ? response.output
          : response.output.filter((item) => item.type !== 'reasoning'),
        text: response.output_text,
        usage: toUsage(response.usage),
      };
    });
  }

  /** بيختار skill واحدة، أو null لو مفيش حاجة مناسبة. */
  async selectSkill(
    recentUserMessages: string[],
    skills: Skill[],
  ): Promise<SkillChoice> {
    return this.call(async () => {
      const response = await this.client.responses.create({
        model: this.model,
        instructions:
          'Choose the best skill for the last user message, or "none". ' +
          'Earlier messages are only context.\n\nSkills:\n' +
          skills.map((s) => `- ${s.name}: ${s.description}`).join('\n'),
        input: JSON.stringify(recentUserMessages),
        // gpt-oss على Groq أقل قيمة عنده low
        reasoning: { effort: this.isOpenAI ? 'none' : 'low' },
        ...(this.isOpenAI && { store: false }),
        // الـ enum بيمنع الموديل يخترع اسم مش موجود
        text: {
          format: {
            type: 'json_schema',
            name: 'skill_choice',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                skill: {
                  type: 'string',
                  enum: [...skills.map((s) => s.name), 'none'],
                },
              },
              required: ['skill'],
              additionalProperties: false,
            },
          },
        },
      });

      const usage = toUsage(response.usage);
      try {
        const { skill } = JSON.parse(response.output_text) as { skill: string };
        return { skill: skill === 'none' ? null : skill, usage };
      } catch {
        // الـ skill تحسين مش شرط: نكمل من غيرها
        return { skill: null, usage };
      }
    });
  }

  private async call<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      if (!(error instanceof OpenAIError)) throw error;
      // السبب (مفتاح غلط، رصيد خلص...) في الـ log بس، مش للمستخدم
      this.logger.error(`AI request failed: ${error.message}`);
      if (error instanceof RateLimitError) {
        throw new ServiceUnavailableException(
          'The AI usage limit was reached. Try again later',
        );
      }
      throw new BadGatewayException('The AI service is not available now');
    }
  }
}

function toUsage(usage?: ResponseUsage | null): LlmUsage {
  return {
    inputTokens: usage?.input_tokens ?? 0,
    outputTokens: usage?.output_tokens ?? 0,
  };
}
