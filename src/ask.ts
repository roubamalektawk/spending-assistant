import { chatWithTools, type AgentMessage } from './llm';
import { loadTransactions } from './tools';
import { toolDefinitions, runTool } from './tool-definitions';

const txs = loadTransactions();
const question = process.argv.slice(2).join(' ') || 'How much did I spend on Restaurants in total?';

async function main() {
  const messages: AgentMessage[] = [
    {
      role: 'system',
      content:
        'You are a personal banking assistant. The data covers January to April 2026. ' +
        'Always use the tools to get numbers; never calculate or guess amounts yourself. ' +
        'Amounts are in USD.',
    },
    { role: 'user', content: question },
  ];

  // 1. Ask the AI. It either answers or asks for tools.
  const first = await chatWithTools(messages, toolDefinitions);
  if (!first.tool_calls?.length) {
    console.log('Answer (no tools used):', first.content);
    return;
  }

  // 2. Run every tool it asked for and add the results to the conversation
  messages.push(first);
  for (const call of first.tool_calls) {
    if (call.type !== 'function') continue;
    const args = JSON.parse(call.function.arguments || '{}');
    const result = runTool(call.function.name, args, txs);
    console.log(`[tool] ${call.function.name}(${JSON.stringify(args)}) →`, JSON.stringify(result));
    messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
  }

  // 3. Ask again. Now it has real numbers and writes the answer.
  const second = await chatWithTools(messages, toolDefinitions);
  console.log('Answer:', second.content);
}

main().catch((err) => console.error('Error:', err.message));