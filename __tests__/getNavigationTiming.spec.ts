/**
 * @jest-environment jsdom
 */
import { WP } from '../src/constants';
import { getNavigationTiming } from '../src/getNavigationTiming';
import mock from './_mock';

describe('getNavigationTiming', () => {
  beforeEach(() => {
    (WP as any) = mock.performance();
    (window as any).PerformanceObserver = mock.PerformanceObserver;
  });

  describe('.getNavigationTiming()', () => {
    it('when performance is not supported should return an empty object', () => {
      (WP as any).mark = undefined;
      expect(getNavigationTiming()).toEqual({});
    });

    it('when performance is supported should return the correct value', () => {
      expect(getNavigationTiming()).toEqual({
        dnsLookupTime: 0,
        downloadTime: 0.6899998988956213,
        fetchTime: 4.435000009834766,
        headerSize: 0,
        timeToFirstByte: 3.745000110939145,
        totalTime: 4.435000009834766,
        workerTime: 4.435000009834766,
        redirectTime: 0,
        workerInitTime: 0,
        connectTime: 0,
        secureConnectTime: 0,
      });
    });

    describe('timings missing in the original perfume.js', () => {
      const setNavigationEntry = (navigationEntry: Record<string, number>) => {
        jest
          .spyOn(WP, 'getEntriesByType')
          .mockReturnValue([navigationEntry] as any);
      };
      const connection = {
        workerStart: 100,
        fetchStart: 160,
        connectStart: 200,
        secureConnectionStart: 250,
        connectEnd: 350,
      };

      it('should return the time the service worker took to start', () => {
        setNavigationEntry(connection);
        expect(getNavigationTiming().workerInitTime).toEqual(60);
      });

      it('when no service worker started the request should return 0', () => {
        setNavigationEntry({ ...connection, workerStart: 0 });
        expect(getNavigationTiming().workerInitTime).toEqual(0);
      });

      it('should return the TCP connection time, TLS handshake included', () => {
        setNavigationEntry(connection);
        expect(getNavigationTiming().connectTime).toEqual(150);
      });

      it('should return the TLS handshake time', () => {
        setNavigationEntry(connection);
        expect(getNavigationTiming().secureConnectTime).toEqual(100);
      });

      it('when the connection is insecure should return 0', () => {
        setNavigationEntry({ ...connection, secureConnectionStart: 0 });
        expect(getNavigationTiming().secureConnectTime).toEqual(0);
      });

      it('should never return a negative timing', () => {
        setNavigationEntry({
          ...connection,
          workerStart: 200,
          connectStart: 400,
          secureConnectionStart: 400,
        });
        expect(getNavigationTiming()).toEqual(
          expect.objectContaining({
            workerInitTime: 0,
            connectTime: 0,
            secureConnectTime: 0,
          }),
        );
      });
    });

    it('when workerStart is 0 should return 0', () => {
      jest.spyOn(WP, 'getEntriesByType').mockReturnValue([
        {
          workerTime: 0,
        },
      ] as any);
      expect(getNavigationTiming().workerTime).toEqual(0);
    });

    it('when Navigation Timing is not supported yet should return an empty object', () => {
      jest.spyOn(WP, 'getEntriesByType').mockReturnValue([] as any);
      expect(getNavigationTiming()).toEqual({});
    });
  });
});
