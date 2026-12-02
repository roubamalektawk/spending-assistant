# Spending Assistant

A small terminal assistant that answers questions about a list of (fake) card transactions using an LLM.
It's a learning project: each step adds one core concept of building with AI.

## Status

- [x] Step 1: Project setup (TypeScript, `.env` config, sample data)
- [x] Step 2: First LLM call, system prompt, token usage, provider switch (Gemini / Ollama), error handling
- [x] Step 3: Structured output (JSON validated with zod, retry on invalid reply, Vitest tests)
- [x] Step 4: Tool calling (the AI picks a function, my code does the maths)
- [ ] Step 5: Agent loop
- [ ] Step 6: Evals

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
npm run ask -- "How much did I spend on Restaurants in total?"   # ask a question; the AI uses tools
npm test               # run the tests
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

### Tokens

Every call reports `prompt_tokens` (what I sent, including the system prompt) and `completion_tokens` (the reply). The system prompt costs tokens on every call, and the full CSV makes the prompt much bigger.
