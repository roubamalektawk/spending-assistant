import { describe, it, expect } from 'vitest';
import { sumSpending, topMerchants, listTransactions, type Transaction } from './tools';

const txs: Transaction[] = [
  { date: '2026-03-02', merchant: 'Barbar', category: 'Restaurants', amount: 12.5, currency: 'USD' },
  { date: '2026-03-15', merchant: 'Spinneys', category: 'Groceries', amount: 80, currency: 'USD' },
  { date: '2026-04-01', merchant: 'Barbar', category: 'Restaurants', amount: 7.25, currency: 'USD' },
  { date: '2026-04-03', merchant: 'Spinneys', category: 'Groceries', amount: 20, currency: 'USD' },
];

describe('sumSpending', () => {
  it('sums by category', () => {
    expect(sumSpending(txs, { category: 'Restaurants' })).toEqual({ total: 19.75, count: 2, currency: 'USD' });
  });
  it('sums by category and month', () => {
    expect(sumSpending(txs, { category: 'Groceries', month: '2026-03' }).total).toBe(80);
  });
  it('ignores upper/lower case in the category', () => {
    expect(sumSpending(txs, { category: 'restaurants' }).count).toBe(2);
  });
});

describe('topMerchants', () => {
  it('ranks merchants by total spent', () => {
    expect(topMerchants(txs, { limit: 1 })).toEqual([{ merchant: 'Spinneys', total: 100 }]);
  });
});

describe('listTransactions', () => {
  it('filters by merchant name', () => {
    expect(listTransactions(txs, { merchant: 'barb' })).toHaveLength(2);
  });
});