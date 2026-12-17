/**
 * @jest-environment jsdom
 */
import { W } from '../src/constants';
import { convertToKB, pushTask, whenReady } from '../src/utils';

describe('utils', () => {
  let spy: jest.SpyInstance;

  describe('.convertToKB()', () => {
    it('should convert number to Kilo Bytes', () => {
      expect(convertToKB(100000000)).toEqual(95.3674);
    });

    it('should return null when input is not a number', () => {
      // @ts-ignore
      expect(convertToKB('100000000')).toEqual(null);
    });
  });

  describe('.pushTask()', () => {
    it('should call cb() if requestIdleCallback is undefined', () => {
      spy = jest.fn();
      pushTask(spy);
      expect(spy.mock.calls.length).toEqual(1);
    });

    it('should call requestIdleCallback if is defined', () => {
      spy = jest.fn();
      (W as any).requestIdleCallback = spy;
      pushTask(() => {});
      expect(spy.mock.calls.length).toEqual(1);
    });
  });

  describe('.whenReady()', () => {
    const setDocumentProperty = (property: string, value: unknown) => {
      Object.defineProperty(document, property, {
        configurable: true,
        get: () => value,
      });
    };

    beforeEach(() => {
      setDocumentProperty('prerendering', false);
      setDocumentProperty('readyState', 'complete');
    });

    it('should run the callback right away when the page is already loaded', () => {
      const callback = jest.fn();
      whenReady(callback);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should wait for the window "load" event when the page is still loading', () => {
      setDocumentProperty('readyState', 'loading');
      const callback = jest.fn();
      whenReady(callback);
      expect(callback).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('load'));
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should run the callback once, for the window "load" event only', () => {
      // "load" events of the elements (images, scripts, iframes) and of the
      // document itself are not dispatched to the window
      setDocumentProperty('readyState', 'interactive');
      const callback = jest.fn();
      whenReady(callback);

      const img = document.createElement('img');
      document.body.appendChild(img);
      img.dispatchEvent(new Event('load'));
      document.body.dispatchEvent(new Event('load'));
      document.dispatchEvent(new Event('load'));
      expect(callback).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('load'));
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should wait for a prerendered page to be activated', () => {
      setDocumentProperty('prerendering', true);
      setDocumentProperty('readyState', 'complete');
      const callback = jest.fn();
      whenReady(callback);

      // a prerendered page can be loaded long before the user sees it
      window.dispatchEvent(new Event('load'));
      expect(callback).not.toHaveBeenCalled();

      setDocumentProperty('prerendering', false);
      document.dispatchEvent(new Event('prerenderingchange'));
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('waits for load if activation happens first', () => {
      setDocumentProperty('prerendering', true);
      setDocumentProperty('readyState', 'interactive');
      const callback = jest.fn();
      whenReady(callback);

      setDocumentProperty('prerendering', false);
      document.dispatchEvent(new Event('prerenderingchange'));
      expect(callback).not.toHaveBeenCalled();

      setDocumentProperty('readyState', 'complete');
      window.dispatchEvent(new Event('load'));
      window.dispatchEvent(new Event('load'));
      expect(callback).toHaveBeenCalledTimes(1);
    });
  });
});
