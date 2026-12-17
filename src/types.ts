import type {
  Metric as WebVitalsMetric,
  AttributionReportOpts,
  INPAttributionReportOpts,
  LCPAttributionReportOpts,
} from 'web-vitals/attribution';

export interface Metric {
  /**
   * The name of the metric (in acronym form).
   */
  name: 'CLS' | 'FCP' | 'LCP' | 'TTFB' | 'RT' | 'TBT' | 'NTBT' | 'ET' | 'INP';
  /**
   * The current value of the metric.
   */
  value: number;
  /**
   * The rating as to whether the metric value is within the "good",
   * "needs improvement", or "poor" thresholds of the metric.
   */
  rating: IVitalsScore;
  /**
   * The delta between the current value and the last-reported value.
   * On the first report, `delta` and `value` will always be the same.
   */
  delta?: number;
  /**
   * A unique ID representing this particular metric instance. This ID can
   * be used by an analytics tool to dedupe multiple values sent for the same
   * metric instance, or to group multiple deltas together and calculate a
   * total. It can also be used to differentiate multiple different metric
   * instances sent from the same page, which can happen if the page is
   * restored from the back/forward cache (in that case new metrics object
   * get created).
   */
  id?: string;
  /**
   * Any performance entries relevant to the metric value calculation.
   * The array may also be empty if the metric value was not based on any
   * entries (e.g. a CLS value of 0 given no layout shifts).
   */
  entries?: PerformanceEntry[];
  /**
   * The type of navigation
   *
   * Navigation Timing API (or `undefined` if the browser doesn't
   * support that API). For pages that are restored from the bfcache, this
   * value will be 'back-forward-cache'.
   */
  navigationType?: INavigationType;
  /**
   * The navigationId of the navigation the metric happened for.
   * Particularly relevant for soft navigations, where the metric
   * may be reported for a previous navigation.
   */
  navigationId?: number;
  /**
   * The URL of the navigation the metric happened for. Particularly
   * relevant for soft navigations, where location.href may already
   * point to the next route when the metric is reported.
   */
  navigationURL?: string;

  /**
   * An object containing potentially-helpful debugging information that
   * can be sent along with the metric value for the current page visit in
   * order to help identify issues happening to real-users in the field.
   */
  attribution: object;
}

export interface IAnalyticsTrackerOptions {
  attribution: object;
  data: IPerfumeData;
  metricName: string;
  navigatorInformation: INavigatorInfo;
  rating: IVitalsScore;
  /**
   * The type of the navigation the metric belongs to
   *
   * Metrics reported by web-vitals bring the type of their own navigation,
   * `soft-navigation` and `back-forward-cache` included. Every other metric is
   * stamped with the type of the hard navigation the page was loaded with.
   *
   * Navigation Timing API (or 'navigate' if the browser doesn't support that
   * API).
   */
  navigationType: INavigationType;
  /**
   * The navigationId of the navigation the metric belongs to,
   * defined for web-vitals reports
   */
  navigationId?: number;
  /**
   * The URL of the navigation the metric belongs to, defined for
   * web-vitals reports: use it instead of location.href, which may
   * already point to the next route for a metric of the previous one
   */
  navigationURL?: string;
}

interface WebVitalsReportOptions {
  ttfb?: AttributionReportOpts;
  cls?: AttributionReportOpts;
  fcp?: AttributionReportOpts;
  lcp?: LCPAttributionReportOpts;
  inp?: INPAttributionReportOpts;
}

export interface IPerfumeConfig {
  // Metrics
  isResourceTiming: boolean;
  isElementTiming: boolean;
  // Analytics
  analyticsTracker?: (options: IAnalyticsTrackerOptions) => void;
  // Logging
  maxTime: number;
  // web-vitals report options
  reportOptions: WebVitalsReportOptions;
  // Steps definitions
  steps?: IStepsConfig;
  // Callback that will run each time a mark is called
  onMarkStep?: (mark: string, steps: string[]) => void;
}

export interface IPerfumeOptions {
  // Metrics
  // Report the Resource Timing of the page once it is loaded
  resourceTiming?: boolean;
  elementTiming?: boolean;
  // Report the timings of the document once it is loaded
  documentTiming?: boolean;
  // Analytics
  analyticsTracker?: (options: IAnalyticsTrackerOptions) => void;
  // Logging
  maxMeasureTime?: number;
  // web-vitals report options
  reportOptions?: WebVitalsReportOptions;
  // Steps definitions
  steps?: IStepsConfig;
  // Callback that will run each time a mark is called
  onMarkStep?: (mark: string, steps: string[]) => void;
}

export interface IMetricMap {
  [measureName: string]: boolean;
}

export interface INavigatorInfo {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  isLowEndDevice?: boolean;
  isLowEndExperience?: boolean;
  serviceWorkerStatus?: 'controlled' | 'supported' | 'unsupported';
}

export interface IPerfObservers {
  [measureName: string]: any;
}

export type IPerformanceObserverType =
  | 'first-input'
  | 'largest-contentful-paint'
  | 'layout-shift'
  | 'longtask'
  | 'measure'
  | 'navigation'
  | 'paint'
  | 'element'
  | 'resource';

export type IPerformanceEntryInitiatorType =
  'beacon' | 'css' | 'fetch' | 'img' | 'other' | 'script' | 'xmlhttprequest';

export declare interface IPerformanceEntry {
  decodedBodySize?: number;
  duration: number;
  entryType: IPerformanceObserverType;
  initiatorType?: IPerformanceEntryInitiatorType;
  loadTime: number;
  name: string;
  renderTime: number;
  startTime: number;
  hadRecentInput?: boolean;
  value?: number;
  identifier?: string;
}

// https://wicg.github.io/event-timing/#sec-performance-event-timing
export interface PerformanceEventTiming extends PerformanceEntry {
  processingStart: DOMHighResTimeStamp;
  target?: Node;
}

export interface IPerformancePaintTiming {
  name: string;
  entryType: string;
  startTime: number;
  duration: number;
}

export interface IPerfumeNavigationTiming {
  fetchTime?: number;
  workerTime?: number;
  totalTime?: number;
  downloadTime?: number;
  timeToFirstByte?: number;
  headerSize?: number;
  dnsLookupTime?: number;
  redirectTime?: number;
  workerInitTime?: number;
  connectTime?: number;
  secureConnectTime?: number;
}

/**
 * Timings of the document, all relative to the time origin in ms
 */
export interface IPerfumeDocumentTiming {
  // the document is parsed, "defer" scripts are ready to be executed
  domInteractive: number;
  // the "DOMContentLoaded" event call time, the time when "defer" scripts
  // finished execution
  domContentLoaded: number;
  // "defer" scripts execution time
  domContentLoadedDuration: number;
  // the window "load" event call time
  windowLoad: number;
}

export type IPerfumeResourceTimingType = 'html' | 'css' | 'js' | 'img' | 'font';

export interface IPerfumeResourceTimingStat {
  // number of resources of the type
  count: number;
  // size of the resources transferred over the network, 0 for the resources
  // served from cache or cross-origin without the Timing-Allow-Origin header
  transferSize: number;
  // size of the resources as transferred, compressed
  encodedBodySize: number;
}

/**
 * Resource Timing of the page, grouped by the resource type
 */
export type IPerfumeResourceTiming = {
  [type in IPerfumeResourceTimingType]: IPerfumeResourceTimingStat;
};

export interface IPerfumeResourceCacheUsageStat {
  // number of the resources with a known size, the cached ones included
  count: number;
  // number of the resources served from cache, without a network request
  cachedCount: number;
  // size of the resources with a known size, as transferred, compressed
  size: number;
  // size of the resources served from cache: that much was not downloaded
  cachedSize: number;
}

/**
 * Cache usage by the resources of the page, grouped by the resource type
 * like the Resource Timing
 */
export type IPerfumeResourceCacheUsage = {
  [type in IPerfumeResourceTimingType]: IPerfumeResourceCacheUsageStat;
};

export type EffectiveConnectionType = '2g' | '3g' | '4g' | 'slow-2g' | 'lte';

export interface IPerfumeNetworkInformation {
  downlink?: number;
  effectiveType?: EffectiveConnectionType;
  onchange?: () => void;
  rtt?: number;
  saveData?: boolean;
}

export interface IPerfumeDataConsumption {
  beacon: number;
  css: number;
  fetch: number;
  img: number;
  other: number;
  script: number;
  total: number;
  xmlhttprequest: number;
}

export type IPerfumeData =
  | number
  | IPerfumeNavigationTiming
  | IPerfumeNetworkInformation
  | IPerfumeDocumentTiming
  | IPerfumeResourceTiming
  | IPerfumeResourceCacheUsage;

export type IVitalsScore = WebVitalsMetric['rating'] | null;

export type INavigationType = WebVitalsMetric['navigationType'];

export interface IVitalsThresholds {
  vitalsThresholds: [number, number];
}
export interface IOutlierThreshold {
  maxOutlierThreshold: number;
}

export enum IThresholdTier {
  instant = 'instant',
  quick = 'quick',
  moderate = 'moderate',
  slow = 'slow',
  unavoidable = 'unavoidable',
}

export type IStepsThresholdConfig = IVitalsThresholds & IOutlierThreshold;
export type IStepsThresholds = {
  [key in IThresholdTier]: IStepsThresholdConfig;
};

export type ISteps<Steps extends string> = {
  steps: Steps[];
} & Partial<IOutlierThreshold>;

export interface IStepMarks<Marks extends string> {
  marks: [Marks | 'launch', Marks];
}

export type IStepConfig<Marks extends string> = {
  threshold: IThresholdTier;
} & IStepMarks<Marks>;

export type IStepsConfig = Record<string, IStepConfig<string>>;
