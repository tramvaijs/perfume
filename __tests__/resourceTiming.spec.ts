/**
 * @jest-environment jsdom
 */
import { config } from '../src/config';
import { WP } from '../src/constants';
import { isPerformanceSupported } from '../src/isSupported';
import * as log from '../src/log';
import { getResourceStats, reportResourceTiming } from '../src/resourceTiming';
import {
  IPerfumeResourceCacheUsage,
  IPerfumeResourceTiming,
} from '../src/types';
import mock from './_mock';

jest.mock('../src/isSupported', () => ({
  isPerformanceSupported: jest.fn(),
}));

// Both metrics describe the same resources of one page load: the Resource
// Timing of every type, and the share of it the browser cache covered
describe('resourceTiming', () => {
  let logSpy: jest.SpyInstance;

  const emptyTimingStat = { count: 0, transferSize: 0, encodedBodySize: 0 };
  const emptyCacheUsageStat = { cachedCount: 0, cachedSize: 0 };
  const emptyResourceTiming: IPerfumeResourceTiming = {
    html: emptyTimingStat,
    css: emptyTimingStat,
    js: emptyTimingStat,
    img: emptyTimingStat,
    font: emptyTimingStat,
  };
  const emptyCacheUsage: IPerfumeResourceCacheUsage = {
    html: emptyCacheUsageStat,
    css: emptyCacheUsageStat,
    js: emptyCacheUsageStat,
    img: emptyCacheUsageStat,
    font: emptyCacheUsageStat,
  };
  // the stats of a page where only the given types are loaded
  const stats = (
    resourceTiming: Partial<IPerfumeResourceTiming> = {},
    resourceCacheUsage: Partial<IPerfumeResourceCacheUsage> = {},
  ) => ({
    resourceTiming: { ...emptyResourceTiming, ...resourceTiming },
    resourceCacheUsage: { ...emptyCacheUsage, ...resourceCacheUsage },
  });
  const documentEntry = { transferSize: 1200, encodedBodySize: 900 };
  const resource = (
    name: string,
    transferSize = 100,
    encodedBodySize = 60,
  ) => ({
    name,
    transferSize,
    encodedBodySize,
  });
  // nothing of a resource served from cache is transferred over the network
  const cached = (name: string, encodedBodySize: number) =>
    resource(name, 0, encodedBodySize);
  // cross-origin without the Timing-Allow-Origin header: the sizes are hidden
  const hidden = (name: string) => resource(name, 0, 0);
  const setEntries = ({
    navigation = [],
    resources = [],
  }: { navigation?: any[]; resources?: any[] } = {}) => {
    jest
      .spyOn(WP, 'getEntriesByType')
      .mockImplementation(
        (entryType: string) =>
          (entryType === 'navigation' ? navigation : resources) as any,
      );
  };
  const setReadyState = (readyState: DocumentReadyState) => {
    Object.defineProperty(document, 'readyState', {
      configurable: true,
      get: () => readyState,
    });
  };

  beforeEach(() => {
    (WP as any) = mock.performance();
    (isPerformanceSupported as jest.Mock).mockImplementation(() => true);
    setReadyState('complete');
    logSpy = jest.spyOn(log, 'logData').mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
  });

  describe('.getResourceStats()', () => {
    it('should count nothing when entries are empty', () => {
      setEntries();
      expect(getResourceStats()).toEqual(stats());
    });

    it('should count the document as the "html" resource', () => {
      setEntries({ navigation: [documentEntry] });
      expect(getResourceStats()).toEqual(
        stats({
          html: { count: 1, transferSize: 1200, encodedBodySize: 900 },
        }),
      );
    });

    it('should count the document served from cache as cached', () => {
      setEntries({ navigation: [cached('https://example.com/', 900)] });
      expect(getResourceStats()).toEqual(
        stats(
          { html: { count: 1, transferSize: 0, encodedBodySize: 900 } },
          { html: { cachedCount: 1, cachedSize: 900 } },
        ),
      );
    });

    it('should group the resources by type and sum up their sizes', () => {
      setEntries({
        navigation: [documentEntry],
        resources: [
          cached('https://example.com/app.css', 60),
          resource('https://example.com/vendor.css', 300, 200),
          cached('https://example.com/app.js', 400),
          cached('https://example.com/logo.svg', 500),
          resource('https://example.com/logo.jpeg', 700, 650),
          resource('https://example.com/font.woff2', 200, 190),
        ],
      });
      expect(getResourceStats()).toEqual({
        resourceTiming: {
          html: { count: 1, transferSize: 1200, encodedBodySize: 900 },
          css: { count: 2, transferSize: 300, encodedBodySize: 260 },
          js: { count: 1, transferSize: 0, encodedBodySize: 400 },
          img: { count: 2, transferSize: 700, encodedBodySize: 1150 },
          font: { count: 1, transferSize: 200, encodedBodySize: 190 },
        },
        resourceCacheUsage: {
          html: { cachedCount: 0, cachedSize: 0 },
          css: { cachedCount: 1, cachedSize: 60 },
          js: { cachedCount: 1, cachedSize: 400 },
          img: { cachedCount: 1, cachedSize: 500 },
          font: { cachedCount: 0, cachedSize: 0 },
        },
      });
    });

    it('should count the resources with an unknown size in the resource timing only', () => {
      // a cached one can't be told from a downloaded one
      setEntries({
        navigation: [hidden('https://example.com/')],
        resources: [
          cached('https://example.com/app.css', 60),
          resource('https://example.com/vendor.css', 300, 200),
          hidden('https://cdn.example.com/theme.css'),
        ],
      });
      expect(getResourceStats()).toEqual(
        stats(
          {
            html: { count: 1, transferSize: 0, encodedBodySize: 0 },
            css: { count: 3, transferSize: 300, encodedBodySize: 260 },
          },
          { css: { cachedCount: 1, cachedSize: 60 } },
        ),
      );
    });

    it('should not count a resource revalidated with the server as cached', () => {
      // only the headers are transferred, but a network request is still made
      setEntries({
        resources: [resource('https://example.com/app.css', 300, 5000)],
      });
      expect(getResourceStats()).toEqual(
        stats({
          css: { count: 1, transferSize: 300, encodedBodySize: 5000 },
        }),
      );
    });

    it('should skip the resources of the types that are not tracked', () => {
      setEntries({
        resources: [
          resource('https://example.com/data.json'),
          resource('https://example.com/api/data'),
          cached('https://example.com/data.json', 60),
        ],
      });
      expect(getResourceStats()).toEqual(stats());
    });

    it('should skip the resources with invalid timing data', () => {
      setEntries({
        resources: [
          { name: 'https://example.com/app.css', encodedBodySize: 60 },
          {
            name: 'https://example.com/app.css',
            transferSize: 100,
            encodedBodySize: '60',
          },
          { transferSize: 100, encodedBodySize: 60 },
          // looks like served from cache, but the size is unknown
          { name: 'https://example.com/app.js', transferSize: 0 },
        ],
      });
      expect(getResourceStats()).toEqual(stats());
    });

    it('should skip the document with invalid timing data', () => {
      // a browser that doesn't report the sizes of the document
      setEntries({ navigation: [{ transferSize: 1200 }] });
      expect(getResourceStats()).toEqual(stats());
    });

    it('should leave the "html" resource empty when the navigation entry is missing', () => {
      setEntries({
        resources: [resource('https://example.com/app.css', 100, 60)],
      });
      expect(getResourceStats()).toEqual(
        stats({ css: { count: 1, transferSize: 100, encodedBodySize: 60 } }),
      );
    });

    it('should return null when the performance API is not supported', () => {
      setEntries({ navigation: [documentEntry] });
      (isPerformanceSupported as jest.Mock).mockImplementation(() => false);
      expect(getResourceStats()).toEqual(null);
    });
  });

  describe('.reportResourceTiming()', () => {
    const loadedEntries = {
      navigation: [{ ...documentEntry, type: 'reload' }],
      resources: [
        cached('https://example.com/app.css', 60),
        resource('https://example.com/vendor.css', 300, 200),
      ],
    };
    const loadedStats = stats(
      {
        html: { count: 1, transferSize: 1200, encodedBodySize: 900 },
        css: { count: 2, transferSize: 300, encodedBodySize: 260 },
      },
      { css: { cachedCount: 1, cachedSize: 60 } },
    );
    const bothReports = [
      ['resourceTiming', loadedStats.resourceTiming],
      ['resourceCacheUsage', loadedStats.resourceCacheUsage],
    ];

    it('uses one resource snapshot and classifies only the path extension', () => {
      setEntries({
        resources: [
          resource('app.js?v=123', 0, 60),
          resource('style.CSS?v=2#theme'),
          resource('icon.svg#logo'),
          resource('font.woff2?v=1'),
          resource('api?file=app.js'),
          resource('file.woff2.map'),
        ],
      });
      reportResourceTiming();
      expect(jest.mocked(WP.getEntriesByType).mock.calls).toEqual([
        ['navigation'],
        ['resource'],
      ]);
      const [timing, cacheUsage] = logSpy.mock.calls.map(([, data]) => data);
      for (const type of ['js', 'css', 'img', 'font']) {
        expect(timing[type].count).toBe(1);
      }
      expect(cacheUsage).toEqual({
        ...emptyCacheUsage,
        js: { cachedCount: 1, cachedSize: 60 },
      });
    });

    it('should report both metrics right away when the page is already loaded', () => {
      setEntries(loadedEntries);
      reportResourceTiming();
      expect(logSpy.mock.calls).toEqual(bothReports);
    });

    it('should report both metrics once the page is loaded', () => {
      setReadyState('loading');
      setEntries(loadedEntries);
      reportResourceTiming();
      expect(logSpy).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('load'));
      expect(logSpy.mock.calls).toEqual(bothReports);
    });

    it('should not report anything when the performance API is not supported', () => {
      setReadyState('loading');
      (isPerformanceSupported as jest.Mock).mockImplementation(() => false);
      reportResourceTiming();

      window.dispatchEvent(new Event('load'));
      expect(logSpy).not.toHaveBeenCalled();
    });

    it('should reach the analyticsTracker with the type of the hard navigation', () => {
      // the whole reporting pipeline
      logSpy.mockRestore();
      const analyticsTracker = jest.fn();
      config.analyticsTracker = analyticsTracker;

      setEntries(loadedEntries);
      reportResourceTiming();

      expect(analyticsTracker).toHaveBeenCalledTimes(2);
      expect(analyticsTracker).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          metricName: 'resourceTiming',
          data: loadedStats.resourceTiming,
          navigationType: 'reload',
          rating: null,
        }),
      );
      expect(analyticsTracker).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          metricName: 'resourceCacheUsage',
          data: loadedStats.resourceCacheUsage,
          navigationType: 'reload',
          rating: null,
        }),
      );
    });
  });
});
