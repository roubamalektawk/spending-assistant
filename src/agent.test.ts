import { describe, it, expect, vi } from 'vitest';

// Replace the real llm.ts with a fake that always requests a tool
vi.mock('./llm', () => ({
  chatWithTools: vi.fn(async () => ({
    role: 'assistant',
    content: null,
    tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'sumSpending', arguments: '{}' } }],
  })),
}));

import { runAgent } from './agent';
import { chatWithTools } from './llm';

describe('runAgent', () => {
  it('stops after 5 steps if the AI keeps calling tools', async () => {
    const answer = await runAgent([{ role: 'user', content: 'test' }], []);
    expect(answer).toContain("couldn't finish");
    expect(chatWithTools).toHaveBeenCalledTimes(5);
  });
});