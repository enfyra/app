import { describe, expect, it } from 'vitest';
import { parseFieldArrayValue } from '~/utils/components/form';

describe('parseFieldArrayValue', () => {
  it('parses valid JSON arrays containing commas without splitting elements', () => {
    expect(parseFieldArrayValue('["foo, bar", "baz"]')).toEqual(['foo, bar', 'baz']);
  });

  it('falls back to legacy single-quoted array strings', () => {
    expect(parseFieldArrayValue("['alpha', 'beta']")).toEqual(['alpha', 'beta']);
  });

  it('handles empty strings, null, empty arrays, and arrays directly', () => {
    expect(parseFieldArrayValue('[]')).toEqual([]);
    expect(parseFieldArrayValue('')).toEqual([]);
    expect(parseFieldArrayValue(null)).toEqual([]);
    expect(parseFieldArrayValue(['one', 'two'])).toEqual(['one', 'two']);
  });
});
