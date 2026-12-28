import { WP } from './constants';
import { logData } from './log';
import { isPerformanceSupported } from './isSupported';
import { IPerfumeDocumentTiming } from './types';
import { whenReady } from './utils';

// inspired by this article - https://csswizardry.com/2023/07/in-defence-of-domcontentloaded/
export const getDocumentTiming = (): IPerfumeDocumentTiming | null => {
  if (!isPerformanceSupported()) {
    return null;
  }

  const n = WP.getEntriesByType('navigation')[0];

  if (!n) {
    return null;
  }

  const { domInteractive, domContentLoadedEventEnd, loadEventStart } = n;

  return {
    domInteractive,
    domContentLoaded: domContentLoadedEventEnd,
    // it looks meaningless to measure the "DOMContentLoaded" event duration
    // (the delta between `domContentLoadedEventEnd` and
    // `domContentLoadedEventStart`), so the delta is skipped here
    domContentLoadedDuration: Math.max(
      domContentLoadedEventEnd - domInteractive,
      0,
    ),
    windowLoad: loadEventStart,
  };
};

/**
 * Reports the timings of the document to the analyticsTracker once the page
 * is loaded
 */
export const reportDocumentTiming = (): void => {
  whenReady(() => {
    const documentTiming = getDocumentTiming();

    if (!documentTiming) {
      return;
    }

    logData('documentTiming', documentTiming);
  });
};
