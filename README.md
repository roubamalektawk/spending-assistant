# Spending Assistant

A small terminal assistant that answers questions about a list of (fake) card transactions using an LLM.
It's a learning project: each step adds one core concept of building with AI.

## Status

- [x] Step 1: Project setup (TypeScript, `.env` config, sample data)
- [x] Step 2: First LLM call, system prompt, token usage, provider switch (Gemini / Ollama), error handling
- [x] Step 3: Structured output (JSON validated with zod, retry on invalid reply, Vitest tests)
- [x] Step 4: Tool calling (the AI picks a function, my code does the maths)
- [x] Step 5: Agent loop (multi-step tool use, step limit, conversation memory)
- [x] Step 6: Evals (19 questions, automatic score, used to find and fix weak spots)

## Tech

- Node.js + TypeScript (`tsx`)
- `openai` SDK pointed at OpenAI-compatible endpoints, so the provider is one setting in `.env`
- Gemini API (free tier) by default, Ollama locally as a fallback
- `zod` to validate the AI's JSON replies
- Vitest for tests (no AI calls in tests)
- All data in `data/transactions.csv` is fake (60 transactions, Jan–Apr 2026)

## Run it

```bash
npm install
cp .env.example .env   # then add your own GEMINI_API_KEY and GEMINI_MODEL
npm run dev            # first LLM call
npm run experiment     # CSV-in-the-prompt experiment
npm run categorize     # AI categorises 10 raw merchant names into validated JSON
npm run ask -- "How much did I spend on Restaurants in total?"   # one question, one round of tools
npm run chat           # interactive chat with the agent (type "exit" to quit)
npm test               # run the unit tests (no AI calls)
npm run eval           # run the 19-question eval against the real AI and print a score
```

## What I learned

### LLMs don't calculate, so totals must come from code

I pasted all 60 transactions into the prompt and asked: "What is the total I spent on Restaurants?"

| Run | AI answer | Real total (computed in code) |
| --- | --- | --- |
| 1 (temperature 0) | 389 | 323.30 |
| 2 (temperature 0) | 434 | 323.30 |
| 3 (temperature 0) | 528 | 323.30 |

At the default temperature, the AI also gave a different number on each of 3 runs.

- The AI's answer changed on every run and was never correct. The code's answer was identical and exact every time.
- Setting `temperature: 0` did not fix it. It reduces randomness, but the model still isn't adding the rows: it predicts a plausible-looking number.
- **Lesson:** the AI should decide *what* to calculate, and code should do the calculation. That's what tool calling (Step 4) is for.

### Prompts guide the model, they don't guarantee anything

A system prompt ("only answer banking questions") made the model refuse off-topic questions without any `if` statement in my code. But prompts are instructions, not rules the code enforces, so behaviour still needs to be tested (Step 6).

### AI output is untrusted input: validate it like an external API

`npm run categorize` asks the AI to sort raw merchant names (e.g. `SPINNEYS ACHRAFIEH 0234`) into 7 fixed categories and reply in JSON. The reply goes through `parseResult()` before the code uses it:

1. Strip the ```` ```json ```` fences that models often add
2. Parse the JSON (reject if it isn't JSON)
3. Validate the shape and every category with a zod schema
4. Check a business rule zod can't know: one result per merchant

If the reply is invalid, the code sends the exact error back to the AI and retries **once**. If the second reply is also invalid, it fails with a clear message instead of using bad data.

The validation lives in its own file with no AI calls, so it's covered by fast, free, reliable Vitest tests (valid JSON, fenced JSON, unknown category, non-JSON text, missing merchant).

### Retries only fix fixable mistakes

I tested the retry by removing `Health` from the allowed categories while the prompt still listed it. The AI correctly said "Health" for a pharmacy, was rejected, and said "Health" again on retry, so the code stopped cleanly after two attempts.

- A retry helps when the AI makes a fixable mistake (a typo, extra text, a missing item).
- It can't help when the prompt and the validation disagree. That's why the prompt is built from the same `CATEGORIES` list the schema uses: one source of truth.

### Tool calling: the AI chooses, the code calculates

The AI never runs my code. I give it a list of functions (`sumSpending`, `topMerchants`, `listTransactions`), each with a name, a description and a JSON schema for its parameters. It replies with a request like `sumSpending({"category":"Restaurants"})`; my code runs the function and sends the result back; the AI then writes the answer.

| Approach | "How much did I spend on Restaurants?" |
| --- | --- |
| Whole CSV pasted into the prompt (Step 2) | 389, 434, 528 on three runs, never correct |
| Tool calling (Step 4) | 323.30, the exact total computed by `sumSpending()` |

- The tools are plain TypeScript functions that take the transactions as a parameter, so they're unit-tested with fake data (no AI involved).
- Tool **descriptions are prompts**: the AI picks a tool by reading them, so vague descriptions lead to wrong tool choices.
- The category list in the tool schema comes from the same `CATEGORIES` constant as the validation: one source of truth.
- The AI's tool arguments are untrusted input, just like its JSON. Validating them with zod is a planned improvement.
- Limitation found: `src/ask.ts` does only one round of tools. If the AI wants another tool after seeing the first result, there's no answer. Step 5 (the agent loop) fixes this.

### The agent loop: keep going until there's an answer

`src/ask.ts` did a single round: ask the AI, run its tools, ask again. Some questions need more. For *"Who is my top merchant, and show me my transactions there?"* the AI first calls `topMerchants` (→ Spinneys, $526.75), and only then can it call `listTransactions` for Spinneys. With one round, the second tool request was ignored and the answer was `null`.

`src/agent.ts` replaces that with a loop:

1. Ask the AI with the conversation and the tools
2. If it requests tools, run them, add the results to the conversation, and go round again
3. If it replies with text, that's the final answer

Design choices:

- **Step limit (5).** A confused model could call tools forever and use up the free quota. After 5 rounds the agent stops with a clear message.
- **Tool errors go back to the AI.** If a tool fails (e.g. bad arguments), the error becomes the tool result instead of a crash, so the AI can correct itself.
- **Tested with a mock.** `agent.test.ts` replaces the AI with a fake that always requests a tool, and checks that the agent stops after exactly 5 calls. No internet, runs in milliseconds.

### Memory is just the message list

The model remembers nothing between calls. `npm run chat` keeps the whole conversation in a `messages` array and resends it each turn. That's why follow-ups like *"and in February?"* work, and also why long chats cost more tokens.

If an error happens in the middle of a turn, the chat rolls the array back to where it was before the question (like a failed database transaction), so the next question isn't sent with a broken history.

### Evals: a score for the agent, not a feeling

Reading answers by hand doesn't scale, so `evals/run-evals.ts` asks the agent 19 fixed questions and checks each answer automatically.

- **Expected answers are computed, not typed.** Each question names the tool call that gives the correct value (e.g. `sumSpending({"category":"Restaurants"})` → 323.30), so the expected answers update if the data changes. For the 4 hard questions that no single tool answers, the expected value was computed once in code.
- **Questions cover:** 13 basic totals, counts and rankings; 2 off-topic questions that must be refused; and 4 hard ones (total at a merchant with no matching tool, the top category in a month, a difference between two months, and a question in Arabic).
- **The check:** the correct number (±0.01) or name must appear in the answer, or the exact refusal sentence for off-topic questions.
- **Service errors are reported separately**, so a Google outage isn't counted as a wrong answer.

| Run | What changed | Questions | Score |
| --- | --- | --- | --- |
| 1 | First run | 15 | 15/15 |
| 2 | Nothing (stability check) | 15 | 15/15 |
| 3 | Nothing (stability check) | 15 | 14/15 |
| 4 | + 4 hard questions | 19 | 19/19 on 4 runs |
| 5 | + `merchant` filter in `sumSpending` | 19 | 19/19 (first try 18/19: one 503 service error) |
| 6 | + prompt: "use exact amounts, 2 decimals" | 19 | 19/19 |

All runs used Gemini (free tier).

**What the eval taught me**

- **Same code, different results.** Run 3 failed one question that passed in runs 1 and 2, with nothing changed. One run proves little; repeated runs do.
- **A perfect score can hide weak spots, so read the tool logs too.** The Uber question passed in run 4, but the `[step]` logs showed the agent improvising: with no way to total by merchant, it tried the Transport total (234.90, wrong), listed the Uber transactions twice, then added the 7 amounts itself. Small sums happened to be right, but in Step 2 the same model was wrong on 60 rows (389 / 434 / 528 vs 323.30).
- **The eval found a missing tool.** I added a `merchant` filter to `sumSpending`. The Uber question went from 3 steps with a wrong turn to 1 step: `sumSpending({"merchant":"Uber"})` → 55.40, computed by code.
- **Agents can plan parallel calls.** For "Which category did I spend the most on in February?" the AI made 7 `sumSpending` calls in one step, then picked the largest (Groceries, 252.05).
- **Infrastructure fails too.** A real 429 (rate limit) happened mid-eval and the retry recovered. A 503 ("high demand") was first counted as a wrong answer, so I added retries for 5xx errors and made the eval report service errors separately.
- **Not every prompt change matters.** Adding "use exact amounts, 2 decimals" kept the score at 19/19. I kept it because it makes the rule explicit, but it had no measurable effect.
- **Known limitation:** the check only looks for the right number in the answer, not the sentence around it. "You spent $28.05 *less*" would still pass. A stricter check (e.g. an LLM-as-judge) would be the next step.

### Tokens

Every call reports `prompt_tokens` (what I sent, including the system prompt) and `completion_tokens` (the reply). The system prompt costs tokens on every call, and the full CSV makes the prompt much bigger.
