import { chat, type Message } from './llm';
import { CATEGORIES, parseResult, type CategorizeResult } from './categorize-schema';

const SYSTEM_PROMPT = `You categorise card transaction merchant names.
Allowed categories: ${CATEGORIES.join(', ')}.
Reply with ONLY JSON in exactly this format, no other text:
{"results": [{"merchant": "<merchant name as given>", "category": "<one allowed category>"}]}
Return one result per merchant, in the same order.`;

export async function categorize(merchants: string[]): Promise<CategorizeResult> {
  const messages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: merchants.join('\n') },
  ];

  const reply = await chat(messages);
  console.log('Raw AI reply:\n', reply.text); // so you can see what it really sent
  return parseResult(reply.text, merchants.length);
}