import { config } from './config';
import { getNavigatorInfo } from './getNavigatorInfo';
import { getNavigationType } from './getNavigationType';
import { visibility } from './onVisibilityChange';
import { IVitalsScore, INavigationType } from './types';
import { pushTask } from './utils';

/**
 * Metrics that are reported regardless of the page visibility, synchronously:
 * a task deferred via requestIdleCallback may never run on a hidden page.
 *
 * web-vitals finalizes CLS, INP and LCP when the page becomes hidden or
 * closed, so they may be the last value this page ever reports. What is
 * measured on the page load is known for sure and must not be lost when the
 * user leaves the tab early.
 */
const IMMEDIATE_METRICS = [
  'CLS',
  'INP',
  'LCP',
  'navigationTiming',
  'networkInformation',
  'documentTiming',
  'resourceTiming',
  'resourceCacheUsage',
];

/**
 * Sends the User timing measure to analyticsTracker
 */
export const reportPerf = (
  measureName: string,
  data: any,
  rating: IVitalsScore,
  attribution: object,
  navigationType?: INavigationType,
  navigationId?: number,
  navigationURL?: string,
): void => {
  const reportTask = () => {
    if (!config.analyticsTracker) {
      return;
    }
    // Doesn't send timing when page is hidden, except for the metrics
    // reported regardless of the page visibility
    if (visibility.isHidden && !IMMEDIATE_METRICS.includes(measureName)) {
      return;
    }
    // Send metric to custom Analytics service
    config.analyticsTracker({
      attribution,
      metricName: measureName,
      data,
      navigatorInformation: getNavigatorInfo(),
      rating,
      // metrics without the type of their own navigation, like the ones
      // measured on the page load, belong to the hard navigation the page
      // was loaded with
      navigationType: navigationType ?? getNavigationType(),
      navigationId,
      navigationURL,
    });
  };

  // Metrics that can't wait for the browser to be idle are sent right away,
  // the rest is deferred to not compete with the page for the main thread
  if (IMMEDIATE_METRICS.includes(measureName)) {
    reportTask();
  } else {
    pushTask(reportTask);
  }
};
