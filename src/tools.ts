import { readFileSync } from 'node:fs';

export type Transaction = {
  date: string;      // YYYY-MM-DD
  merchant: string;
  category: string;
  amount: number;
  currency: string;
};

export function loadTransactions(path = 'data/transactions.csv'): Transaction[] {
  const lines = readFileSync(path, 'utf8').trim().split(/\r?\n/).slice(1); // skip header
  return lines.map((line) => {
    const [date = '', merchant = '', category = '', amount = '0', currency = ''] =
      line.split(',').map((s) => s.trim());
    return { date, merchant, category, amount: Number(amount), currency };
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function sumSpending(
  txs: Transaction[],
  args: { category?: string; month?: string ; merchant?: string },
) {
  const matches = txs.filter(
    (t) =>
      (!args.category || t.category.toLowerCase() === args.category.toLowerCase()) &&
      (!args.month || t.date.startsWith(args.month)) &&
      (!args.merchant || t.merchant.toLowerCase().includes(args.merchant.toLowerCase())),
  );
  return {
    total: round2(matches.reduce((sum, t) => sum + t.amount, 0)),
    count: matches.length,
    currency: 'USD',
  };
}

export function topMerchants(txs: Transaction[], args: { limit?: number }) {
  const totals = new Map<string, number>();
  for (const t of txs) totals.set(t.merchant, (totals.get(t.merchant) ?? 0) + t.amount);
  return [...totals]
    .map(([merchant, total]) => ({ merchant, total: round2(total) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, args.limit ?? 5);
}

export function listTransactions(
  txs: Transaction[],
  args: { category?: string; month?: string; merchant?: string; limit?: number },
) {
  return txs
    .filter(
      (t) =>
        (!args.category || t.category.toLowerCase() === args.category.toLowerCase()) &&
        (!args.month || t.date.startsWith(args.month)) &&
        (!args.merchant || t.merchant.toLowerCase().includes(args.merchant.toLowerCase())),
    )
    .slice(0, args.limit ?? 20);
}