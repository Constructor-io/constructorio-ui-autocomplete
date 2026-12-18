import { renderHook, waitFor } from '@testing-library/react';
import useFetchRecommendationPod from '../../src/hooks/useFetchRecommendationPod';
import { RecommendationsSectionConfiguration } from '../../src/types';
import { getRecommendationPodKey } from '../../src/utils/helpers';

const buildResponse = (section: string) => ({
  request: { section, num_results: 1, pod_id: 'bestsellers' },
  response: {
    results: [
      {
        data: { id: `${section}-id` },
        value: `${section}-value`,
        strategy: { id: 'bestsellers' },
      },
    ],
    total_num_results: 1,
    pod: { id: 'bestsellers', display_name: 'Best Sellers' },
  },
  result_id: `result-${section}`,
});

const makeClient = () => {
  const getRecommendations = jest.fn((_podId: string, params: { section: string }) =>
    Promise.resolve(buildResponse(params.section))
  );
  return { recommendations: { getRecommendations } } as any;
};

describe('useFetchRecommendationPod', () => {
  it('keeps results separate when two pods share a podId but target different indexSectionName', async () => {
    const cioClient = makeClient();
    const pods: RecommendationsSectionConfiguration[] = [
      { type: 'recommendations', podId: 'bestsellers', indexSectionName: 'Products' },
      { type: 'recommendations', podId: 'bestsellers', indexSectionName: 'Search Suggestions' },
    ];

    const { result } = renderHook(() => useFetchRecommendationPod(cioClient, pods));

    await waitFor(() => {
      expect(Object.keys(result.current.recommendationsResults)).toHaveLength(2);
    });

    const productsKey = getRecommendationPodKey({
      podId: 'bestsellers',
      indexSectionName: 'Products',
    });
    const suggestionsKey = getRecommendationPodKey({
      podId: 'bestsellers',
      indexSectionName: 'Search Suggestions',
    });

    expect(result.current.recommendationsResults[productsKey][0].value).toBe('Products-value');
    expect(result.current.recommendationsResults[suggestionsKey][0].value).toBe(
      'Search Suggestions-value'
    );

    expect(result.current.podsData[productsKey].resultId).toBe('result-Products');
    expect(result.current.podsData[suggestionsKey].resultId).toBe('result-Search Suggestions');
  });

  it('keeps results separate when two pods share a podId and indexSectionName but use different filters', async () => {
    const getRecommendations = jest.fn(
      (_podId: string, params: { section: string; filters: { group_id: string } }) => {
        const group = params.filters.group_id;
        return Promise.resolve({
          request: { section: params.section, num_results: 1, pod_id: 'bestsellers' },
          response: {
            results: [
              {
                data: { id: `group-${group}-id` },
                value: `group-${group}-value`,
                strategy: { id: 'bestsellers' },
              },
            ],
            total_num_results: 1,
            pod: { id: 'bestsellers', display_name: 'Best Sellers' },
          },
          result_id: `result-group-${group}`,
        });
      }
    );
    const cioClient = { recommendations: { getRecommendations } } as any;
    const pods: RecommendationsSectionConfiguration[] = [
      {
        type: 'recommendations',
        podId: 'bestsellers',
        indexSectionName: 'Products',
        filters: { group_id: '1657' },
      },
      {
        type: 'recommendations',
        podId: 'bestsellers',
        indexSectionName: 'Products',
        filters: { group_id: '585' },
      },
    ];

    const { result } = renderHook(() => useFetchRecommendationPod(cioClient, pods));

    await waitFor(() => {
      expect(Object.keys(result.current.recommendationsResults)).toHaveLength(2);
    });

    const [firstKey, secondKey] = pods.map(getRecommendationPodKey);

    expect(result.current.recommendationsResults[firstKey][0].value).toBe('group-1657-value');
    expect(result.current.recommendationsResults[secondKey][0].value).toBe('group-585-value');

    expect(result.current.podsData[firstKey].resultId).toBe('result-group-1657');
    expect(result.current.podsData[secondKey].resultId).toBe('result-group-585');
  });

  it('keys a single pod by composite key', async () => {
    const cioClient = makeClient();
    const pods: RecommendationsSectionConfiguration[] = [
      { type: 'recommendations', podId: 'bestsellers', indexSectionName: 'Products' },
    ];

    const { result } = renderHook(() => useFetchRecommendationPod(cioClient, pods));

    await waitFor(() => {
      expect(Object.keys(result.current.recommendationsResults)).toHaveLength(1);
    });

    const key = getRecommendationPodKey({ podId: 'bestsellers', indexSectionName: 'Products' });
    expect(result.current.recommendationsResults[key]).toHaveLength(1);
    expect(result.current.podsData[key].podId).toBe('bestsellers');
  });
});
