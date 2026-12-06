/**
 * Press feedback for the pathway page's controls: a small scale-down while the button is held,
 * so it feels like it heard the tap. Transform only, 150ms, the same strong ease-out the rest
 * of the page uses. Reduced motion keeps the colour change and drops the movement.
 *
 * Full class names on purpose: Tailwind finds them by scanning for whole strings, so they
 * cannot be assembled from parts.
 */
const EASE_AND_TIMING =
  "transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:active:scale-100";

/** The numbered stops on the road: small circles, so the deepest press. */
export const PRESS_PIN = `${EASE_AND_TIMING} active:scale-[0.96]`;

/** Chips and compact buttons. */
export const PRESS_BUTTON = `${EASE_AND_TIMING} active:scale-[0.97]`;

/** Wide buttons and links, where a deeper scale would look like a jolt. */
export const PRESS_WIDE = `${EASE_AND_TIMING} active:scale-[0.98]`;
