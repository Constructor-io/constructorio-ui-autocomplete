import { Nullable } from '@constructor-io/constructorio-client-javascript';
import ConstructorIOClient from '@constructor-io/constructorio-client-javascript/lib/types/constructorio';
import { isRecommendationsSection } from '../typeGuards';
import { Section } from '../types';

// eslint-disable-next-line import/no-cycle
import { CONSTANTS, storeRecentSearches, storeRecentAction } from './beaconUtils';
import { storageSetItem, storageRemoveItem } from './storage';

export function isTrackingRequestSent(trackingRequestUrl: string) {
  // eslint-disable-next-line
  const trackingRequestsQueue = window.localStorage?._constructorio_requests;

  return (
    trackingRequestsQueue &&
    JSON.parse(trackingRequestsQueue)?.some((request) => request?.url?.includes(trackingRequestUrl))
  );
}
export const trackRecommendationView = (
  target: HTMLElement,
  activeSectionsWithData: Section[],
  cioClient: Nullable<ConstructorIOClient>
) => {
  if (target.dataset.cnstrcRecommendationsPodId) {
    // Match the section by the element it renders into, which is the one the observer watches.
    // A podId may be reused across sections (Products vs. Search Suggestions), and the same pod
    // and section may be reused with different filters, so the target's data attributes can be
    // identical for two sections.
    const recommendationSection = activeSectionsWithData.find(
      (section) => isRecommendationsSection(section) && section.ref?.current === target
    );
    const recommendationItems = recommendationSection?.data.map((item) => ({
      itemId: item.data?.id as string | undefined,
      itemName: item.value,
      variationId: item.data?.variation_id as string | undefined,
    }));

    cioClient?.tracker.trackRecommendationView({
      podId: target.dataset.cnstrcRecommendationsPodId,
      numResultsViewed: recommendationItems?.length || 0,
      url: window.location.href,
      section: target.dataset.cnstrcSection,
      items: recommendationItems,
    });
  }
};
export const trackSearchSubmit = (cioClient, term: string, autocompleteData = {}) => {
  cioClient?.tracker.trackSearchSubmit(term, autocompleteData);
  storageSetItem(CONSTANTS.SEARCH_TERM_STORAGE_KEY, term);
  storeRecentSearches(term, {});
  storeRecentAction(CONSTANTS.SEARCH_SUBMIT);
};
export const trackAutocompleteSelect = (cioClient, itemName, autocompleteData: any = {}) => {
  cioClient?.tracker.trackAutocompleteSelect(itemName, autocompleteData);
  if (autocompleteData?.section! === 'Products') {
    storageRemoveItem(CONSTANTS.SEARCH_TERM_STORAGE_KEY);
  }
};

export const trackRecommendationSelect = (cioClient, recommendationData: any = {}) => {
  storageRemoveItem(CONSTANTS.SEARCH_TERM_STORAGE_KEY);
  cioClient?.tracker.trackRecommendationClick(recommendationData);
};

export const captureTrackingRequest = async (
  urlPattern: string,
  action: () => Promise<void>
): Promise<boolean> => {
  let trackingCaptured = false;
  const originalSetItem = Storage.prototype.setItem;

  Storage.prototype.setItem = function setItemInterceptor(key, value) {
    if (key === '_constructorio_requests') {
      try {
        const requests = JSON.parse(value);
        if (requests.some((req: any) => req?.url?.includes(urlPattern))) {
          trackingCaptured = true;
        }
      } catch (e) {
        // Ignore parsing errors
      }
    }
    return originalSetItem.call(this, key, value);
  };

  await action();

  Storage.prototype.setItem = originalSetItem;

  return trackingCaptured || isTrackingRequestSent(urlPattern);
};
