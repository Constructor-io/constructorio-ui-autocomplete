import { act, renderHook, waitFor } from '@testing-library/react';
import useRemoveSections from '../../src/hooks/useSections/useRemoveSections';
import useSections from '../../src/hooks/useSections';
import { PodData, UserDefinedSection } from '../../src/types';

const DISABLE_ZERO_STATE_RECS = 'custom_autosuggest_ui_disable_recommendations_in_zero_state';

const recsSection: UserDefinedSection = {
  type: 'recommendations',
  podId: 'bestsellers',
  indexSectionName: 'Products',
};
const customSection: UserDefinedSection = {
  type: 'custom',
  displayName: 'Popular links',
  data: [{ id: 'link-1', value: 'Link 1' }],
} as unknown as UserDefinedSection;
const zeroStateSections = [recsSection, customSection];
const sections: UserDefinedSection[] = [{ indexSectionName: 'Products' }];

const podsDataWith = (request: any): Record<string, PodData> => ({
  'bestsellers::Products': {
    displayName: 'Best Sellers',
    podId: 'bestsellers',
    request,
    resultId: 'result-1',
    numResults: 1,
  } as PodData,
});
const variantRequest = {
  features: { custom_autosuggest_ui: true },
  feature_variants: { custom_autosuggest_ui: DISABLE_ZERO_STATE_RECS },
};

describe('useRemoveSections', () => {
  it('removes only the recommendations sections from the zero state when the API sets the disable-zero-state-recommendations variant', () => {
    const setActiveSections = jest.fn();
    renderHook(() =>
      useRemoveSections(
        sections,
        podsDataWith(variantRequest),
        setActiveSections,
        true,
        zeroStateSections
      )
    );

    expect(setActiveSections).toHaveBeenLastCalledWith([customSection]);
  });

  it('keeps every zero-state section when the response has no such variant', () => {
    const setActiveSections = jest.fn();
    renderHook(() =>
      useRemoveSections(
        sections,
        podsDataWith({ features: { custom_autosuggest_ui: false } }),
        setActiveSections,
        true,
        zeroStateSections
      )
    );

    expect(setActiveSections).toHaveBeenLastCalledWith(zeroStateSections);
  });

  it('keeps every zero-state section before any pod data arrives', () => {
    const setActiveSections = jest.fn();
    renderHook(() => useRemoveSections(sections, {}, setActiveSections, true, zeroStateSections));

    expect(setActiveSections).toHaveBeenLastCalledWith(zeroStateSections);
  });

  it('ignores the variant outside zero state and keeps the query sections', () => {
    const setActiveSections = jest.fn();
    renderHook(() =>
      useRemoveSections(
        sections,
        podsDataWith(variantRequest),
        setActiveSections,
        false,
        zeroStateSections
      )
    );

    expect(setActiveSections).toHaveBeenLastCalledWith(sections);
  });
});

describe('useSections zero-state removal (podsData hydrated from the pod response)', () => {
  const makeClient = (request: any) =>
    ({
      recommendations: {
        getRecommendations: jest.fn(() =>
          Promise.resolve({
            request,
            response: {
              results: [{ data: { id: 'p1' }, value: 'Product 1' }],
              total_num_results: 1,
              pod: { id: 'bestsellers', display_name: 'Best Sellers' },
            },
            result_id: 'result-1',
          })
        ),
      },
    }) as any;

  // Let any follow-up renders (and any extra fetches they would trigger) run before counting calls
  const settle = () =>
    act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 200);
      });
    });

  it('removes the recommendations section once the pod response carries the variant', async () => {
    const cioClient = makeClient(variantRequest);
    const { result } = renderHook(() => useSections('', cioClient, sections, zeroStateSections));

    await waitFor(() => {
      expect(result.current.activeSections).toEqual([customSection]);
    });
    await settle();
    expect(cioClient.recommendations.getRecommendations).toHaveBeenCalledTimes(1);
  });

  it('keeps the recommendations section when the response has no variant', async () => {
    const cioClient = makeClient({ features: {} });
    const { result } = renderHook(() => useSections('', cioClient, sections, zeroStateSections));

    await waitFor(() => {
      expect(result.current.podsData['bestsellers::Products']).toBeDefined();
    });
    expect(result.current.activeSections.map((s) => s.type)).toEqual(['recommendations', 'custom']);
  });

  it('fetches the zero-state pods once: hydrating podsData does not trigger a refetch', async () => {
    const cioClient = makeClient({ features: {} });
    const { result } = renderHook(() => useSections('', cioClient, sections, zeroStateSections));

    await waitFor(() => {
      expect(result.current.podsData['bestsellers::Products']).toBeDefined();
    });
    await settle();
    expect(cioClient.recommendations.getRecommendations).toHaveBeenCalledTimes(1);
    // The dashboard display name still merges in from the hydrated podsData
    expect(result.current.activeSections[0].displayName).toBe('Best Sellers');
  });
});
