import { WP } from './constants';
import { logData } from './log';
import { rt } from './metrics';
import { isPerformanceSupported } from './isSupported';
import {
  IPerformanceEntry,
  IPerfumeResourceCacheUsageStat,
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

const getResourceType = (
  name: string,
): IPerfumeResourceTimingType | undefined => {
  const path = name.split(/[?#]/, 1)[0];
  const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1].toLowerCase();
  switch (extension) {
    case 'css':
    case 'js':
      return extension;
    case 'svg':
    case 'png':
    case 'jpeg':
    case 'webp':
    case 'jpg':
      return 'img';
    case 'woff':
    case 'woff2':
    case 'eot':
    case 'ttf':
      return 'font';
  }
};

/**
 * Creates the stats of every resource type with the given factory
 */
const createStats = <T>(
  create: () => T,
): { [type in IPerfumeResourceTimingType]: T } => ({
  html: create(),
  css: create(),
  js: create(),
  img: create(),
  font: create(),
});

const hasValidSizes = (sizes: {
  transferSize: number;
  encodedBodySize: number;
}) =>
  typeof sizes.transferSize === 'number' &&
  typeof sizes.encodedBodySize === 'number';

/**
 * Passes the document, as the "html" resource, and the resources of the
 * tracked types to the callback, with their type and sizes. The entries
 * with invalid timing data are skipped.
 */
const forEachResource = (
  visit: (
    type: IPerfumeResourceTimingType,
    transferSize: number,
    encodedBodySize: number,
  ) => void,
): void => {
  const navigationEntry = WP.getEntriesByType('navigation')[0];

  if (navigationEntry && hasValidSizes(navigationEntry)) {
    visit(
      'html',
      navigationEntry.transferSize,
      navigationEntry.encodedBodySize,
    );
  }

  WP.getEntriesByType('resource').forEach((resource) => {
    const invalidResourceData =
      typeof resource.name !== 'string' || !hasValidSizes(resource);

    if (invalidResourceData) {
      return;
    }

    const type = getResourceType(resource.name);

    if (type) {
      visit(type, resource.transferSize, resource.encodedBodySize);
    }
  });
};

// Both summaries must describe the same snapshot of the resource buffer.
export const getResourceStats = () => {
  if (!isPerformanceSupported()) {
    return null;
  }

  const resourceTiming = createStats((): IPerfumeResourceTimingStat => ({
    count: 0,
    transferSize: 0,
    encodedBodySize: 0,
  }));
  const resourceCacheUsage = createStats<IPerfumeResourceCacheUsageStat>(
    () => ({
      count: 0,
      cachedCount: 0,
      size: 0,
      cachedSize: 0,
    }),
  );

  forEachResource((type, transferSize, encodedBodySize) => {
    const timing = resourceTiming[type];
    timing.count += 1;
    timing.transferSize += transferSize;
    timing.encodedBodySize += encodedBodySize;

    // Cross-origin entries without Timing-Allow-Origin hide both sizes.
    if (transferSize === 0 && encodedBodySize === 0) {
      return;
    }

    const usage = resourceCacheUsage[type];
    usage.count += 1;
    usage.size += encodedBodySize;
    if (transferSize === 0) {
      usage.cachedCount += 1;
      usage.cachedSize += encodedBodySize;
    }
  });

  return { resourceTiming, resourceCacheUsage };
};

export const reportResourceTiming = (): void => {
  whenReady(() => {
    const stats = getResourceStats();
    if (stats) {
      logData('resourceTiming', stats.resourceTiming);
      logData('resourceCacheUsage', stats.resourceCacheUsage);
    }
  });
};
