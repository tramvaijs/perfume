import { W } from './constants';

export const roundByFour = (num: number) => parseFloat(num.toFixed(4));

export const convertToKB = (bytes: number): number | null => {
  if (typeof bytes !== 'number') {
    return null;
  }
  return roundByFour(bytes / Math.pow(1024, 2));
};

/**
 * PushTask to requestIdleCallback
 */
export const pushTask = (cb: any): void => {
  if ('requestIdleCallback' in W) {
    (W as any).requestIdleCallback(cb, { timeout: 3000 });
  } else {
    cb();
  }
};

/**
 * Runs the callback once the page is loaded: right away when it already is,
 * otherwise after the window "load" event.
 *
 * With the Speculation Rules API the "load" event can fire before the page is
 * actually shown to the user, so a prerendered page is waited to be activated
 * first
 * https://github.com/GoogleChrome/web-vitals/blob/01e8b5d444810e2b81afd2b1b0194399185499a7/src/lib/whenActivated.ts#L17
 */
export const whenReady = (callback: () => void): void => {
  if (document.prerendering) {
    document.addEventListener('prerenderingchange', () => whenReady(callback), {
      once: true,
    });
  } else if (document.readyState !== 'complete') {
    W.addEventListener('load', callback, { once: true });
  } else {
    callback();
  }
};
