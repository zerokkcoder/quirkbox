export type AnalyticsEvent = {
  name: string;
  metadata?: Record<string, string | number | boolean>;
};

// T11: discard legacy events. Their metadata is not approved for collection.
export function trackEvent(event: AnalyticsEvent) {
  void event;
  return;
}
