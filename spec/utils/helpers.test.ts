import { getItemPosition } from '../../src/utils/helpers';
import type { Item } from '../../src/types';

// Minimal Item fixtures: getItemPosition only reads id/section, but the
// fields below are required by the client Item type.
const suggestion = (value: string, totalNumResults: number): Item =>
  ({
    value,
    section: 'Search Suggestions',
    data: { total_num_results: totalNumResults },
    labels: {},
    matched_terms: [],
    is_slotted: false,
  }) as Item;

const product = (value: string, id: string, variationId?: string): Item =>
  ({
    value,
    section: 'Products',
    id,
    data: { id, variation_id: variationId },
    labels: {},
    matched_terms: [],
    is_slotted: false,
  }) as Item;

describe('getItemPosition', () => {
  it('finds id-less items by reference rather than returning the first id-less item', () => {
    const items: Item[] = [
      suggestion('red shoes', 12),
      suggestion('red heels', 3),
      suggestion('red boots', 7),
    ];

    expect(getItemPosition({ item: items[0], items })).toEqual({
      index: 0,
      sectionId: 'Search Suggestions',
    });
    expect(getItemPosition({ item: items[1], items }).index).toBe(1);
    expect(getItemPosition({ item: items[2], items }).index).toBe(2);
  });

  it('finds the correct variation when items share a data.id', () => {
    const items: Item[] = [product('p1 red', 'p1', 'v-red'), product('p1 blue', 'p1', 'v-blue')];

    expect(getItemPosition({ item: items[1], items }).index).toBe(1);
  });

  it('falls back to id matching for items not in the list by reference', () => {
    const items: Item[] = [product('first', 'a'), product('second', 'b')];
    const detachedItem = product('second', 'b');

    expect(getItemPosition({ item: detachedItem, items }).index).toBe(1);
  });

  it('returns -1 instead of matching an unrelated id-less item', () => {
    const items: Item[] = [suggestion('first', 1), suggestion('second', 2)];
    const detachedItem = suggestion('not in list', 0);

    expect(getItemPosition({ item: detachedItem, items }).index).toBe(-1);
  });
});
