import { WP } from './constants';
import { logData } from './log';
import { rt } from './metrics';
import { isPerformanceSupported } from './isSupported';
import {
  IPerformanceEntry,
  IPerfumeResourceTiming,
  IPerfumeResourceTimingStat,
  IPerfumeResourceTimingType,
} from './types';
import { whenReady } from './utils';

export const initResourceTiming = (performanceEntries: IPerformanceEntry[]) => {
  performanceEntries.forEach((entry) => {
    if (entry.decodedBodySize && entry.initiatorType) {
      const bodySize = entry.decodedBodySize / 1000;
      rt.value[entry.initiatorType] += bodySize;
      rt.value.total += bodySize;
    }
  });
};

const testString = (pattern: RegExp) => (text: string) => pattern.test(text);
const isJs = testString(/\.js$/);
const isCSS = testString(/\.css$/);
const isImg = testString(/\.(?:svg|png|jpeg|webp|jpg)$/);
const isFont = testString(/\.(?:woff|eot|woff2|ttf)/);

const getResourceType = (
  name: string,
): IPerfumeResourceTimingType | undefined => {
  switch (true) {
    case isCSS(name):
      return 'css';
    case isJs(name):
      return 'js';
    case isImg(name):
      return 'img';
    case isFont(name):
      return 'font';
    default:
      return undefined;
  }
};

const createStat = (): IPerfumeResourceTimingStat => ({
  count: 0,
  transferSize: 0,
  encodedBodySize: 0,
});

/**
 * Resource Timing of the page: how many resources of each type were loaded
 * and how much they weigh. The document itself is counted as "html".
 */
export const getResourceTiming = (): IPerfumeResourceTiming | null => {
  if (!isPerformanceSupported()) {
    return null;
  }

  const resourceTiming: IPerfumeResourceTiming = {
    html: createStat(),
    css: createStat(),
    js: createStat(),
    img: createStat(),
    font: createStat(),
  };

  const navigationEntry = WP.getEntriesByType('navigation')[0];

  if (navigationEntry) {
    const { transferSize, encodedBodySize } = navigationEntry;

    resourceTiming.html.count += 1;
    resourceTiming.html.transferSize += transferSize;
    resourceTiming.html.encodedBodySize += encodedBodySize;
  }

  WP.getEntriesByType('resource').forEach((resource) => {
    const invalidResourceData =
      typeof resource.name !== 'string' ||
      typeof resource.transferSize !== 'number' ||
      typeof resource.encodedBodySize !== 'number';

    if (invalidResourceData) {
      return;
    }

    const type = getResourceType(resource.name);

    if (!type) {
      return;
    }

    resourceTiming[type].count += 1;
    resourceTiming[type].transferSize += resource.transferSize;
    resourceTiming[type].encodedBodySize += resource.encodedBodySize;
  });

  return resourceTiming;
};

/**
 * Reports the Resource Timing of the page to the analyticsTracker once the
 * page is loaded
 */
export const reportResourceTiming = (): void => {
  whenReady(() => {
    const resourceTiming = getResourceTiming();

    if (!resourceTiming) {
      return;
    }

    logData('resourceTiming', resourceTiming);
  });
};
