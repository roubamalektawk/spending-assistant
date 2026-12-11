import { chatWithTools, type AgentMessage } from './llm';
import { toolDefinitions, runTool } from './tool-definitions';
import type { Transaction } from './tools';

export const SYSTEM_PROMPT =
  'You are a personal banking assistant. The data covers January to April 2026. ' +
  'Always use the tools to get numbers; never calculate or guess amounts yourself. ' +
  'To compare periods or categories, call the tools once for each. Amounts are in USD. ' +
  'When you give an amount, always use the exact number returned by the tools, with 2 decimals. ' +
  'If a question is not about these transactions, reply exactly: ' +
  '"I can only answer questions about your transactions."';

const MAX_STEPS = 5;

export async function runAgent(messages: AgentMessage[], txs: Transaction[]): Promise<string> {
  for (let step = 1; step <= MAX_STEPS; step++) {
    const reply = await chatWithTools(messages, toolDefinitions);
    messages.push(reply);

    // No tool requests → this is the final answer
    if (!reply.tool_calls?.length) {
      return reply.content ?? '';
    }

    // Run each requested tool and add its result to the conversation
    for (const call of reply.tool_calls) {
      if (call.type !== 'function') continue;

      let result: unknown;
      try {
        const args = JSON.parse(call.function.arguments || '{}');
        result = runTool(call.function.name, args, txs);
      } catch (err) {
        // Give the error back to the AI instead of crashing, so it can correct itself
        result = { error: `Tool failed: ${(err as Error).message}` };
      }

      console.log(`  [step ${step}] ${call.function.name}(${call.function.arguments}) →`, JSON.stringify(result));
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }

  return `Sorry, I couldn't finish within ${MAX_STEPS} steps. Try a simpler question.`;
}