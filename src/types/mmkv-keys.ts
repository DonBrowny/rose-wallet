export const MMKV_KEYS = {
  APP: {
    ONBOARDING_COMPLETED: 'app.onboarding_completed',
    GETTING_STARTED_SEEN: 'app.getting_started_seen',
    GETTING_STARTED_SEEN_AT: 'app.getting_started_seen_at',
    SMS_SECRET: 'app.sms_secret',
  },
  BUDGET: {
    MONTHLY_BUDGET: 'budget.monthly_budget',
  },
  SMS: {
    LAST_READ_AT: 'sms.last_read_at',
    BANNER_DISMISSED_AT: 'sms.banner_dismissed_at',
    BANNER_DISMISS_COUNT: 'sms.banner_dismiss_count',
  },
  PATTERNS: {
    IS_PATTERN_DISCOVERY_COMPLETED: 'patterns.is_pattern_discovery_completed',
    /** Up to when messages were read for message formats, in ms. */
    LAST_SCANNED_AT: 'patterns.last_scanned_at',
    // V2: samples stored as ReviewTxn (flat sms fields); V1 held the legacy Transaction shape.
    DISCOVERY_SAMPLES_V2: 'patterns.discovery_samples_v2',
    PATTERN_GUIDE_SEEN: 'patterns.pattern_guide_seen',
    REVIEW_GUIDE_SEEN: 'patterns.review_guide_seen',
  },
} as const

// Type for all MMKV keys
export type MMKVKey = (typeof MMKV_KEYS)[keyof typeof MMKV_KEYS][keyof (typeof MMKV_KEYS)[keyof typeof MMKV_KEYS]]
