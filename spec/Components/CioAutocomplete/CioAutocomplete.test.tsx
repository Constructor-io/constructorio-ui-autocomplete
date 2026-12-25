/* eslint-disable no-console */
import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { CioAutocomplete } from '../../../src';
import { mockCioClientJS } from '../../test-utils';
import * as helpers from '../../../src/utils/helpers';
import { apiKey as DEMO_API_KEY, onSubmitDefault as onSubmit } from '../../../src/constants';
import { cnstrcDataAttrs } from '../../../src/utils/dataAttributeHelpers';

describe('CioAutocomplete Client-Side Rendering', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    jest.resetAllMocks();
  });

  it("Logs an error if apiKey or cioJsClient isn't provided", () => {
    // @ts-ignore
    render(<CioAutocomplete />);

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('Either apiKey or cioJsClient is required')
    );
  });

  it("Doesn't throw error if we provide an API key", () => {
    expect(() => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={() => {}} />);
    }).not.toThrow();

    expect(console.error).not.toHaveBeenCalled();
  });

  it("Doesn't throw error if we provide a ConstructorIO Client", () => {
    expect(() => {
      render(<CioAutocomplete cioJsClient={mockCioClientJS()} onSubmit={() => {}} />);
    }).not.toThrow();

    expect(console.error).not.toHaveBeenCalled();
  });

  it("Doesn't throw error if we provide a CIOClientOptions", () => {
    const cioJsClientOptions = { apiKey: DEMO_API_KEY, serviceUrl: 'https://ac.cnstrc.com' };

    expect(() => {
      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClientOptions={cioJsClientOptions}
          onSubmit={() => {}}
        />
      );
    }).not.toThrow();

    expect(console.error).not.toHaveBeenCalled();
  });

  it('Supports cioJsClientOptions for backwards compatibility', async () => {
    // Spy on getCioClient to verify cioJsClientOptions are used
    const getCioClientSpy = jest.spyOn(helpers, 'getCioClient');

    const cioJsClientOptions = {
      apiKey: DEMO_API_KEY,
      serviceUrl: 'https://legacy-service.cnstrc.com',
    };

    render(
      <CioAutocomplete
        apiKey={DEMO_API_KEY}
        cioJsClientOptions={cioJsClientOptions}
        onSubmit={() => {}}
      />
    );

    // Verify getCioClient was called with cioJsClientOptions
    expect(getCioClientSpy).toHaveBeenCalledWith(
      DEMO_API_KEY,
      expect.objectContaining({
        serviceUrl: 'https://legacy-service.cnstrc.com',
      })
    );

    getCioClientSpy.mockRestore();
  });

  it('Render custom placeholder when passed as a prop', () => {
    const { getByPlaceholderText } = render(
      <CioAutocomplete
        apiKey={DEMO_API_KEY}
        placeholder='Custom placeholder text'
        onSubmit={() => {}}
      />
    );

    expect(getByPlaceholderText('Custom placeholder text')).toBeInTheDocument();
  });

  it('Renders sl-campaign data attributes when present in item labels', async () => {
    const mockCioClient = mockCioClientJS();

    // Mock response with sl_campaign labels
    mockCioClient.autocomplete.getAutocompleteResults = jest.fn().mockResolvedValue({
      sections: {
        Products: [
          {
            matched_terms: [],
            labels: {
              sl_campaign_id: 'test-campaign-123',
              sl_campaign_owner: 'test-owner',
            },
            data: {
              id: 'product-1',
              url: 'https://example.com/product-1',
              image_url: 'https://example.com/image.png',
            },
            value: 'Product With Campaign',
          },
        ],
      },
      total_num_results_per_section: {
        Products: 1,
      },
      result_id: '123',
      request: { term: 'test' },
    });

    render(
      <CioAutocomplete apiKey={DEMO_API_KEY} cioJsClient={mockCioClient} onSubmit={() => {}} />
    );

    const searchInput = screen.getByRole('combobox');
    fireEvent.change(searchInput, { target: { value: 'test' } });

    // Find the product item
    const options = await screen.findAllByRole('option', undefined, { timeout: 5000 });
    const productOption = options.find(
      (elem) => elem.getAttribute('data-cnstrc-item-section') === 'Products'
    );

    // Assert data-cnstrc-sl-campaign-id and data-cnstrc-sl-campaign-owner are present
    expect(productOption).toHaveAttribute('data-cnstrc-sl-campaign-id', 'test-campaign-123');
    expect(productOption).toHaveAttribute('data-cnstrc-sl-campaign-owner', 'test-owner');
  });

  it('Does not render sl-campaign data attributes when not present in item labels', async () => {
    const mockCioClient = mockCioClientJS();

    mockCioClient.autocomplete.getAutocompleteResults = jest.fn().mockResolvedValue({
      sections: {
        Products: [
          {
            matched_terms: [],
            data: {
              id: 'product-1',
              url: 'https://example.com/product-1',
              image_url: 'https://example.com/image.png',
            },
            value: 'Product Without Campaign',
          },
        ],
      },
      total_num_results_per_section: {
        Products: 1,
      },
      result_id: '123',
      request: { term: 'test' },
    });

    render(
      <CioAutocomplete apiKey={DEMO_API_KEY} cioJsClient={mockCioClient} onSubmit={() => {}} />
    );

    const searchInput = screen.getByRole('combobox');
    fireEvent.change(searchInput, { target: { value: 'test' } });

    // Find the product item
    const options = await screen.findAllByRole('option', undefined, { timeout: 5000 });
    const productOption = options.find(
      (elem) => elem.getAttribute('data-cnstrc-item-section') === 'Products'
    );

    expect(productOption).not.toHaveAttribute('data-cnstrc-sl-campaign-id');
    expect(productOption).not.toHaveAttribute('data-cnstrc-sl-campaign-owner');
  });

  it('Accepts custom styles when passed as a prop', () => {
    const { container } = render(
      <CioAutocomplete
        apiKey={DEMO_API_KEY}
        autocompleteClassName='cio-autocomplete custom-autocomplete-styles'
        onSubmit={() => {}}
      />
    );

    expect(container.querySelector('.custom-autocomplete-styles')).toBeInTheDocument();
  });

  it("Fully featured example doesn't throw an error", () => {
    enum Type {
      recommendations = 'recommendations',
    }

    const props = {
      cioJsClient: mockCioClientJS(),
      onSubmit,
      autocompleteClassName: '',
      placeholder: 'What can we help you find?',
      advancedParameters: {
        displaySearchSuggestionImages: true,
        displaySearchSuggestionResultCounts: true,
        numTermsWithGroupSuggestions: 6,
      },
      sections: [
        {
          indexSectionName: 'Search Suggestions',
          numResults: 8,
          displaySearchTermHighlights: true,
        },
        {
          indexSectionName: 'Products',
          numResults: 6,
          displaySearchTermHighlights: true,
        },
      ],
      zeroStateSections: [
        {
          podId: 'bestsellers',
          type: Type.recommendations,
          numResults: 6,
        },
      ],
    };

    expect(() => {
      render(<CioAutocomplete {...props} />);
    }).not.toThrow();

    expect(console.error).not.toHaveBeenCalled();
  });
  describe('Custom UI variant', () => {
    afterEach(() => {
      window.sessionStorage.removeItem('_constructorio_custom_autosuggest_ui');
    });

    it('Renders the default CioAutocomplete when no custom UI variant is set', async () => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={() => {}} />);

      const searchInput = screen.getByRole('combobox');

      fireEvent.change(searchInput, { target: { value: 'pants' } });

      const options = (await screen.findAllByRole('option', undefined, { timeout: 5000 })).filter(
        (elem) => elem.getAttribute('data-cnstrc-item-section') === 'Search Suggestions'
      );

      options.forEach((option) => {
        const suggestionCount = option.querySelector('.cio-suggestion-count');
        expect(suggestionCount).not.toBeInTheDocument();
      });
    });

    it('Takes custom UI variant from session storage and applies features based on the variant', async () => {
      window.sessionStorage.setItem(
        '_constructorio_custom_autosuggest_ui',
        'custom_autosuggest_ui_result_count'
      );

      const props = {
        apiKey: DEMO_API_KEY,
        onSubmit: () => {},
        sections: [
          {
            indexSectionName: 'Search Suggestions',
            numResults: 8,
          },
          {
            indexSectionName: 'Products',
            numResults: 6,
          },
        ],
      };

      render(<CioAutocomplete {...props} />);

      const searchInput = screen.getByRole('combobox');

      fireEvent.change(searchInput, { target: { value: 'pants' } });

      const options = (await screen.findAllByRole('option', undefined, { timeout: 5000 })).filter(
        (elem) => elem.getAttribute('data-cnstrc-item-section') === 'Search Suggestions'
      );

      options.forEach((option) => {
        const suggestionCount = option.querySelector('.cio-suggestion-count');
        expect(suggestionCount).toBeInTheDocument();
      });
    });

    it('Applies features sent in advancedParameters even if a custom UI variant is set that affects that feature', async () => {
      window.sessionStorage.setItem(
        '_constructorio_custom_autosuggest_ui',
        'custom_autosuggest_ui_result_count'
      );

      const props = {
        apiKey: DEMO_API_KEY,
        onSubmit: () => {},
        sections: [
          {
            indexSectionName: 'Search Suggestions',
            numResults: 8,
          },
          {
            indexSectionName: 'Products',
            numResults: 6,
          },
        ],
        advancedParameters: {
          displaySearchSuggestionResultCounts: false,
        },
      };

      render(<CioAutocomplete {...props} />);

      const searchInput = screen.getByRole('combobox');

      fireEvent.change(searchInput, { target: { value: 'pants' } });

      const options = (await screen.findAllByRole('option', undefined, { timeout: 5000 })).filter(
        (elem) => elem.getAttribute('data-cnstrc-item-section') === 'Search Suggestions'
      );

      options.forEach((option) => {
        const suggestionCount = option.querySelector('.cio-suggestion-count');
        expect(suggestionCount).not.toBeInTheDocument();
      });
    });
  });

  describe('Search button behavior', () => {
    it('Focuses the input when search button is clicked with empty input', () => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={() => {}} />);

      const searchInput = screen.getByRole('combobox') as HTMLInputElement;
      const searchButton = screen.getByTestId('cio-submit-btn');

      expect(searchInput).not.toHaveFocus();

      fireEvent.click(searchButton);

      expect(searchInput).toHaveFocus();
    });

    it('Submits the form when search button is clicked with non-empty input', () => {
      const mockOnSubmit = jest.fn();
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={mockOnSubmit} />);

      const searchInput = screen.getByRole('combobox');
      const searchButton = screen.getByTestId('cio-submit-btn');

      fireEvent.change(searchInput, { target: { value: 'test query' } });
      fireEvent.click(searchButton);

      expect(mockOnSubmit).toHaveBeenCalled();
    });
  });

  describe('Input id', () => {
    it('Points the label at the input', () => {
      const { container } = render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={() => {}} />);

      const searchInput = screen.getByRole('combobox');
      const label = container.querySelector('label');

      expect(label).toHaveAttribute('for', searchInput.id);
    });

    it('Keeps the same input id across re-renders', () => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={() => {}} />);

      const searchInput = screen.getByRole('combobox');
      const initialId = searchInput.id;

      fireEvent.focus(searchInput);
      fireEvent.change(searchInput, { target: { value: 'a' } });
      fireEvent.change(searchInput, { target: { value: 'ab' } });

      expect(screen.getByRole('combobox').id).toBe(initialId);
    });

    it('Refocuses the input when the clear button is clicked', async () => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={() => {}} />);

      const searchInput = screen.getByRole('combobox');
      fireEvent.change(searchInput, { target: { value: 'ab' } });
      // The input is focused by now, so blur it to prove the clear button brings focus back.
      searchInput.blur();
      expect(searchInput).not.toHaveFocus();

      fireEvent.click(screen.getByTestId('cio-clear-btn'));

      // The clear handler refocuses after a 100 ms setTimeout (SearchInput.tsx:25), so wait for it.
      await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
    });
  });

  describe('shopifyDefaults', () => {
    const originalLocation = window.location;

    beforeEach(() => {
      // Mock window.location for Shopify tests
      delete (window as any).location;
      (window as any).location = {
        href: 'https://store.myshopify.com/pages/home',
        origin: 'https://store.myshopify.com',
        search: '?extraQueryParam=value',
      };
    });

    afterEach(() => {
      (window as any).location = originalLocation;
    });

    it('Custom onSubmit overrides shopifyDefaults onSubmit when provided', async () => {
      const customOnSubmit = jest.fn();

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          useShopifyDefaults={true}
          shopifySettings={{ searchUrl: '/search' }}
          onSubmit={customOnSubmit}
        />
      );

      const searchInput = screen.getByRole('combobox');
      const searchForm = screen.getByTestId('cio-form');

      fireEvent.change(searchInput, { target: { value: 'test query' } });
      fireEvent.submit(searchForm);

      // Custom onSubmit should be called even when useShopifyDefaults is true
      expect(customOnSubmit).toHaveBeenCalledWith({ query: 'test query' });

      // Window.location should NOT be updated since custom onSubmit overrides Shopify defaults
      expect(window.location.href).not.toContain('q=test+query');
    });

    it('Uses shopifyDefaults.onSubmit when useShopifyDefaults is true and no custom onSubmit provided', async () => {
      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          useShopifyDefaults={true}
          shopifySettings={{ searchUrl: '/search' }}
        />
      );

      const searchInput = screen.getByRole('combobox');
      const searchForm = screen.getByTestId('cio-form');

      fireEvent.change(searchInput, { target: { value: 'test query' } });
      fireEvent.submit(searchForm);

      // Window.location should be updated with Shopify defaults
      expect(window.location.href).toContain('q=test+query');
      expect(window.location.href).toContain('/search');
    });

    it('Uses custom onSubmit when useShopifyDefaults is false', async () => {
      const customOnSubmit = jest.fn();

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          useShopifyDefaults={false}
          onSubmit={customOnSubmit}
        />
      );

      const searchInput = screen.getByRole('combobox');
      const searchForm = screen.getByTestId('cio-form');

      fireEvent.change(searchInput, { target: { value: 'test query' } });
      fireEvent.submit(searchForm);

      expect(customOnSubmit).toHaveBeenCalledWith({ query: 'test query' });
    });
  });

  describe('Data attributes', () => {
    it('Adds required form, input, and submit button attributes', () => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={onSubmit} />);

      const form = screen.getByTestId('cio-form');
      expect(form).toHaveAttribute(cnstrcDataAttrs.autocomplete.inputForm);

      const searchInput = screen.getByRole('combobox');
      expect(searchInput).toHaveAttribute(cnstrcDataAttrs.autocomplete.input);

      const submitButton = screen.getByTestId('cio-submit-btn');
      expect(submitButton).toHaveAttribute(cnstrcDataAttrs.autocomplete.searchSubmitButton);
    });

    it('Adds autocomplete container and item attributes', async () => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={onSubmit} />);

      const searchInput = screen.getByRole('combobox');
      fireEvent.change(searchInput, { target: { value: 'shirt' } });

      // Test autocomplete container
      const resultsContainer = await screen.findByTestId('cio-results', undefined, {
        timeout: 5000,
      });
      expect(resultsContainer).toHaveAttribute(cnstrcDataAttrs.autocomplete.autocompleteContainer);

      // Get all options
      const allOptions = await screen.findAllByRole('option', undefined, { timeout: 5000 });

      // Test Search Suggestion items
      const searchSuggestions = allOptions.filter(
        (elem) => elem.getAttribute(cnstrcDataAttrs.common.itemSection) === 'Search Suggestions'
      );

      expect(searchSuggestions.length).toBeGreaterThan(0);
      searchSuggestions.forEach((option) => {
        expect(option).toHaveAttribute(cnstrcDataAttrs.common.itemSection, 'Search Suggestions');
        expect(option).toHaveAttribute(cnstrcDataAttrs.common.itemName);
        expect(option).toHaveAttribute(cnstrcDataAttrs.common.itemId);
      });

      // Test Product items
      const productItems = allOptions.filter(
        (elem) => elem.getAttribute(cnstrcDataAttrs.common.itemSection) === 'Products'
      );

      expect(productItems.length).toBeGreaterThan(0);
      productItems.forEach((option) => {
        expect(option).toHaveAttribute(cnstrcDataAttrs.common.itemSection, 'Products');
        expect(option).toHaveAttribute(cnstrcDataAttrs.common.itemName);
        expect(option).toHaveAttribute(cnstrcDataAttrs.common.itemId);
      });
    });

    it('Does NOT add variation-id when not present', async () => {
      render(<CioAutocomplete apiKey={DEMO_API_KEY} onSubmit={onSubmit} />);

      const searchInput = screen.getByRole('combobox');
      fireEvent.change(searchInput, { target: { value: 'shirt' } });

      const allOptions = await screen.findAllByRole('option', undefined, { timeout: 5000 });

      // Test that variation_id is NOT added when not present
      const optionsWithoutVariation = allOptions.filter(
        (elem) => !elem.hasAttribute(cnstrcDataAttrs.common.variationId)
      );
      expect(optionsWithoutVariation.length).toBeGreaterThan(0);
    });

    it('Adds data-cnstrc-item-group for in-group suggestions when available', async () => {
      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          onSubmit={onSubmit}
          advancedParameters={{
            numTermsWithGroupSuggestions: 2,
            numGroupsSuggestedPerTerm: 2,
          }}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.change(searchInput, { target: { value: 'shirt' } });

      const options = await screen.findAllByRole('option', undefined, { timeout: 5000 });

      const inGroupSuggestions = options.filter(
        (elem) =>
          elem.getAttribute(cnstrcDataAttrs.common.itemSection) === 'Search Suggestions' &&
          elem.hasAttribute(cnstrcDataAttrs.common.itemGroup)
      );

      // Get all search suggestions
      const allSearchSuggestions = options.filter(
        (elem) => elem.getAttribute(cnstrcDataAttrs.common.itemSection) === 'Search Suggestions'
      );

      expect(allSearchSuggestions.length).toBeGreaterThan(0);

      // Verify in-group suggestions have the data-cnstrc-item-group attribute
      if (inGroupSuggestions.length > 0) {
        inGroupSuggestions.forEach((option) => {
          expect(option).toHaveAttribute(cnstrcDataAttrs.common.itemGroup);
          // Verify the group ID is a non-empty string
          expect(option.getAttribute(cnstrcDataAttrs.common.itemGroup)).toBeTruthy();
        });
      }

      // Verify that items without group ID do NOT have the group attribute
      const regularSuggestions = options.filter(
        (elem) =>
          elem.getAttribute(cnstrcDataAttrs.common.itemSection) === 'Search Suggestions' &&
          !elem.hasAttribute(cnstrcDataAttrs.common.itemGroup)
      );

      // If there are regular suggestions, they should not have the group attribute
      if (regularSuggestions.length > 0) {
        regularSuggestions.forEach((option) => {
          expect(option).not.toHaveAttribute(cnstrcDataAttrs.common.itemGroup);
        });
      }
    });

    it('Adds recommendation data attributes to zero-state sections', async () => {
      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          onSubmit={onSubmit}
          openOnFocus
          zeroStateSections={[
            {
              type: 'recommendations',
              podId: 'bestsellers',
              indexSectionName: 'Products',
              numResults: 5,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      // Wait for recommendation section to appear
      const recommendationSection = await screen.findByTestId(
        'cio-results',
        {},
        { timeout: 5000 }
      );

      // Wait for recommendation container to load within the section
      const recommendationContainer = await waitFor(
        () => {
          const container = recommendationSection.querySelector(
            `[${cnstrcDataAttrs.recommendations.recommendationsContainer}]`
          );
          expect(container).not.toBeNull();
          return container!;
        },
        { timeout: 5000 }
      );

      // Verify container has required recommendation attributes
      expect(recommendationContainer).toHaveAttribute(cnstrcDataAttrs.recommendations.recommendationsContainer);
      expect(recommendationContainer).toHaveAttribute(
        cnstrcDataAttrs.recommendations.recommendationsPodId,
        'bestsellers'
      );

      // Verify result-id and num-results are present
      expect(recommendationContainer).toHaveAttribute(cnstrcDataAttrs.common.resultId);
      expect(recommendationContainer).toHaveAttribute(cnstrcDataAttrs.common.numResults);

      // Check recommendation items
      const recommendationItems = recommendationContainer?.querySelectorAll(
        `[${cnstrcDataAttrs.recommendations.item}="recommendation"]`
      );

      if (recommendationItems && recommendationItems.length > 0) {
        // Verify at least one item has all required attributes with correct values
        const firstItem = recommendationItems[0];
        expect(firstItem).toHaveAttribute(cnstrcDataAttrs.recommendations.item, 'recommendation');
        expect(firstItem).toHaveAttribute(cnstrcDataAttrs.common.itemSection, 'Products');
        expect(firstItem).toHaveAttribute(cnstrcDataAttrs.common.itemName);
        expect(firstItem.getAttribute(cnstrcDataAttrs.common.itemName)).toBeTruthy();
        expect(firstItem).toHaveAttribute(cnstrcDataAttrs.common.itemId);
        expect(firstItem.getAttribute(cnstrcDataAttrs.common.itemId)).toBeTruthy();
        expect(firstItem).toHaveAttribute(cnstrcDataAttrs.recommendations.strategyId, 'bestsellers');
      }
    });

    it('Fetches a zero-state recommendations pod once after its response lands', async () => {
      const cioJsClient = mockCioClientJS();

      render(
        <CioAutocomplete
          cioJsClient={cioJsClient}
          onSubmit={onSubmit}
          openOnFocus
          zeroStateSections={[{ type: 'recommendations', podId: 'bestsellers', numResults: 6 }]}
        />
      );

      fireEvent.focus(screen.getByRole('combobox'));

      const resultsContainer = await screen.findByTestId('cio-results', {}, { timeout: 5000 });
      await waitFor(
        () => {
          expect(
            resultsContainer.querySelector(
              `[${cnstrcDataAttrs.recommendations.recommendationsContainer}]`
            )
          ).not.toBeNull();
        },
        { timeout: 5000 }
      );

      // Let the podsData update re-render; a refetch loop would call the API again here
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 200);
        });
      });

      expect(cioJsClient.recommendations.getRecommendations).toHaveBeenCalledTimes(1);
    });

    it('Renders two recommendation sections that share a podId but target different indexSectionName', async () => {
      const cioJsClient = mockCioClientJS();
      cioJsClient.recommendations.getRecommendations = jest.fn((podId: string, params: any) =>
        Promise.resolve({
          request: { section: params.section, num_results: 1, pod_id: podId },
          response: {
            results: [
              {
                data: {
                  id: `${params.section}-id`,
                  url: 'no-url',
                  description: 'description',
                  price: 1,
                  image_url: 'example.jpg',
                },
                value: `${params.section}-value`,
                strategy: { id: 'bestsellers' },
              },
            ],
            total_num_results: 1,
            pod: { id: 'bestsellers', display_name: 'Best Sellers' },
          },
          result_id: `result-${params.section}`,
        })
      );

      render(
        <CioAutocomplete
          cioJsClient={cioJsClient}
          onSubmit={onSubmit}
          openOnFocus
          zeroStateSections={[
            { type: 'recommendations', podId: 'bestsellers', indexSectionName: 'Products' },
            {
              type: 'recommendations',
              podId: 'bestsellers',
              indexSectionName: 'Search Suggestions',
            },
          ]}
        />
      );

      fireEvent.focus(screen.getByRole('combobox'));

      const resultsContainer = await screen.findByTestId('cio-results', {}, { timeout: 5000 });

      const recommendationContainers = await waitFor(
        () => {
          const containers = resultsContainer.querySelectorAll(
            `[${cnstrcDataAttrs.recommendations.recommendationsContainer}]`
          );
          expect(containers.length).toBe(2);
          return containers;
        },
        { timeout: 5000 }
      );

      const sections = Array.from(recommendationContainers).map((container) => {
        const itemSections = Array.from(
          container.querySelectorAll(`[${cnstrcDataAttrs.common.itemSection}]`)
        ).map((el) => el.getAttribute(cnstrcDataAttrs.common.itemSection));
        return { container, itemSections };
      });

      const productSection = sections.find((s) => s.itemSections.includes('Products'));
      const suggestionsSection = sections.find((s) =>
        s.itemSections.includes('Search Suggestions')
      );

      expect(productSection).toBeDefined();
      expect(suggestionsSection).toBeDefined();
      expect(productSection).not.toBe(suggestionsSection);

      expect(productSection!.container.textContent).toContain('Products-value');
      expect(suggestionsSection!.container.textContent).toContain('Search Suggestions-value');
      expect(productSection!.container.textContent).not.toContain('Search Suggestions-value');
      expect(suggestionsSection!.container.textContent).not.toContain('Products-value');
    });

    it('Renders two recommendation sections that share a podId and indexSectionName but use different filters', async () => {
      const cioJsClient = mockCioClientJS();
      cioJsClient.recommendations.getRecommendations = jest.fn((podId: string, params: any) => {
        const group = params.filters.group_id;
        return Promise.resolve({
          request: { section: params.section, num_results: 1, pod_id: podId },
          response: {
            results: [
              {
                data: {
                  id: `group-${group}-id`,
                  url: 'no-url',
                  description: 'description',
                  price: 1,
                  image_url: 'example.jpg',
                },
                value: `group-${group}-value`,
                strategy: { id: 'bestsellers' },
              },
            ],
            total_num_results: 1,
            pod: { id: 'bestsellers', display_name: 'Best Sellers' },
          },
          result_id: `result-group-${group}`,
        });
      });

      render(
        <CioAutocomplete
          cioJsClient={cioJsClient}
          onSubmit={onSubmit}
          openOnFocus
          zeroStateSections={[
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
          ]}
        />
      );

      fireEvent.focus(screen.getByRole('combobox'));

      const resultsContainer = await screen.findByTestId('cio-results', {}, { timeout: 5000 });

      const [firstContainer, secondContainer] = await waitFor(
        () => {
          const containers = resultsContainer.querySelectorAll(
            `[${cnstrcDataAttrs.recommendations.recommendationsContainer}]`
          );
          expect(containers.length).toBe(2);
          return Array.from(containers);
        },
        { timeout: 5000 }
      );

      expect(firstContainer.textContent).toContain('group-1657-value');
      expect(firstContainer.textContent).not.toContain('group-585-value');
      expect(secondContainer.textContent).toContain('group-585-value');
      expect(secondContainer.textContent).not.toContain('group-1657-value');

      expect(firstContainer).toHaveAttribute(cnstrcDataAttrs.common.resultId, 'result-group-1657');
      expect(secondContainer).toHaveAttribute(cnstrcDataAttrs.common.resultId, 'result-group-585');
    });
  });

  describe('Recent searches', () => {
    const recentSearchesStorageKey = '_constructorio_recent_searches';

    beforeEach(() => {
      localStorage.clear();
    });

    afterEach(() => {
      localStorage.clear();
    });

    it('Renders recent searches section in zero state when configured', async () => {
      const recentSearches = [
        { term: 'shoes', ts: 1000 },
        { term: 'pants', ts: 2000 },
        { term: 'shirt', ts: 3000 },
      ];
      localStorage.setItem(recentSearchesStorageKey, JSON.stringify(recentSearches));

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          onSubmit={() => {}}
          openOnFocus
          zeroStateSections={[
            {
              type: 'recentSearches',
              displayName: 'Recent Searches',
              numResults: 5,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      // Wait for recent searches to appear
      const options = await screen.findAllByRole('option', undefined, { timeout: 5000 });

      // Should show recent searches in reverse order (most recent first)
      expect(options).toHaveLength(3);
      expect(options[0]).toHaveTextContent('shirt');
      expect(options[1]).toHaveTextContent('pants');
      expect(options[2]).toHaveTextContent('shoes');
    });

    it('Respects numResults limit for recent searches', async () => {
      const recentSearches = [
        { term: 'item1', ts: 1000 },
        { term: 'item2', ts: 2000 },
        { term: 'item3', ts: 3000 },
        { term: 'item4', ts: 4000 },
        { term: 'item5', ts: 5000 },
      ];
      localStorage.setItem(recentSearchesStorageKey, JSON.stringify(recentSearches));

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          onSubmit={() => {}}
          openOnFocus
          zeroStateSections={[
            {
              type: 'recentSearches',
              displayName: 'Recent Searches',
              numResults: 3,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      const options = await screen.findAllByRole('option', undefined, { timeout: 5000 });

      // Should only show 3 most recent searches
      expect(options).toHaveLength(3);
      expect(options[0]).toHaveTextContent('item5');
      expect(options[1]).toHaveTextContent('item4');
      expect(options[2]).toHaveTextContent('item3');
    });

    it('Does not render recent searches section when localStorage is empty', async () => {
      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          onSubmit={() => {}}
          openOnFocus
          zeroStateSections={[
            {
              type: 'recentSearches',
              displayName: 'Recent Searches',
              numResults: 5,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      // Wait a bit for any potential rendering
      await waitFor(
        () => {
          const options = screen.queryAllByRole('option');
          expect(options).toHaveLength(0);
        },
        { timeout: 1000 }
      );
    });

    it('Adds correct data attributes to recent search items for tracking', async () => {
      const recentSearches = [{ term: 'test search', ts: 1234567890 }];
      localStorage.setItem(recentSearchesStorageKey, JSON.stringify(recentSearches));

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          onSubmit={() => {}}
          openOnFocus
          zeroStateSections={[
            {
              type: 'recentSearches',
              displayName: 'Recent Searches',
              numResults: 5,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      const options = await screen.findAllByRole('option', undefined, { timeout: 5000 });
      const recentSearchItem = options[0];

      // Recent searches should be tracked as Search Suggestions
      expect(recentSearchItem).toHaveAttribute(cnstrcDataAttrs.common.itemSection, 'Search Suggestions');
      expect(recentSearchItem).toHaveAttribute(cnstrcDataAttrs.common.itemName, 'test search');
    });

    it('Calls onSubmit with recent search item when selected', async () => {
      const recentSearches = [{ term: 'previous search', ts: 1000 }];
      localStorage.setItem(recentSearchesStorageKey, JSON.stringify(recentSearches));

      const mockOnSubmit = jest.fn();

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          onSubmit={mockOnSubmit}
          openOnFocus
          zeroStateSections={[
            {
              type: 'recentSearches',
              displayName: 'Recent Searches',
              numResults: 5,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      const options = await screen.findAllByRole('option', undefined, { timeout: 5000 });
      fireEvent.click(options[0]);

      expect(mockOnSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          item: expect.objectContaining({
            value: 'previous search',
            section: 'recent-searches',
          }),
        })
      );
    });

    it('Renders recent searches with custom displayName', async () => {
      const recentSearches = [{ term: 'test', ts: 1000 }];
      localStorage.setItem(recentSearchesStorageKey, JSON.stringify(recentSearches));

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          onSubmit={() => {}}
          openOnFocus
          zeroStateSections={[
            {
              type: 'recentSearches',
              displayName: 'Your Search History',
              numResults: 5,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      await screen.findAllByRole('option', undefined, { timeout: 5000 });

      // Check that the section title is rendered
      expect(screen.getByText('Your Search History')).toBeInTheDocument();
    });

    it('Renders recent search items with links when getSearchResultsUrl is provided', async () => {
      const recentSearches = [{ term: 'shoes', ts: 1000 }];
      localStorage.setItem(recentSearchesStorageKey, JSON.stringify(recentSearches));

      const getSearchResultsUrl = (item) => `/search?q=${encodeURIComponent(item.value)}`;

      render(
        <CioAutocomplete
          apiKey={DEMO_API_KEY}
          cioJsClient={mockCioClientJS()}
          onSubmit={() => {}}
          openOnFocus
          getSearchResultsUrl={getSearchResultsUrl}
          zeroStateSections={[
            {
              type: 'recentSearches',
              displayName: 'Recent Searches',
              numResults: 5,
            },
          ]}
        />
      );

      const searchInput = screen.getByRole('combobox');
      fireEvent.focus(searchInput);

      await screen.findAllByRole('option', undefined, { timeout: 5000 });

      // Check that the recent search item has an anchor tag with the correct href
      const link = screen.getByRole('link', { name: 'shoes' });
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute('href', '/search?q=shoes');
    });
  });
});
