/**
 * @jest-environment jsdom
 */
import { config } from '../src/config';
import { WP } from '../src/constants';
import { isPerformanceSupported } from '../src/isSupported';
import * as log from '../src/log';
import { getResourceStats, reportResourceTiming } from '../src/resourceTiming';
import { IPerfumeResourceCacheUsage } from '../src/types';
import mock from './_mock';

jest.mock('../src/isSupported', () => ({
  isPerformanceSupported: jest.fn(),
}));

describe('resourceCacheUsage', () => {
  let logSpy: jest.SpyInstance;

  const emptyStat = { count: 0, cachedCount: 0, size: 0, cachedSize: 0 };
  const emptyCacheUsage: IPerfumeResourceCacheUsage = {
    html: emptyStat,
    css: emptyStat,
    js: emptyStat,
    img: emptyStat,
    font: emptyStat,
  };
  const documentEntry = { transferSize: 1200, encodedBodySize: 900 };
  // nothing of a resource served from cache is transferred over the network
  const cached = (name: string, encodedBodySize: number) => ({
    name,
    transferSize: 0,
    encodedBodySize,
  });
  const resource = (
    name: string,
    transferSize = 100,
    encodedBodySize = 60,
  ) => ({
    name,
    transferSize,
    encodedBodySize,
  });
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

  describe('.getResourceStats()?.resourceCacheUsage', () => {
    it('should count nothing when entries are empty', () => {
      expect(getResourceStats()?.resourceCacheUsage).toEqual(emptyCacheUsage);
    });

    it('should count the document as the "html" resource', () => {
      setEntries({ navigation: [documentEntry] });
      expect(getResourceStats()?.resourceCacheUsage).toEqual({
        ...emptyCacheUsage,
        html: { count: 1, cachedCount: 0, size: 900, cachedSize: 0 },
      });
    });

    it('should count the document served from cache as cached', () => {
      setEntries({ navigation: [{ transferSize: 0, encodedBodySize: 900 }] });
      expect(getResourceStats()?.resourceCacheUsage).toEqual({
        ...emptyCacheUsage,
        html: { count: 1, cachedCount: 1, size: 900, cachedSize: 900 },
      });
    });

    it('should group the resources by type and count the cached ones', () => {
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
      expect(getResourceStats()?.resourceCacheUsage).toEqual({
        html: { count: 1, cachedCount: 0, size: 900, cachedSize: 0 },
        css: { count: 2, cachedCount: 1, size: 260, cachedSize: 60 },
        js: { count: 1, cachedCount: 1, size: 400, cachedSize: 400 },
        img: { count: 2, cachedCount: 1, size: 1150, cachedSize: 500 },
        font: { count: 1, cachedCount: 0, size: 190, cachedSize: 0 },
      });
    });

    it('should not count a resource revalidated with the server as cached', () => {
      // only the headers are transferred, but a network request is still made
      setEntries({
        resources: [resource('https://example.com/app.css', 300, 5000)],
      });
      expect(getResourceStats()?.resourceCacheUsage).toEqual({
        ...emptyCacheUsage,
        css: { count: 1, cachedCount: 0, size: 5000, cachedSize: 0 },
      });
    });

    it('should not count the resources with an unknown size', () => {
      // cross-origin without the Timing-Allow-Origin header
      setEntries({
        navigation: [{ transferSize: 0, encodedBodySize: 0 }],
        resources: [resource('https://cdn.example.com/app.css', 0, 0)],
      });
      expect(getResourceStats()?.resourceCacheUsage).toEqual(emptyCacheUsage);
    });

    it('should skip the resources of the types that are not tracked and with invalid timing data', () => {
      setEntries({
        resources: [
          cached('https://example.com/data.json', 60),
          { name: 'https://example.com/app.css', encodedBodySize: 60 },
        ],
      });
      expect(getResourceStats()?.resourceCacheUsage).toEqual(emptyCacheUsage);
    });

    it('should skip the document with invalid timing data', () => {
      setEntries({ navigation: [{ transferSize: 1200 }] });
      expect(getResourceStats()?.resourceCacheUsage).toEqual(emptyCacheUsage);
    });

    it('should return null when the performance API is not supported', () => {
      (isPerformanceSupported as jest.Mock).mockImplementation(() => false);
      expect(getResourceStats()).toEqual(null);
    });
  });

  describe('.reportResourceTiming()', () => {
    const loadedEntries = {
      navigation: [{ ...documentEntry, type: 'reload' }],
      resources: [cached('https://example.com/app.css', 60)],
    };
    const loadedCacheUsage: IPerfumeResourceCacheUsage = {
      ...emptyCacheUsage,
      html: { count: 1, cachedCount: 0, size: 900, cachedSize: 0 },
      css: { count: 1, cachedCount: 1, size: 60, cachedSize: 60 },
    };

    it('should report the cache usage once the page is loaded', () => {
      setReadyState('loading');
      setEntries(loadedEntries);
      reportResourceTiming();
      expect(logSpy).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('load'));
      expect(logSpy).toHaveBeenCalledWith(
        'resourceCacheUsage',
        loadedCacheUsage,
      );
    });

    it('should report the cache usage right away when the page is already loaded', () => {
      setEntries(loadedEntries);
      reportResourceTiming();
      expect(logSpy).toHaveBeenCalledWith(
        'resourceCacheUsage',
        loadedCacheUsage,
      );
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

      expect(analyticsTracker).toHaveBeenCalledWith(
        expect.objectContaining({
          metricName: 'resourceCacheUsage',
          data: loadedCacheUsage,
          navigationType: 'reload',
          rating: null,
        }),
      );
    });
  });
});
