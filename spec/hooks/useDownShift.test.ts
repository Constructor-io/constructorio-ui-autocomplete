import { renderHook } from '@testing-library/react';
import { useCombobox } from 'downshift';
import useDownShift from '../../src/hooks/useDownShift';

// Only the props useDownShift passes in matter here, so useCombobox is a stub.
jest.mock('downshift', () => ({
  ...jest.requireActual('downshift'),
  useCombobox: jest.fn(() => ({})),
}));

const useComboboxMock = useCombobox as jest.MockedFunction<typeof useCombobox>;

describe('useDownShift', () => {
  beforeEach(() => {
    useComboboxMock.mockClear();
  });

  // Checks the id passed to useCombobox, so it holds on every downshift version:
  // downshift 7/8 freeze the DOM ids on first render and would hide a changing id.
  it('Passes the same id to useCombobox on every render', () => {
    const { rerender } = renderHook(() =>
      useDownShift({ setQuery: () => {}, items: [], cioClient: null })
    );
    rerender();
    rerender();

    const ids = useComboboxMock.mock.calls.map(([props]) => props.id);
    expect(ids.length).toBeGreaterThanOrEqual(3);
    expect(new Set(ids).size).toBe(1);
    expect(ids[0]).toMatch(/^cio-autocomplete-\d+$/);
  });

  // idCounter is module-level, so the values depend on test order: assert they differ.
  it('Gives each instance its own id', () => {
    const props = { setQuery: () => {}, items: [], cioClient: null };
    renderHook(() => useDownShift(props));
    const firstId = useComboboxMock.mock.calls[0][0].id;
    useComboboxMock.mockClear();

    renderHook(() => useDownShift(props));
    const secondId = useComboboxMock.mock.calls[0][0].id;

    expect(secondId).not.toBe(firstId);
  });
});
