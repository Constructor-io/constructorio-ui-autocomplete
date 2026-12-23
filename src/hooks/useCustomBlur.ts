import { useCallback, useEffect } from 'react';

const useCustomBlur = (isOpen: boolean, closeMenu: () => void, autocompleteClassName: string) => {
  const handleDocumentClick = useCallback(
    (event: MouseEvent) => {
      const classNames = autocompleteClassName.split(' ').join('.');
      const target = event.composedPath()[0] as Element | undefined;
      if (isOpen && !target?.closest(`.${classNames}`)) {
        closeMenu();
      }
    },
    [closeMenu, isOpen, autocompleteClassName]
  );

  useEffect(() => {
    document.addEventListener('mousedown', handleDocumentClick);
    return () => {
      document.removeEventListener('mousedown', handleDocumentClick);
    };
  }, [handleDocumentClick]);
};

export default useCustomBlur;
