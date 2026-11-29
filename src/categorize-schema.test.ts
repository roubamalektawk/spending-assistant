import { describe, it, expect } from 'vitest';
import { parseResult } from './categorize-schema';

describe('parseResult', () => {
  it('accepts valid JSON', () => {
    const text = '{"results":[{"merchant":"NETFLIX.COM","category":"Entertainment"}]}';
    expect(parseResult(text, 1).results[0]?.category).toBe('Entertainment');
  });

  it('accepts JSON wrapped in ```json fences', () => {
    const text = '```json\n{"results":[{"merchant":"UBER","category":"Transport"}]}\n```';
    expect(parseResult(text, 1).results).toHaveLength(1);
  });

  it('rejects an unknown category', () => {
    const text = '{"results":[{"merchant":"BARBAR","category":"Food"}]}';
    expect(() => parseResult(text, 1)).toThrow();
  });

  it('rejects text that is not JSON', () => {
    expect(() => parseResult('Sure! Here are your categories...', 1)).toThrow();
  });

  it('rejects a missing merchant', () => {
    const text = '{"results":[{"merchant":"UBER","category":"Transport"}]}';
    expect(() => parseResult(text, 2)).toThrow('Expected 2 results');
  });
});