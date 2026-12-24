/**
 * @jest-environment jsdom
 */
import { WP } from '../src/constants';
import { getNavigationType } from '../src/getNavigationType';

describe('getNavigationType', () => {
  const setNavigationEntry = (navigationEntry?: Record<string, unknown>) => {
    (WP as any) = {
      getEntriesByType: (entryType: string) =>
        entryType === 'navigation' ? [navigationEntry] : [],
    };
  };
  const setDocumentProperty = (property: string, value: unknown) => {
    Object.defineProperty(document, property, {
      configurable: true,
      get: () => value,
    });
  };

  beforeEach(() => {
    setNavigationEntry({ type: 'navigate' });
    setDocumentProperty('prerendering', false);
    setDocumentProperty('wasDiscarded', false);
  });

  it('should return the type of the navigation entry', () => {
    setNavigationEntry({ type: 'reload' });
    expect(getNavigationType()).toEqual('reload');
  });

  it('should rename "back_forward" to "back-forward", like web-vitals does', () => {
    setNavigationEntry({ type: 'back_forward' });
    expect(getNavigationType()).toEqual('back-forward');
  });

  it('should return "prerender" while the page is prerendering', () => {
    setDocumentProperty('prerendering', true);
    expect(getNavigationType()).toEqual('prerender');
  });

  it('should return "prerender" for a prerendered page that got activated', () => {
    // `document.prerendering` is false by then, the activation time is not
    setNavigationEntry({ type: 'navigate', activationStart: 500 });
    expect(getNavigationType()).toEqual('prerender');
  });

  it('should return "restore" for a page restored after being discarded', () => {
    setDocumentProperty('wasDiscarded', true);
    expect(getNavigationType()).toEqual('restore');
  });

  it('should return "navigate" when the entry comes without a type', () => {
    // a stubbed performance API, no Navigation Timing level 2
    setNavigationEntry({});
    expect(getNavigationType()).toEqual('navigate');
  });

  it('should return "navigate" when the navigation entry is missing', () => {
    setNavigationEntry(undefined);
    expect(getNavigationType()).toEqual('navigate');
  });

  it('should return "navigate" when Navigation Timing is not supported', () => {
    (WP as any) = undefined;
    expect(getNavigationType()).toEqual('navigate');
  });
});
