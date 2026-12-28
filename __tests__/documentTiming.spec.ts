/**
 * @jest-environment jsdom
 */
import { config } from '../src/config';
import { WP } from '../src/constants';
import { getDocumentTiming, reportDocumentTiming } from '../src/documentTiming';
import { isPerformanceSupported } from '../src/isSupported';
import * as log from '../src/log';
import mock from './_mock';

jest.mock('../src/isSupported', () => ({
  isPerformanceSupported: jest.fn(),
}));

describe('documentTiming', () => {
  let logSpy: jest.SpyInstance;

  const navigationEntry = {
    domInteractive: 100,
    domContentLoadedEventEnd: 180,
    loadEventStart: 900,
  };
  const setNavigationEntry = (entry?: Record<string, number>) => {
    jest
      .spyOn(WP, 'getEntriesByType')
      .mockReturnValue((entry ? [entry] : []) as any);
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

  describe('.getDocumentTiming()', () => {
    it('should return the timings of the navigation entry', () => {
      setNavigationEntry(navigationEntry);
      expect(getDocumentTiming()).toEqual({
        domInteractive: 100,
        domContentLoaded: 180,
        domContentLoadedDuration: 80,
        windowLoad: 900,
      });
    });

    it('should not return a negative "defer" scripts execution time', () => {
      setNavigationEntry({ ...navigationEntry, domInteractive: 250 });
      expect(getDocumentTiming()?.domContentLoadedDuration).toEqual(0);
    });

    it('should return null when the navigation entry is missing', () => {
      setNavigationEntry();
      expect(getDocumentTiming()).toEqual(null);
    });

    it('should return null when the performance API is not supported', () => {
      setNavigationEntry(navigationEntry);
      (isPerformanceSupported as jest.Mock).mockImplementation(() => false);
      expect(getDocumentTiming()).toEqual(null);
    });
  });

  describe('.reportDocumentTiming()', () => {
    it('should report the document timing once the page is loaded', () => {
      setReadyState('loading');
      setNavigationEntry(navigationEntry);
      reportDocumentTiming();
      expect(logSpy).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('load'));
      expect(logSpy).toHaveBeenCalledWith('documentTiming', {
        domInteractive: 100,
        domContentLoaded: 180,
        domContentLoadedDuration: 80,
        windowLoad: 900,
      });
    });

    it('should report the document timing right away when the page is already loaded', () => {
      setReadyState('complete');
      setNavigationEntry(navigationEntry);
      reportDocumentTiming();
      expect(logSpy).toHaveBeenCalledWith('documentTiming', {
        domInteractive: 100,
        domContentLoaded: 180,
        domContentLoadedDuration: 80,
        windowLoad: 900,
      });
    });

    it('should not report anything when the navigation entry is missing', () => {
      setReadyState('loading');
      setNavigationEntry();
      reportDocumentTiming();

      window.dispatchEvent(new Event('load'));
      expect(logSpy).not.toHaveBeenCalled();
    });

    it('should reach the analyticsTracker rounded and with the type of the hard navigation', () => {
      // the whole reporting pipeline, with the navigation entry of the mock
      logSpy.mockRestore();
      const analyticsTracker = jest.fn();
      config.analyticsTracker = analyticsTracker;

      reportDocumentTiming();

      expect(analyticsTracker).toHaveBeenCalledWith(
        expect.objectContaining({
          metricName: 'documentTiming',
          data: {
            domInteractive: 613.155,
            domContentLoaded: 613.175,
            domContentLoadedDuration: 0.02,
            windowLoad: 1378.585,
          },
          navigationType: 'reload',
          rating: null,
        }),
      );
    });
  });
});
