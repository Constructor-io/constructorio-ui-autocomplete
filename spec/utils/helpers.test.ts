import { RecommendationsSectionConfiguration } from '../../src/types';
import { getRecommendationPodKey } from '../../src/utils/helpers';

describe('getRecommendationPodKey', () => {
  it('is podId and indexSectionName for a section without request parameters', () => {
    expect(getRecommendationPodKey({ podId: 'bestsellers', indexSectionName: 'Products' })).toBe(
      'bestsellers::Products'
    );
  });

  it('defaults a missing indexSectionName to Products', () => {
    expect(getRecommendationPodKey({ podId: 'bestsellers' })).toBe('bestsellers::Products');
  });

  it('differs for sections that share podId and indexSectionName but use different filters', () => {
    const first = getRecommendationPodKey({
      podId: 'bestsellers',
      indexSectionName: 'Products',
      filters: { group_id: '1657' },
    });
    const second = getRecommendationPodKey({
      podId: 'bestsellers',
      indexSectionName: 'Products',
      filters: { group_id: '585' },
    });

    expect(first).not.toBe(second);
    expect(first).not.toBe('bestsellers::Products');
  });

  it.each([
    ['numResults', { numResults: 3 }, { numResults: 6 }],
    ['itemIds', { itemIds: ['a'] }, { itemIds: ['b'] }],
    ['term', { term: 'shirt' }, { term: 'pants' }],
    ['variationsMap', { variationsMap: { values: { a: { aggregation: 'min', field: 'x' } } } }, {}],
    ['hiddenFields', { hiddenFields: ['a'] }, { hiddenFields: ['b'] }],
    ['preFilterExpression', { preFilterExpression: { name: 'color', value: 'red' } }, {}],
    [
      'fmtOptions',
      { fmtOptions: { groups_max_depth: 1 } },
      { fmtOptions: { groups_max_depth: 2 } },
    ],
  ])('differs for sections that only differ in %s', (_name, firstParameters, secondParameters) => {
    const base = { podId: 'bestsellers', indexSectionName: 'Products' };

    expect(getRecommendationPodKey({ ...base, ...firstParameters } as any)).not.toBe(
      getRecommendationPodKey({ ...base, ...secondParameters } as any)
    );
  });

  it('is the same for two sections with the same request parameters', () => {
    const section = { podId: 'bestsellers', indexSectionName: 'Products', filters: { a: '1' } };

    expect(getRecommendationPodKey({ ...section })).toBe(getRecommendationPodKey({ ...section }));
  });

  it('ignores fields that are not sent with the request', () => {
    const section: RecommendationsSectionConfiguration = {
      type: 'recommendations',
      podId: 'bestsellers',
      indexSectionName: 'Products',
      filters: { a: '1' },
    };
    // useActiveSections writes the dashboard display name into the section after the fetch
    const sectionWithDisplayFields: RecommendationsSectionConfiguration = {
      ...section,
      displayName: 'Best Sellers',
      ref: { current: null },
    };

    expect(getRecommendationPodKey(sectionWithDisplayFields)).toBe(
      getRecommendationPodKey(section)
    );
  });
});
