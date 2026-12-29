import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

/**
 * Calls onIntersect when the element comes into view.
 *
 * An observer only reports changes, so an element that stays in view is not
 * reported again. Change observeKey to check the element's position anew.
 */
export const useIntersectionObserver = <T extends HTMLElement>(
  onIntersect: () => void,
  { rootMargin, observeKey }: { rootMargin?: string; observeKey?: unknown },
): RefObject<T | null> => {
  const ref = useRef<T>(null);
  const handleIntersect = useEffectEvent(onIntersect);

  useEffect(() => {
    if (!ref.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Several changes can be queued up, the last one is the current state
        if (entries.at(-1)?.isIntersecting) handleIntersect();
      },
      { rootMargin },
    );
    observer.observe(ref.current);

    return () => observer.disconnect();
  }, [rootMargin, observeKey]);

  return ref;
};
