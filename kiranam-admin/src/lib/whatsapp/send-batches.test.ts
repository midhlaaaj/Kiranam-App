import { describe, expect, it } from 'vitest';
import { batchSizeOf, capBatch } from './send-limits';
import { sortByEngagement } from './broadcast-audience';

describe('capBatch', () => {
  const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));

  it('sends everyone when there is no batch size', () => {
    const plan = { now: people(5), later: people(2) };
    expect(capBatch(plan, undefined)).toBe(plan);
    expect(capBatch(plan, 0)).toBe(plan);
  });

  it('keeps the first batchSize people and pushes the rest to later, in order', () => {
    const { now, later } = capBatch({ now: people(5), later: [{ id: 'w1' }] }, 2);
    expect(now.map((p) => p.id)).toEqual(['p0', 'p1']);
    expect(later.map((p) => p.id)).toEqual(['p2', 'p3', 'p4', 'w1']);
  });

  it('leaves the plan alone when everyone already fits', () => {
    const plan = { now: people(3), later: [] };
    expect(capBatch(plan, 10)).toBe(plan);
  });
});

describe('batchSizeOf', () => {
  it('reads the size saved with the broadcast', () => {
    expect(batchSizeOf({ audience_filter: { batchSize: 500 } })).toBe(500);
    expect(batchSizeOf({ audience_filter: { batchSize: '300' } })).toBe(300);
  });

  it('is undefined when there is none or it is not usable', () => {
    expect(batchSizeOf({})).toBeUndefined();
    expect(batchSizeOf({ audience_filter: null })).toBeUndefined();
    expect(batchSizeOf({ audience_filter: { batchSize: 0 } })).toBeUndefined();
    expect(batchSizeOf({ audience_filter: { batchSize: 'abc' } })).toBeUndefined();
  });
});

describe('sortByEngagement', () => {
  it('puts the most engaged first and keeps the original order for ties', () => {
    const contacts = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    const scores = new Map([
      ['c', 6],
      ['b', 2],
    ]);
    expect(sortByEngagement(contacts, scores).map((c) => c.id)).toEqual(['c', 'b', 'a', 'd']);
  });
});
