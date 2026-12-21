import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface UseFocusTrapOptions {
  onEscape?: () => void;
}

export function useFocusTrap(
  ref: React.RefObject<HTMLElement | null>,
  isOpen: boolean,
  options: UseFocusTrapOptions = {},
): void {
  const previousFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!isOpen || !ref.current) return;

    previousFocusRef.current = document.activeElement;

    const container = ref.current;
    const focusableElements = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    const firstFocusable = focusableElements[0];

    if (firstFocusable) {
      firstFocusable.focus();
    } else if (container.tabIndex === -1) {
      container.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const activeDialog = document.activeElement?.closest('[aria-modal="true"]');
      if (event.defaultPrevented || (activeDialog && !activeDialog.contains(container))) return;
      if (event.key === 'Escape') {
        if (options.onEscape) {
          event.preventDefault();
          options.onEscape();
        }
        return;
      }

      if (event.key !== 'Tab') return;

      const elements = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (elements.length === 0) return;

      const first = elements[0];
      const last = elements[elements.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, ref, options.onEscape]);

  useEffect(() => {
    if (isOpen) return;

    const previous = previousFocusRef.current;
    if (previous && 'focus' in previous) {
      (previous as HTMLElement).focus();
    }
    previousFocusRef.current = null;
  }, [isOpen]);
}
