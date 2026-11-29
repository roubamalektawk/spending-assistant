import { chat, type Message } from './llm';
import { CATEGORIES, parseResult, type CategorizeResult } from './categorize-schema';
import { z } from 'zod';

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

  const first = await chat(messages);
  try {
    return parseResult(first.text, merchants.length);
  } catch (err) {
    console.warn('Invalid reply, retrying once. Problem:', describe(err));
    messages.push({ role: 'assistant', content: first.text });
    messages.push({
      role: 'user',
      content: `Your reply was invalid: ${describe(err)}. Reply again with ONLY valid JSON in the required format.`,
    });
  }

  const second = await chat(messages);
  try {
    return parseResult(second.text, merchants.length);
  } catch (err) {
    throw new Error(`AI returned invalid JSON twice: ${describe(err)}`);
  }
}

function describe(err: unknown): string {
  if (err instanceof z.ZodError) {
    return err.issues.map((i) => `${i.path.map(String).join('.')}: ${i.message}`).join('; ');
  }
  return err instanceof Error ? err.message : String(err);
}