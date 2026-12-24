/**
 * @jest-environment jsdom
 */
import { config } from '../src/config';
import { W, WN, WP } from '../src/constants';
import { getNavigationType } from '../src/getNavigationType';
import { visibility } from '../src/onVisibilityChange';
import { reportPerf } from '../src/reportPerf';
import mock from './_mock';

jest.mock('../src/getNavigationType', () => ({
  getNavigationType: jest.fn(),
}));

describe('reportPerf', () => {
  let spy: jest.SpyInstance;

  beforeEach(() => {
    visibility.isHidden = false;
    (WN as any) = mock.navigator();
    (WP as any) = mock.performance();
    // the type of the hard navigation the page was loaded with
    jest.mocked(getNavigationType).mockReturnValue('navigate');
  });

  describe('reportPerf()', () => {
    it('should not call analyticsTracker() if isHidden is true', () => {
      visibility.isHidden = true;
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('FCP', 0.01, 'good', {});
      expect(spy.mock.calls.length).toEqual(0);
    });

    it('should not call analyticsTracker() if isHidden is true and measureName is CLS', () => {
      visibility.isHidden = true;
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('CLS', 123, 'good', {});
      expect(spy.mock.calls.length).toEqual(1);
      expect(spy).toHaveBeenCalledWith({
        metricName: 'CLS',
        data: 123,
        attribution: {},
        navigatorInformation: {
          deviceMemory: 8,
          hardwareConcurrency: 12,
          isLowEndDevice: false,
          isLowEndExperience: false,
          serviceWorkerStatus: 'unsupported',
        },
        rating: 'good',
        navigationType: 'navigate',
      });
    });

    it('should not call analyticsTracker() if isHidden is true and measureName is INP', () => {
      visibility.isHidden = true;
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('INP', 123, 'good', {});
      expect(spy.mock.calls.length).toEqual(1);
      expect(spy).toHaveBeenCalledWith({
        metricName: 'INP',
        data: 123,
        attribution: {},
        navigatorInformation: {
          deviceMemory: 8,
          hardwareConcurrency: 12,
          isLowEndDevice: false,
          isLowEndExperience: false,
          serviceWorkerStatus: 'unsupported',
        },
        rating: 'good',
        navigationType: 'navigate',
      });
    });

    it('should call analyticsTracker() if isHidden is true and measureName is LCP', () => {
      // web-vitals finalizes LCP when the page becomes hidden,
      // the final value must not be dropped
      visibility.isHidden = true;
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('LCP', 123, 'good', {});
      expect(spy.mock.calls.length).toEqual(1);
      expect(spy).toHaveBeenCalledWith({
        metricName: 'LCP',
        data: 123,
        attribution: {},
        navigatorInformation: {
          deviceMemory: 8,
          hardwareConcurrency: 12,
          isLowEndDevice: false,
          isLowEndExperience: false,
          serviceWorkerStatus: 'unsupported',
        },
        rating: 'good',
        navigationType: 'navigate',
      });
    });

    it('should pass navigationId and navigationURL to analyticsTracker()', () => {
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf(
        'CLS',
        123,
        'good',
        {},
        'soft-navigation',
        3,
        '/product',
      );
      expect(spy.mock.calls.length).toEqual(1);
      expect(spy).toHaveBeenCalledWith({
        metricName: 'CLS',
        data: 123,
        attribution: {},
        navigatorInformation: {
          deviceMemory: 8,
          hardwareConcurrency: 12,
          isLowEndDevice: false,
          isLowEndExperience: false,
          serviceWorkerStatus: 'unsupported',
        },
        rating: 'good',
        navigationType: 'soft-navigation',
        navigationId: 3,
        navigationURL: '/product',
      });
    });

    it('should report soft navigation CLS, INP and LCP finalized while the page is hidden', () => {
      // After a /catalog -> /product soft navigation, the previous route's
      // metrics can be finalized by the tab becoming hidden: they must
      // still reach the tracker, tagged with the route they belong to
      visibility.isHidden = true;
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');

      reportPerf('CLS', 0.12, 'good', {}, 'soft-navigation', 2, '/catalog');
      reportPerf('INP', 250, 'good', {}, 'soft-navigation', 2, '/catalog');
      reportPerf(
        'LCP',
        2100,
        'needs-improvement',
        {},
        'soft-navigation',
        2,
        '/catalog',
      );

      expect(spy.mock.calls.length).toEqual(3);
      ['CLS', 'INP', 'LCP'].forEach((metricName, index) => {
        expect(spy.mock.calls[index][0]).toEqual(
          expect.objectContaining({
            metricName,
            navigationType: 'soft-navigation',
            navigationId: 2,
            navigationURL: '/catalog',
          }),
        );
      });
    });

    it('should defer a soft navigation FCP report until the browser is idle', () => {
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');

      // emulate requestIdleCallback delay
      const tasks: Function[] = [];
      (W as any).requestIdleCallback = (cb: Function) => tasks.push(cb);

      reportPerf('FCP', 1200, 'good', {}, 'soft-navigation', 7, '/product');
      expect(spy).not.toHaveBeenCalled();

      // run requestIdleCallback tasks
      tasks.forEach(task => task());
      expect(spy.mock.calls.length).toEqual(1);
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          metricName: 'FCP',
          data: 1200,
          navigationType: 'soft-navigation',
          navigationId: 7,
          navigationURL: '/product',
        }),
      );

      // restore the default synchronous pushTask fallback
      delete (W as any).requestIdleCallback;
    });

    it('should call analyticsTracker() if analyticsTracker is defined', () => {
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('FCP', 123, 'good', {});
      expect(spy.mock.calls.length).toEqual(1);
      expect(spy).toHaveBeenCalledWith({
        metricName: 'FCP',
        data: 123,
        attribution: {},
        navigatorInformation: {
          deviceMemory: 8,
          hardwareConcurrency: 12,
          isLowEndDevice: false,
          isLowEndExperience: false,
          serviceWorkerStatus: 'unsupported',
        },
        rating: 'good',
        navigationType: 'navigate',
      });
    });

    it('should stamp a metric without a navigation type with the one of the hard navigation', () => {
      jest.mocked(getNavigationType).mockReturnValue('reload');
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('navigationTiming', { timeToFirstByte: 192 }, null, {});
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          metricName: 'navigationTiming',
          navigationType: 'reload',
        }),
      );
    });

    it('should prefer the navigation type of the metric over the hard navigation one', () => {
      jest.mocked(getNavigationType).mockReturnValue('reload');
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('FCP', 1200, 'good', {}, 'soft-navigation', 7, '/product');
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          metricName: 'FCP',
          navigationType: 'soft-navigation',
        }),
      );
    });

    it('should call analyticsTracker() with customProperties', () => {
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');
      reportPerf('TBT', 423, 'needs-improvement', { mare: 'sea' });
      expect(spy.mock.calls.length).toEqual(1);
      expect(spy).toHaveBeenCalledWith({
        metricName: 'TBT',
        data: 423,
        attribution: { mare: 'sea' },
        navigatorInformation: {
          deviceMemory: 8,
          hardwareConcurrency: 12,
          isLowEndDevice: false,
          isLowEndExperience: false,
          serviceWorkerStatus: 'unsupported',
        },
        rating: 'needs-improvement',
        navigationType: 'navigate',
      });
    });

    it('CLS, INP, LCP and the page load metrics should be reported immediately without requestIdleCallback', () => {
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');

      // emulate requestIdleCallback delay
      const tasks: Function[] = [];
      (W as any).requestIdleCallback = (cb: Function) => tasks.push(cb);

      const immediatelyReportedMetrics = [
        'CLS',
        'INP',
        'LCP',
        'navigationTiming',
        'networkInformation',
        'documentTiming',
        'resourceTiming',
        'resourceCacheUsage',
      ];
      const delayedMetrics = ['TTFB', 'FCP', 'TBT'];
      const defaultData = {
        data: 123,
        attribution: {},
        navigationType: 'navigate',
        navigatorInformation: {
          deviceMemory: 8,
          hardwareConcurrency: 12,
          isLowEndDevice: false,
          isLowEndExperience: false,
          serviceWorkerStatus: 'unsupported',
        },
        rating: 'good',
      };

      [...immediatelyReportedMetrics, ...delayedMetrics].forEach(metric => {
        reportPerf(metric, 123, 'good', {});
      });

      expect(spy.mock.calls).toEqual(
        immediatelyReportedMetrics.map(metric => [
          {
            metricName: metric,
            ...defaultData,
          },
        ]),
      );

      // run requestIdleCallback tasks
      tasks.forEach(task => task());

      expect(spy.mock.calls).toEqual(
        [...immediatelyReportedMetrics, ...delayedMetrics].map(metric => [
          {
            metricName: metric,
            ...defaultData,
          },
        ]),
      );
    });

    it('should report the page load metrics right away, even while the page is hidden', () => {
      // The user may leave the tab before the page is loaded: what is known
      // about the page load must neither be dropped nor wait for the browser
      // to be idle
      visibility.isHidden = true;
      config.analyticsTracker = () => {};
      spy = jest.spyOn(config, 'analyticsTracker');

      // emulate requestIdleCallback delay
      const tasks: Function[] = [];
      (W as any).requestIdleCallback = (cb: Function) => tasks.push(cb);

      const pageLoadMetrics = [
        'navigationTiming',
        'networkInformation',
        'documentTiming',
        'resourceTiming',
        'resourceCacheUsage',
      ];

      pageLoadMetrics.forEach((metricName) => {
        reportPerf(metricName, {}, null, {});
      });

      expect(spy.mock.calls.map(([options]) => options.metricName)).toEqual(
        pageLoadMetrics,
      );
      expect(spy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          metricName: 'resourceCacheUsage',
          navigationType: 'navigate',
        }),
      );
      // nothing is left waiting for requestIdleCallback
      expect(tasks).toEqual([]);

      // restore the default synchronous pushTask fallback
      delete (W as any).requestIdleCallback;
    });
  });
});
