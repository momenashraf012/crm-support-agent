import type { FunctionTool } from 'openai/resources/responses/responses.js';
import { z } from 'zod';
import type { ActionContext } from '../actions/actions.service.js';

/** جاي من السيرفر، مش من الموديل: الموديل ما يقدرش يختار هو بيتكلم باسم مين. */
export type ToolContext = ActionContext;

/** كل tool = وصف يقراه الموديل + schema للمدخلات + دالة إحنا اللي بننفذها. */
export interface AgentTool {
  definition: FunctionTool;
  execute(rawArgs: unknown, context: ToolContext): Promise<unknown>;
}

export function defineTool<S extends z.ZodObject>(options: {
  name: string;
  description: string;
  input: S;
  run: (args: z.infer<S>, context: ToolContext) => Promise<unknown>;
}): AgentTool {
  // نفس الـ schema بتتبعت للموديل وبتراجع كلامه، فمستحيل الاتنين يختلفوا
  const { $schema: _, ...parameters } = z.toJSONSchema(options.input);

  return {
    definition: {
      type: 'function',
      name: options.name,
      description: options.description,
      strict: true,
      // zod بيشيل required لو مفيش مدخلات، والـ strict mode محتاجها دايمًا
      parameters: { required: [], ...parameters },
    },
    execute: async (rawArgs, context) =>
      options.run(options.input.parse(rawArgs), context),
  };
}
