import React, { ReactElement, useContext } from 'react';
import { Section } from '../../../types';
import SectionItem from '../SectionItem/SectionItem';
import CustomSectionItem from '../SectionItem/CustomSectionItem';
import { translate } from '../../../utils/helpers';
import { camelToStartCase } from '../../../utils/format';
import { CioAutocompleteContext } from '../CioAutocompleteProvider';
import NoResults from '../AutocompleteResults/NoResults';
import { cnstrcDataAttrs } from '../../../utils/dataAttributeHelpers';

export type RenderSectionItemsList = (renderResultsArguments: {
  section: Section;
}) => ReactElement | null;

type SectionItemsListProps = {
  section: Section;
  children?: RenderSectionItemsList;
};

// eslint-disable-next-line func-names
const DefaultRenderSectionItemsList: RenderSectionItemsList = function ({ section }) {
  const { getSectionProps, query, getFormProps, advancedParameters } =
    useContext(CioAutocompleteContext);
  const { displayShowAllResultsButton, translations } = advancedParameters || {};
  const { onSubmit } = getFormProps();
  const { type, displayName, displayNoResultsMessage } = section;
  let sectionTitle = displayName;

  if (!sectionTitle) {
    switch (type) {
      case 'recommendations':
        sectionTitle = section.podId;
        break;
      case 'autocomplete':
        sectionTitle = section.indexSectionName;
        break;
      case 'custom':
        sectionTitle = section.displayName;
        break;
      case 'recentSearches':
        sectionTitle = section.displayName;
        break;
      default:
        sectionTitle = section.indexSectionName;
        break;
    }
  }

  // Display no results message
  if (!section?.data?.length && displayNoResultsMessage)
    return (
      <li {...getSectionProps(section)}>
        <h5 className='cio-section-name cio-sectionName' aria-hidden>
          {camelToStartCase(sectionTitle)}
        </h5>
        <NoResults />
      </li>
    );

  if (!section?.data?.length) return null;

  // @deprecated `cio-sectionName` will be removed in the next major release
  return (
    <li {...getSectionProps(section)}>
      <h5 className='cio-section-name cio-sectionName' aria-hidden>
        {camelToStartCase(sectionTitle)}
      </h5>
      <ul className='cio-section-items' role='none'>
        {section?.data?.map((item, itemIndex) => {
          // Items may have no id/variation_id; fall back to a composite key
          // rather than `undefined`, which collides across rows.
          const itemKey =
            item?.data?.variation_id || item?.id || `${itemIndex}-${item?.value || ''}`;
          if (typeof section?.renderItem === 'function') {
            return (
              <CustomSectionItem
                renderItem={section.renderItem}
                item={item}
                query={query}
                key={itemKey}
              />
            );
          }
          return (
            <SectionItem
              item={item}
              key={itemKey}
              displaySearchTermHighlights={section.displaySearchTermHighlights}
            />
          );
        })}
      </ul>
      {displayShowAllResultsButton &&
        (typeof type === 'undefined' || type === 'autocomplete') &&
        section.indexSectionName === 'Products' && (
          <div className='cio-section-footer'>
            <button
              {...{ [cnstrcDataAttrs.autocomplete.searchSubmitButton]: '' }}
              className='cio-show-all-results-button'
              type='button'
              onClick={onSubmit}>
              {translate('show all results', translations)}
            </button>
          </div>
        )}
    </li>
  );
};

export default function SectionItemsList(props: SectionItemsListProps) {
  const { section, children = DefaultRenderSectionItemsList } = props;

  return children({ section });
}
