import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { runAgent, SYSTEM_PROMPT } from './agent';
import type { AgentMessage } from './llm';
import { loadTransactions } from './tools';

const txs = loadTransactions();

// The whole conversation, kept between questions. This is the agent's "memory".
const messages: AgentMessage[] = [{ role: 'system', content: SYSTEM_PROMPT }];

async function main() {
  const rl = readline.createInterface({ input, output });
  console.log('Spending Assistant. Ask about your transactions. Type "exit" to quit.\n');

  while (true) {
    const question = (await rl.question('You: ')).trim();
    if (!question) continue;
    if (question.toLowerCase() === 'exit') break;

    const checkpoint = messages.length; // remember where we were
    messages.push({ role: 'user', content: question });

    try {
      const answer = await runAgent(messages, txs);
      console.log(`Agent: ${answer}\n`);
    } catch (err) {
      messages.length = checkpoint; // undo this half-finished turn, like a rollback
      console.error('Error:', (err as Error).message, '\n');
    }
  }

  rl.close();
}

main();