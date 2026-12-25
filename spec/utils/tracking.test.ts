import { trackRecommendationView } from '../../src/utils/tracking';
import { RecommendationsSection } from '../../src/types';

const makeTarget = (dataset: Record<string, string | undefined>) => {
  const target = document.createElement('div');
  Object.entries(dataset).forEach(([key, value]) => {
    if (value !== undefined) target.dataset[key] = value;
  });
  return target;
};

// `target` is the element the section renders into: the one useRecommendationsObserver observes
const makeSection = (
  indexSectionName: string,
  target: HTMLElement,
  itemName: string = indexSectionName
): RecommendationsSection =>
  ({
    type: 'recommendations',
    podId: 'bestsellers',
    indexSectionName,
    data: [{ value: `${itemName}-value`, data: { id: `${itemName}-id` } }],
    ref: { current: target },
  }) as unknown as RecommendationsSection;

const makeClient = () => {
  const trackRecommendationViewSpy = jest.fn();
  return {
    client: { tracker: { trackRecommendationView: trackRecommendationViewSpy } } as any,
    trackRecommendationViewSpy,
  };
};

describe('trackRecommendationView', () => {
  it('matches the observed section when two sections share a podId but not a section', () => {
    const { client, trackRecommendationViewSpy } = makeClient();
    const productsTarget = makeTarget({
      cnstrcRecommendationsPodId: 'bestsellers',
      cnstrcSection: 'Products',
    });
    const suggestionsTarget = makeTarget({
      cnstrcRecommendationsPodId: 'bestsellers',
      cnstrcSection: 'Search Suggestions',
    });
    const sections = [
      makeSection('Products', productsTarget),
      makeSection('Search Suggestions', suggestionsTarget),
    ];

    trackRecommendationView(suggestionsTarget, sections, client);

    expect(trackRecommendationViewSpy).toHaveBeenCalledTimes(1);
    const payload = trackRecommendationViewSpy.mock.calls[0][0];
    expect(payload.section).toBe('Search Suggestions');
    expect(payload.numResultsViewed).toBe(1);
    expect(payload.items).toEqual([
      {
        itemId: 'Search Suggestions-id',
        itemName: 'Search Suggestions-value',
        variationId: undefined,
      },
    ]);
  });

  it('matches the observed section when two sections share a podId and a section', () => {
    const { client, trackRecommendationViewSpy } = makeClient();
    // Same pod and section with different filters: the data attributes are identical
    const dataset = { cnstrcRecommendationsPodId: 'bestsellers', cnstrcSection: 'Products' };
    const firstTarget = makeTarget(dataset);
    const secondTarget = makeTarget(dataset);
    const sections = [
      makeSection('Products', firstTarget, 'group-1657'),
      makeSection('Products', secondTarget, 'group-585'),
    ];

    trackRecommendationView(secondTarget, sections, client);

    expect(trackRecommendationViewSpy).toHaveBeenCalledTimes(1);
    const payload = trackRecommendationViewSpy.mock.calls[0][0];
    expect(payload.section).toBe('Products');
    expect(payload.numResultsViewed).toBe(1);
    expect(payload.items).toEqual([
      { itemId: 'group-585-id', itemName: 'group-585-value', variationId: undefined },
    ]);
  });

  it('matches the observed section when the section attribute is missing', () => {
    const { client, trackRecommendationViewSpy } = makeClient();
    const productsTarget = makeTarget({ cnstrcRecommendationsPodId: 'bestsellers' });
    const suggestionsTarget = makeTarget({
      cnstrcRecommendationsPodId: 'bestsellers',
      cnstrcSection: 'Search Suggestions',
    });
    const sections = [
      makeSection('Search Suggestions', suggestionsTarget),
      makeSection('Products', productsTarget),
    ];

    trackRecommendationView(productsTarget, sections, client);

    expect(trackRecommendationViewSpy).toHaveBeenCalledTimes(1);
    const payload = trackRecommendationViewSpy.mock.calls[0][0];
    expect(payload.numResultsViewed).toBe(1);
    expect(payload.items).toEqual([
      { itemId: 'Products-id', itemName: 'Products-value', variationId: undefined },
    ]);
  });
});
