import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LlmService } from './llm.service.js';

// سيرفر وهمي بدل Groq، عشان نراجع الطلب اللي بيطلع فعلًا
describe('LlmService with an OpenAI-compatible provider', () => {
  let server: Server;
  let llm: LlmService;
  let status = 200;
  let text = '';
  const bodies: Record<string, unknown>[] = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => (raw += chunk));
      req.on('end', () => {
        bodies.push(JSON.parse(raw));
        res.writeHead(status, {
          'content-type': 'application/json',
          'x-should-retry': 'false',
        });
        res.end(
          JSON.stringify({
            object: 'response',
            usage: { input_tokens: 12, output_tokens: 3 },
            output: [
              { type: 'reasoning', id: 'r', summary: [] },
              {
                type: 'message',
                role: 'assistant',
                content: [{ type: 'output_text', text, annotations: [] }],
              },
            ],
          }),
        );
      });
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    llm = new LlmService(
      new ConfigService({
        OPENAI_API_KEY: 'test',
        OPENAI_BASE_URL: `http://127.0.0.1:${port}/v1`,
        OPENAI_MODEL: 'test-model',
      }),
    );
  });

  afterAll(() => {
    server.close();
  });

  it('leaves out what Groq does not support', async () => {
    text = 'hello';
    const reply = await llm.generate([{ role: 'user', content: 'hi' }], '', []);

    expect(reply.text).toBe('hello');
    expect(reply.usage).toEqual({ inputTokens: 12, outputTokens: 3 });
    expect(reply.output.map((item) => item.type)).toEqual(['message']);
    expect(bodies.at(-1)).not.toHaveProperty('store');
    expect(bodies.at(-1)).not.toHaveProperty('include');
  });

  it('chooses a skill, and carries on without one if the answer is broken', async () => {
    const skills = [{ name: 'a', description: 'd', instructions: 'i' }];
    text = '{"skill":"a"}';
    expect((await llm.selectSkill(['hi'], skills)).skill).toBe('a');
    expect(bodies.at(-1)).toMatchObject({ reasoning: { effort: 'low' } });
    text = 'oops';
    expect((await llm.selectSkill(['hi'], skills)).skill).toBeNull();
  });

  it('says clearly when the usage limit is reached', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    status = 429;
    await expect(llm.generate([], '', [])).rejects.toThrow('usage limit');
  });
});
