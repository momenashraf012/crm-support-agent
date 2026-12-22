import { startAtUserMessage, toTranscript } from './memory.service.js';

describe('startAtUserMessage', () => {
  const orphan = {
    type: 'function_call_output' as const,
    call_id: 'x',
    output: '{}',
  };
  const user = { role: 'user' as const, content: 'hi' };

  it('drops a tool result that lost its call', () => {
    expect(startAtUserMessage([orphan, user])).toEqual([user]);
  });

  it('returns nothing when there is no user message', () => {
    expect(startAtUserMessage([orphan])).toEqual([]);
  });
});

describe('toTranscript', () => {
  it('puts the tools with the answer that used them', () => {
    expect(
      toTranscript([
        { role: 'user', content: 'q1' },
        { type: 'function_call', call_id: 'c', name: 't', arguments: '{}' },
        { type: 'function_call_output', call_id: 'c', output: 'secret' },
        {
          type: 'message',
          id: 'm',
          status: 'completed',
          role: 'assistant',
          content: [{ type: 'output_text', text: 'a1', annotations: [] }],
        },
        { role: 'user', content: 'q2' },
        { role: 'assistant', content: 'a2' },
      ]),
    ).toEqual([
      { role: 'user', text: 'q1', steps: [] },
      { role: 'assistant', text: 'a1', steps: [{ tool: 't', args: '{}' }] },
      { role: 'user', text: 'q2', steps: [] },
      { role: 'assistant', text: 'a2', steps: [] },
    ]);
  });
});
