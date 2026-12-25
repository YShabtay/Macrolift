import { useCallback, useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface OpenDialog {
  node: HTMLElement;
  close: () => void;
}

/** Open popups, the newest last: the keyboard always belongs to that one. */
const stack: OpenDialog[] = [];

function onKeyDown(event: KeyboardEvent) {
  const top = stack[stack.length - 1];
  // A control inside the popup that used the key itself (an open drop-down) marks it, and the popup stays.
  if (!top || event.defaultPrevented) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    top.close();
    return;
  }
  if (event.key !== 'Tab') return;
  const items = [...top.node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
  if (items.length === 0) {
    event.preventDefault();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  const isOutside = !top.node.contains(active) || active === top.node;
  if (event.shiftKey ? active === first || isOutside : active === last || isOutside) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

/** Marks the node as a dialog, moves focus into it, and returns what undoes both (focus goes back to where it was). */
function openDialog(node: HTMLElement, close: () => void): () => void {
  const opener = document.activeElement as HTMLElement | null;
  if (node.getAttribute('role') !== 'dialog' && !node.querySelector('[role="dialog"]')) {
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-modal', 'true');
    const title = node.querySelector('h1, h2, h3, h4')?.textContent?.trim();
    if (title && !node.hasAttribute('aria-label') && !node.hasAttribute('aria-labelledby')) node.setAttribute('aria-label', title);
  }
  if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
  node.style.outline = 'none';

  if (stack.length === 0) window.addEventListener('keydown', onKeyDown);
  const entry = { node, close };
  stack.push(entry);
  if (!node.contains(document.activeElement)) node.focus({ preventScroll: true });

  return () => {
    const index = stack.indexOf(entry);
    if (index !== -1) stack.splice(index, 1);
    if (stack.length === 0) window.removeEventListener('keydown', onKeyDown);
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };
}

/**
 * The same keyboard behaviour for every popup: it is announced as a dialog, Tab stays inside it, Escape closes it (leave `onClose` out for a popup
 * that must be answered), and focus returns to the button that opened it. Put the returned ref on the popup's outermost element.
 */
export function useDialog(onClose?: () => void): (node: HTMLElement | null) => void {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  const release = useRef<(() => void) | null>(null);
  return useCallback((node: HTMLElement | null) => {
    release.current?.();
    release.current = node ? openDialog(node, () => close.current?.()) : null;
  }, []);
}
