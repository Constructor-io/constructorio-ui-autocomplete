'use client';

import { useMemo, useRef, useState } from 'react';
import useCioClient from './useCioClient';
import useDownShift from './useDownShift';
import {
  CioClientConfig,
  Section,
  UserDefinedSection,
  HTMLPropsWithCioDataAttributes,
  Item,
  UseCioAutocompleteOptions,
  AutocompleteSubmitEvent,
  OnSubmit,
} from '../types';
import usePrevious from './usePrevious';
import {
  getItemPosition,
  getItemsForActiveSections,
  getRecommendationPodKey,
} from '../utils/helpers';
import { toKebabCase } from '../utils/format';
import { trackRecommendationView, trackSearchSubmit } from '../utils/tracking';
import { getFeatures } from '../utils/features';
import useConsoleErrors from './useConsoleErrors';
import useSections from './useSections';
import useRecommendationsObserver from './useRecommendationsObserver';
import { isCustomSection, isRecommendationsSection, isRecentSearchesSection } from '../typeGuards';
import useNormalizedProps from './useNormalizedProps';
import useCustomBlur from './useCustomBlur';
import {
  getItemCnstrcDataAttributes,
  getRecommendationsSectionCnstrcDataAttributes,
  cnstrcDataAttrs,
  normalizeSeedItems,
} from '../utils/dataAttributeHelpers';
import { shopifyDefaults } from '../utils/shopifyDefaults';

export const defaultSections: UserDefinedSection[] = [
  {
    indexSectionName: 'Search Suggestions',
    type: 'autocomplete',
  },
  {
    indexSectionName: 'Products',
    type: 'autocomplete',
  },
];

const useCioAutocomplete = (options: UseCioAutocompleteOptions) => {
  const { sections, zeroStateSections, cioClientOptions, advancedParameters } =
    useNormalizedProps(options);

  const {
    onSubmit: onSubmitProp,
    onChange,
    openOnFocus,
    apiKey,
    cioJsClient,
    placeholder: placeholderProp,
    autocompleteClassName = 'cio-autocomplete',
    defaultInput,
    useShopifyDefaults,
    shopifySettings,
    getSearchResultsUrl,
    ...rest
  } = options;

  let placeholder = 'What can we help you find today?';
  if (placeholderProp) {
    placeholder = placeholderProp;
  } else if (useShopifyDefaults) {
    placeholder = shopifyDefaults.placeholder;
  }

  let onSubmit: OnSubmit | undefined;
  if (onSubmitProp) {
    onSubmit = onSubmitProp;
  } else if (useShopifyDefaults) {
    onSubmit = (e: AutocompleteSubmitEvent) => shopifyDefaults.onSubmit(e, shopifySettings);
  }

  const [query, setQuery] = useState(defaultInput || '');
  const isFocusingClick = useRef(false);
  // True between a mousedown on the input and the click that follows it.
  const isMouseDownOnInput = useRef(false);
  const previousQuery = usePrevious(query);
  const cioClient = useCioClient({
    apiKey,
    cioJsClient,
    cioClientOptions,
    cioJsClientOptions: options.cioJsClientOptions,
  } as CioClientConfig);

  // Get autocomplete sections (autocomplete + recommendations + custom + recentSearches)
  const {
    fetchRecommendationResults,
    activeSections,
    activeSectionsWithData,
    zeroStateActiveSections,
    request,
    totalNumResultsPerSection,
    podsData,
  } = useSections(query, cioClient, sections, zeroStateSections, advancedParameters);

  const features = useMemo(() => getFeatures(request), [request]);

  // Get dropdown items array from active sections (autocomplete + recommendations + custom + recentSearches)
  const items = useMemo(
    () => getItemsForActiveSections(activeSectionsWithData),
    [activeSectionsWithData]
  );
  const {
    isOpen,
    getMenuProps,
    getLabelProps,
    openMenu,
    closeMenu,
    highlightedIndex,
    getInputProps,
    getItemProps: getItemPropsDownShift,
  } = useDownShift({
    setQuery,
    items,
    onSubmit,
    cioClient,
    previousQuery,
    ...rest,
  });

  // Close dropdown when clicking outside of the autocomplete container
  useCustomBlur(isOpen, closeMenu, autocompleteClassName);

  // Log console errors
  useConsoleErrors(sections, activeSections);

  // Track recommendation view
  useRecommendationsObserver(isOpen, activeSectionsWithData, cioClient, trackRecommendationView);

  return {
    query,
    sections: activeSectionsWithData,
    totalNumResultsPerSection,
    request,
    featureToggles: features,
    isOpen,
    getMenuProps: () => ({
      ...getMenuProps(),
      className: 'cio-results',
      'data-testid': 'cio-results',
      [cnstrcDataAttrs.autocomplete.autocompleteContainer]: '',
    }),
    getLabelProps,
    openMenu,
    closeMenu,
    getItemProps: (item: Item) => {
      const { index, sectionId } = getItemPosition({ item, items });
      const sectionItemTestId = `cio-item-${sectionId?.replace(' ', '')}`;
      const downshiftItemProps = getItemPropsDownShift({ item, index });

      // Products always have links,
      // Search Suggestions and Recent Searches with getSearchResultsUrl have links
      const hasLink =
        item.data?.url ||
        (item.section === 'Search Suggestions' && getSearchResultsUrl) ||
        (item.section === 'recent-searches' && getSearchResultsUrl) ||
        false;

      const nonInteractiveItemsProps = {
        tabIndex: 0,
        onKeyDown: (event: React.KeyboardEvent) => {
          const { code, key } = event;
          const isEnter = code === 'Enter' || key === 'Enter';

          if (isEnter) {
            event.preventDefault();
            // Trigger default click behavior. downshift 8 types this handler as optional and
            // as a mouse handler, but it only dispatches ItemClick and reads nothing off the
            // event, so forwarding the keyboard event is safe.
            downshiftItemProps.onClick?.(event as unknown as React.MouseEvent);
          }
        },
      };

      // Get all data attributes using the helper function
      const dataAttributes = getItemCnstrcDataAttributes(item);

      return {
        ...downshiftItemProps,
        // @deprecated `sectionItemTestId` will be removed as a className in the next major version
        className: `cio-item ${sectionItemTestId}`,
        'data-testid': sectionItemTestId,
        ...dataAttributes,
        ...(hasLink ? {} : nonInteractiveItemsProps),
      };
    },
    getInputProps: () => ({
      ...getInputProps({
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
          setQuery(e.target.value);
          if (onChange) {
            onChange(e.target.value);
          }
        },
        onMouseDown: (event: React.MouseEvent<HTMLInputElement>) => {
          const root = event.currentTarget.getRootNode() as Document | ShadowRoot;
          // True if this click is the one that focuses the input.
          isFocusingClick.current = root.activeElement !== event.currentTarget;
          isMouseDownOnInput.current = true;
        },
        onClick: (event: React.MouseEvent<HTMLInputElement>) => {
          // downshift 8 toggles the menu from its own onClick (InputClick), which would undo
          // the open our onFocus just did. Suppress it on the first click/ onFocus.
          if (isFocusingClick.current) {
            const nativeEvent = event.nativeEvent as MouseEvent & {
              preventDownshiftDefault?: boolean;
            };
            nativeEvent.preventDownshiftDefault = true;
          }
          isFocusingClick.current = false;
          isMouseDownOnInput.current = false;
        },
        onBlur: () => {
          // A mousedown that never became a click (e.g. dragged off the input).
          isMouseDownOnInput.current = false;
        },
      }),
      value: query,
      onFocus: () => {
        // A mousedown on the input already decided (onMouseDown). Otherwise the focus came from
        // a <label> click, keyboard or code: only suppress the next click if the menu was closed.
        if (!isMouseDownOnInput.current) isFocusingClick.current = !isOpen;
        if (options.onFocus) {
          options.onFocus();
        }
        if (zeroStateActiveSections && openOnFocus !== false && activeSections.length > 0) {
          openMenu();
        }
        if (query?.length) {
          openMenu();
        }
        try {
          if (advancedParameters?.fetchZeroStateOnFocus) {
            fetchRecommendationResults();
          }
          cioClient?.tracker?.trackInputFocus();
        } catch (error) {
          // eslint-disable-next-line no-console
          console.log(error);
        }
      },
      className: 'cio-input',
      'data-testid': 'cio-input',
      [cnstrcDataAttrs.autocomplete.input]: '',
      placeholder,
      onKeyDownCapture: ({ code, key, nativeEvent }) => {
        const isEnter = code === 'Enter' || key === 'Enter';
        const isHome = code === 'Home' || key === 'Home';
        const isEnd = code === 'End' || key === 'End';

        const isUserInput = highlightedIndex < 0;
        if (isOpen && isEnter && isUserInput && query?.length) {
          if (onSubmit) {
            onSubmit({ query });
          }
          try {
            trackSearchSubmit(cioClient, query, { originalQuery: query });
          } catch (error) {
            // eslint-disable-next-line no-console
            console.log(error);
          }
        }

        if (isHome || isEnd) {
          // eslint-disable-next-line no-param-reassign
          nativeEvent.preventDownshiftDefault = true;
        }
      },
    }),
    getFormProps: () => ({
      onSubmit: (event) => {
        event.preventDefault();
        if (onSubmit) {
          onSubmit({ query });
        }
        try {
          trackSearchSubmit(cioClient, query, { originalQuery: query });
        } catch (error) {
          // eslint-disable-next-line no-console
          console.log(error);
        }
        return { query };
      },
      className: 'cio-form',
      'data-testid': 'cio-form',
      [cnstrcDataAttrs.autocomplete.inputForm]: '',
    }),
    getSectionProps: (section: Section) => {
      // @deprecated ClassNames derived from this fn will be removed in the next major version
      const getDeprecatedClassNames = () => {
        const { type } = section;
        let sectionTitle: string;

        const indexSectionName =
          type !== 'custom' && type !== 'recentSearches' && section.indexSectionName
            ? toKebabCase(section.indexSectionName)
            : '';

        switch (type) {
          case 'recommendations':
            sectionTitle = section.podId;
            break;
          case 'autocomplete':
            sectionTitle = section.displayName || section.indexSectionName;
            break;
          case 'custom':
          case 'recentSearches':
            sectionTitle = section.displayName;
            break;
          default:
            sectionTitle = section.displayName || section.indexSectionName;
            break;
        }

        return `${sectionTitle} ${indexSectionName}`;
      };

      // Always add the indexSectionName (defaults to Products) as a class to the section container for the styles
      // Even if the section is a recommendation pod, if the results are "Products" or "Search Suggestions"
      // ... they should be styled accordingly
      let sectionListingType = '';
      switch (section.type) {
        case 'custom':
          sectionListingType = 'custom';
          break;
        case 'recentSearches':
          sectionListingType = 'recent-searches';
          break;
        default:
          sectionListingType = toKebabCase(
            section.indexSectionName || section.data[0]?.section || 'Products'
          );
          break;
      }

      const attributes: HTMLPropsWithCioDataAttributes = {
        className: `cio-section cio-section-${sectionListingType} ${getDeprecatedClassNames()}`,
        ref: section.ref,
        role: 'none',
        [cnstrcDataAttrs.common.section]:
          section.data[0]?.section ||
          (isCustomSection(section) || isRecentSearchesSection(section)
            ? undefined
            : section.indexSectionName),
      };

      if (isCustomSection(section)) {
        attributes[cnstrcDataAttrs.custom.customSection] = true;
        attributes[cnstrcDataAttrs.custom.customSectionName] = section.displayName;
      }

      // Add data attributes for recommendations using helper
      if (isRecommendationsSection(section)) {
        const podData = podsData?.[getRecommendationPodKey(section)];
        const seedItems = normalizeSeedItems(section.itemIds);

        const recommendationAttributes = getRecommendationsSectionCnstrcDataAttributes(
          section,
          podData?.resultId,
          podData?.numResults,
          seedItems
        );

        Object.assign(attributes, recommendationAttributes);
      }

      // Remove section data attribute for recent searches
      if (isRecentSearchesSection(section)) {
        delete attributes[cnstrcDataAttrs.common.section];
      }

      return attributes;
    },
    setQuery,
    cioClient,
    autocompleteClassName,
    selectedItem: items[highlightedIndex],
    advancedParameters,
    getSearchResultsUrl,
  };
};

export default useCioAutocomplete;
