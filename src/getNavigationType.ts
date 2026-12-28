import { WP } from './constants';
import { INavigationType } from './types';

/**
 * The type of the hard navigation that loaded the page, derived the same way
 * web-vitals derives it for its own metrics (initMetric in web-vitals)
 */
export const getNavigationType = (): INavigationType => {
  if (!WP || !WP.getEntriesByType) {
    return 'navigate';
  }

  const n = WP.getEntriesByType('navigation')?.[0];

  if (!n) {
    return 'navigate';
  }

  const isPrerendered = document.prerendering || (n.activationStart ?? 0) > 0;

  if (isPrerendered) {
    return 'prerender';
  }

  if (document.wasDiscarded) {
    return 'restore';
  }

  // the entry can come without `type` (a stubbed performance API, no
  // Navigation Timing level 2) - a plain navigation then, like in web-vitals
  if (typeof n.type !== 'string') {
    return 'navigate';
  }

  // "back_forward" becomes "back-forward", like web-vitals renames it
  return n.type.replace(/_/g, '-') as INavigationType;
};
