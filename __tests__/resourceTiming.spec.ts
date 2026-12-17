/**
 * @jest-environment jsdom
 */
import { config } from '../src/config';
import { WP } from '../src/constants';
import { isPerformanceSupported } from '../src/isSupported';
import * as log from '../src/log';
import { rt } from '../src/metrics';
import {
  getResourceStats,
  initResourceTiming,
  reportResourceTiming,
} from '../src/resourceTiming';
import { IPerfumeResourceTiming } from '../src/types';
import mock from './_mock';

jest.mock('../src/isSupported', () => ({
  isPerformanceSupported: jest.fn(),
}));

describe('resourceTiming', () => {
  let logSpy: jest.SpyInstance;

  const emptyStat = { count: 0, transferSize: 0, encodedBodySize: 0 };
  const emptyResourceTiming: IPerfumeResourceTiming = {
    html: emptyStat,
    css: emptyStat,
    js: emptyStat,
    img: emptyStat,
    font: emptyStat,
  };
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

  describe('.initResourceTiming()', () => {
    beforeEach(() => {
      (rt as any).value = {
        css: 0,
        fetch: 0,
        total: 0,
      };
    });

    it('should dataConsumption be 0 when entries are empty', () => {
      initResourceTiming([]);
      expect(rt.value).toEqual({
        css: 0,
        fetch: 0,
        total: 0,
      });
    });

    it('should float the dataConsumption result', () => {
      initResourceTiming([
        // @ts-ignore
        {
          decodedBodySize: 12345678,
          // @ts-ignore
          initiatorType: 'css',
        },
      ]);
      expect(rt.value).toEqual({
        css: 12345.678,
        fetch: 0,
        total: 12345.678,
      });
    });

    it('should sum the dataConsumption result', () => {
      initResourceTiming([
        // @ts-ignore
        {
          decodedBodySize: 12345678,
          // @ts-ignore
          initiatorType: 'css',
        },
        // @ts-ignore
        {
          decodedBodySize: 10000678,
          // @ts-ignore
          initiatorType: 'fetch',
        },
      ]);
      expect(rt.value).toEqual({
        css: 12345.678,
        fetch: 10000.678,
        total: 22346.356,
      });
    });
  });

  describe('.getResourceStats()?.resourceTiming', () => {
    it('should count the document as the "html" resource', () => {
      setEntries({ navigation: [documentEntry] });
      expect(getResourceStats()?.resourceTiming).toEqual({
        ...emptyResourceTiming,
        html: { count: 1, transferSize: 1200, encodedBodySize: 900 },
      });
    });

    it('should skip the document with invalid timing data', () => {
      // a browser that doesn't report the sizes of the document
      setEntries({ navigation: [{ transferSize: 1200 }] });
      expect(getResourceStats()?.resourceTiming).toEqual(emptyResourceTiming);
    });

    it('should group the resources by type and sum up their sizes', () => {
      setEntries({
        navigation: [documentEntry],
        resources: [
          resource('https://example.com/app.css', 100, 60),
          resource('https://example.com/vendor.css', 300, 200),
          resource('https://example.com/app.js', 1000, 400),
          resource('https://example.com/logo.svg', 500, 500),
          resource('https://example.com/logo.jpeg', 700, 650),
          resource('https://example.com/font.woff2', 200, 190),
        ],
      });
      expect(getResourceStats()?.resourceTiming).toEqual({
        html: { count: 1, transferSize: 1200, encodedBodySize: 900 },
        css: { count: 2, transferSize: 400, encodedBodySize: 260 },
        js: { count: 1, transferSize: 1000, encodedBodySize: 400 },
        img: { count: 2, transferSize: 1200, encodedBodySize: 1150 },
        font: { count: 1, transferSize: 200, encodedBodySize: 190 },
      });
    });

    it('should skip the resources of the types that are not tracked', () => {
      setEntries({
        resources: [
          resource('https://example.com/data.json'),
          resource('https://example.com/api/data'),
        ],
      });
      expect(getResourceStats()?.resourceTiming).toEqual(emptyResourceTiming);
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
        ],
      });
      expect(getResourceStats()?.resourceTiming).toEqual(emptyResourceTiming);
    });

    it('should leave the "html" resource empty when the navigation entry is missing', () => {
      setEntries({
        resources: [resource('https://example.com/app.css', 100, 60)],
      });
      expect(getResourceStats()?.resourceTiming).toEqual({
        ...emptyResourceTiming,
        css: { count: 1, transferSize: 100, encodedBodySize: 60 },
      });
    });

    it('should return null when the performance API is not supported', () => {
      setEntries({ navigation: [documentEntry] });
      (isPerformanceSupported as jest.Mock).mockImplementation(() => false);
      expect(getResourceStats()).toEqual(null);
    });
  });

  describe('.reportResourceTiming()', () => {
    const setLoadedEntries = () => {
      setEntries({
        navigation: [documentEntry],
        resources: [resource('https://example.com/app.css', 100, 60)],
      });
    };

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
      expect(logSpy).toHaveBeenCalledTimes(2);
      const timing = logSpy.mock.calls[0][1];
      for (const type of ['js', 'css', 'img', 'font']) {
        expect(timing[type].count).toBe(1);
      }
      expect(logSpy.mock.calls[1][1].js.cachedCount).toBe(1);
    });

    it('should report the resource timing once the page is loaded', () => {
      setReadyState('loading');
      setLoadedEntries();
      reportResourceTiming();
      expect(logSpy).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('load'));
      expect(logSpy).toHaveBeenCalledWith('resourceTiming', {
        ...emptyResourceTiming,
        html: { count: 1, transferSize: 1200, encodedBodySize: 900 },
        css: { count: 1, transferSize: 100, encodedBodySize: 60 },
      });
    });

    it('should report the resource timing right away when the page is already loaded', () => {
      setReadyState('complete');
      setLoadedEntries();
      reportResourceTiming();
      expect(logSpy).toHaveBeenCalledWith(
        'resourceTiming',
        expect.objectContaining({
          html: { count: 1, transferSize: 1200, encodedBodySize: 900 },
        }),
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
      // the whole reporting pipeline, with the navigation entry of the mock
      logSpy.mockRestore();
      const analyticsTracker = jest.fn();
      config.analyticsTracker = analyticsTracker;

      reportResourceTiming();

      expect(analyticsTracker).toHaveBeenCalledWith(
        expect.objectContaining({
          metricName: 'resourceTiming',
          data: {
            ...emptyResourceTiming,
            // the mock has no resource entries, only the navigation one
            html: { count: 1, transferSize: 0, encodedBodySize: 0 },
          },
          navigationType: 'reload',
          rating: null,
        }),
      );
    });
  });
});
