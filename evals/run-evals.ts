import { readFileSync } from 'fs';
import {runAgent ,SYSTEM_PROMPT} from '../src/agent';
import { runTool } from '../src/tool-definitions';
import { loadTransactions } from '../src/tools';
import { AgentMessage } from '../src/llm';

type Expectation = { tool :string; args : Record<string, unknown> ; field: string
  ,  value?: number | string; // fixed expected answer, for questions no single tool answers
 };
type EvalCase = { question :string ,expect ?:Expectation[] ,refuse? :boolean };

const REFUSAL = 'I can only answer questions about your transactions.';
const txs  = loadTransactions();
const cases : EvalCase[] = JSON.parse(readFileSync('evals/questions.json', 'utf8')) as EvalCase[];

//Read a value like "0.merchant" from a tool result
function getField(obj: unknown,path: string):unknown {
  return path.split('.').reduce<any>((value,key) => value?.[key],obj);
}


//All numbers in the answer ("$1,234.50" → 1234.5).
function numbersIn(text:string) :number[]{
    const cleaned = text.replace(/(\d),(?=\d{3}\b)/g, '$1');
  return (cleaned.match(/\d+(\.\d+)?/g) ?? []).map(Number);
}

// Returns why the answer failed, or null if it passed
function check(answer: string, c: EvalCase): string | null {
  if (c.refuse) return answer.includes(REFUSAL) ? null : 'expected a refusal';

  for (const e of c.expect ?? []) {
const expected =
e.value !== undefined ? e.value : getField(runTool(e.tool!, e.args ?? {}, txs), e.field!);    if (typeof expected === 'number') {
      if (!numbersIn(answer).some((n) => Math.abs(n - expected) < 0.01)) return `missing ${expected}`;
    } else if (!answer.toLowerCase().includes(String(expected).toLowerCase())) {
      return `missing "${expected}"`;
    }
  }
  return null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  let passed = 0;
  for (const [i, c] of cases.entries()) {  
    const messages: AgentMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: c.question },
    ];
    let answer: string;
    try {
      answer = await runAgent(messages, txs);
    } catch (err) {
      answer = `ERROR: ${(err as Error).message}`;
    }
    const failure = check(answer, c);
    if (!failure) passed++;
    console.log(`${failure ? 'FAIL' : 'PASS'}  ${i + 1}. ${c.question}`);
    if (failure) console.log(`      reason: ${failure}`);
    console.log(`      answer: ${answer.replace(/\s+/g, ' ').slice(0, 200)}`);

    await sleep(4000); // stay under the free tier's requests-per-minute limit
}

  console.log(`\nScore: ${passed}/${cases.length}  (provider: ${process.env.AI_PROVIDER ?? 'gemini'})`);
}

main();
