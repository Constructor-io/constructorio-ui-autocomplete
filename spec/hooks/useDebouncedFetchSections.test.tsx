import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AutocompleteResponse } from '@constructor-io/constructorio-client-javascript/lib/types';
import { CioAutocomplete } from '../../src';
import { mockCioClientJS } from '../test-utils';

const responseFor = (term: string) =>
  ({
    request: { term },
    result_id: `rid-${term}`,
    total_num_results_per_section: { Products: 1, 'Search Suggestions': 0 },
    sections: {
      Products: [
        {
          value: `product for ${term}`,
          data: { id: `id-${term}`, url: '#' },
          matched_terms: [],
        },
      ],
      'Search Suggestions': [],
    },
  }) as unknown as AutocompleteResponse;

const setup = () => {
  const pending: Record<string, () => void> = {};
  const client = mockCioClientJS();
  const getAutocompleteResults = jest
    .spyOn(client.autocomplete, 'getAutocompleteResults')
    .mockImplementation(
      (term: unknown) =>
        new Promise((resolve) => {
          const query = String(term);
          pending[query] = () => resolve(responseFor(query));
        })
    );

  render(
    <CioAutocomplete
      cioJsClient={client}
      onSubmit={() => {}}
      advancedParameters={{ debounce: 10 }}
    />
  );

  const input = screen.getByRole('combobox');
  fireEvent.focus(input);

  const type = async (value: string) => {
    fireEvent.change(input, { target: { value } });
    await act(async () => {
      await new Promise((r) => {
        setTimeout(r, 60);
      });
    });
  };

  const answer = async (term: string) => {
    await act(async () => {
      pending[term]();
      await new Promise((r) => {
        setTimeout(r, 30);
      });
    });
  };

  return { getAutocompleteResults, type, answer };
};

describe('useDebouncedFetchSections', () => {
  it('keeps the results of the current query when an older response lands last', async () => {
    const { getAutocompleteResults, type, answer } = setup();
    await type('sh');
    await type('shoes');
    expect(getAutocompleteResults).toHaveBeenCalledTimes(2);

    await answer('shoes');
    expect(document.body.textContent).toContain('product for shoes');

    await answer('sh');
    expect(document.body.textContent).toContain('product for shoes');
    expect(document.body.textContent).not.toMatch(/product for sh(?!oes)/);
  });

  it('does not show results after the input was cleared', async () => {
    const { type, answer } = setup();
    await type('sh');
    await type('');
    await answer('sh');
    expect(document.body.textContent).not.toContain('product for sh');
  });

  it('shows the current query when responses arrive in order', async () => {
    const { type, answer } = setup();
    await type('sh');
    await type('shoes');
    await answer('sh');
    await answer('shoes');
    expect(document.body.textContent).toContain('product for shoes');
  });
});
