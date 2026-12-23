import { useRef } from 'react';
import { useCombobox, UseComboboxProps, UseComboboxReturnValue } from 'downshift';
import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';
import { Nullable } from '@constructor-io/constructorio-client-javascript/lib/types';
import { Item, OnSubmit } from '../types';
import { isRecentSearches } from '../typeGuards';
import {
  trackSearchSubmit,
  trackAutocompleteSelect,
  trackRecommendationSelect,
} from '../utils/tracking';

let idCounter = 0;

interface UseDownShiftOptions extends UseComboboxProps<Item> {
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  onSubmit?: OnSubmit;
  previousQuery?: string;
  cioClient: Nullable<ConstructorIOClient>;
}

export type DownShift = UseComboboxReturnValue<Item>;

type UseDownShift = (options: UseDownShiftOptions) => DownShift;

const useDownShift: UseDownShift = ({
  setQuery,
  items,
  onSubmit,
  cioClient,
  previousQuery = '',
  ...rest
}) => {
  const idRef = useRef<string>();
  if (!idRef.current) {
    idRef.current = `cio-autocomplete-${idCounter}`;
    idCounter += 1;
  }

  return useCombobox({
    id: idRef.current,
    items,
    itemToString: (item) => item?.value || '',
    onSelectedItemChange({ selectedItem }) {
      if (selectedItem) {
        if (selectedItem?.value) {
          if (onSubmit) onSubmit({ item: selectedItem, originalQuery: previousQuery });
          try {
            if (
              selectedItem?.section === 'Search Suggestions' ||
              selectedItem?.section === 'recent-searches'
            ) {
              setQuery(selectedItem.value || '');
              trackSearchSubmit(cioClient, selectedItem.value, {
                originalQuery: previousQuery,
              });
            }

            // Autocomplete Select tracking
            // Recommendation Select tracking
            if (
              !isRecentSearches(selectedItem) &&
              selectedItem.podId &&
              selectedItem.data?.id &&
              selectedItem.strategy
            ) {
              const recommendationData = {
                itemName: selectedItem.value,
                itemId: selectedItem.data.id,
                variationId: selectedItem.data.variation_id,
                podId: selectedItem.podId,
                strategyId: selectedItem.strategy.id,
                section: selectedItem.section,
                resultId: selectedItem.result_id,
              };
              trackRecommendationSelect(cioClient, recommendationData);

              // Select tracking for all other Constructor sections:
              // (ie: Search Suggestions, Products, Custom Cio sections, etc)
              // This does not apply to custom user defined sections that aren't part of Constructor index
            } else if (!isRecentSearches(selectedItem) && selectedItem.result_id) {
              const selectData = {
                originalQuery: previousQuery,
                section: selectedItem.section,
                itemId: selectedItem.data?.id,
              };

              trackAutocompleteSelect(cioClient, selectedItem.value, selectData);

              // Track recent searches as Search Suggestions
            } else if (isRecentSearches(selectedItem)) {
              const selectData = {
                originalQuery: previousQuery,
                section: 'Search Suggestions',
              };

              trackAutocompleteSelect(cioClient, selectedItem.value, selectData);
            }
          } catch (error) {
            // eslint-disable-next-line no-console
            console.log(error);
          }
        }
      }
    },
    stateReducer: (state, actionAndChanges) => {
      const { type, changes } = actionAndChanges;

      // Override dropdown close on blur
      if (type === useCombobox.stateChangeTypes.InputBlur) {
        return { ...changes, isOpen: state.isOpen };
      }
      return changes;
    },
    ...rest,
  });
};

export default useDownShift;
