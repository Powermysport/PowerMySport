"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The focus behaviour `aria-modal` promises and a bare overlay does not give:
 * focus moves into the dialog when it opens, Tab and Shift+Tab stay inside it,
 * the page behind stops scrolling, and focus goes back to whatever opened it
 * when it closes. Shared by the community dialogs so they behave the same.
 *
 * Several dialogs can be open at once (a confirmation over a details dialog).
 * Each trap only acts while focus is inside its own container, or outside every
 * dialog, so the newest one wins instead of the two fighting over focus.
 */
export function useDialogFocus(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  { lockScroll = true }: { lockScroll?: boolean } = {}
) {
  useEffect(() => {
    if (!isOpen) return;
    const container = containerRef.current;
    if (!container) return;

    const opener = document.activeElement as HTMLElement | null;

    const focusables = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );

    if (!container.contains(document.activeElement)) {
      (focusables()[0] ?? container).focus({ preventScroll: true });
    }

    const previousOverflow = document.body.style.overflow;
    if (lockScroll) document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const active = document.activeElement as HTMLElement | null;
      const insideAnotherDialog =
        active &&
        !container.contains(active) &&
        active.closest('[role="dialog"], [role="alertdialog"]');
      if (insideAnotherDialog) return;

      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!container.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (lockScroll) document.body.style.overflow = previousOverflow;
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [isOpen, containerRef, lockScroll]);
}
