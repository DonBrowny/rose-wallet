export const MMKV_KEYS = {
  APP: {
    ONBOARDING_COMPLETED: 'app.onboarding_completed',
    /** The getting-started card on Home was skipped, or closed when done. */
    GETTING_STARTED_SEEN: 'app.getting_started_seen',
    /** When "Show the tour again" was last tapped, in ms as a string: its tasks count from then on. */
    GETTING_STARTED_SEEN_AT: 'app.getting_started_seen_at',
    SMS_SECRET: 'app.sms_secret',
    /** The secret the stored messages are being encrypted with, until all of them are (sms-encryption-migration). */
    SMS_SECRET_PENDING: 'app.sms_secret_pending',
    /** The theme chosen in Settings, a ThemeName. Not set for System, the default: the app follows the phone. */
    THEME: 'app.theme',
  },
  BUDGET: {
    MONTHLY_BUDGET: 'budget.monthly_budget',
  },
  SMS: {
    LAST_READ_AT: 'sms.last_read_at',
    /** The start of a scan that has not finished adding its spends, in ms: the next one goes on as that scan. */
    UNFINISHED_SCAN_AT: 'sms.unfinished_scan_at',
    /**
     * The start of the last scan that added spends without asking, or linked messages to payments Rose already had, in
     * ms: what both are found by.
     */
    LAST_ADDING_SCAN_AT: 'sms.last_adding_scan_at',
    /**
     * LAST_READ_AT as it was before the scan that runs or ran last, in ms; not set before a first scan. A scan cut short
     * keeps the one of its first start.
     */
    READ_BEFORE_SCAN_AT: 'sms.read_before_scan_at',
    /** READ_BEFORE_SCAN_AT of the scan of LAST_ADDING_SCAN_AT: how late that scan was (#294, the line on its result). */
    LAST_ADDING_SCAN_READ_BEFORE: 'sms.last_adding_scan_read_before',
    BANNER_DISMISSED_AT: 'sms.banner_dismissed_at',
    BANNER_DISMISS_COUNT: 'sms.banner_dismiss_count',
    /** When Home's "Last scan was 5 days ago" was last put off with Not now, in ms. A scan clears it. */
    SCAN_DUE_DISMISSED_AT: 'sms.scan_due_dismissed_at',
    /** How many times it was put off since the last scan. A scan clears it. */
    SCAN_DUE_DISMISS_COUNT: 'sms.scan_due_dismiss_count',
  },
  SHARE: {
    /** When Rose last added or changed something for a shared image that nobody answered, in ms (untouched-sheet). */
    UNANSWERED_AT: 'share.unanswered_at',
    /** Shared payments that weren't saved after the sheet had gone, encrypted, until Rose has said so (unsaved-payments). */
    UNSAVED_PAYMENTS: 'share.unsaved_payments',
  },
  RECEIPTS: {
    /** The expense that the camera app was last opened for, by its id: the one of a photo that waits after a restart. */
    PHOTO_FOR: 'receipts.photo_for',
  },
  REMINDERS: {
    /** Whether Settings › Scan reminders is on (a boolean). Off until the user turns it on. */
    ON: 'reminders.on',
    /** Which reminders: a ScanReminderRhythm. "after-3-days" when not set. */
    RHYTHM: 'reminders.rhythm',
    /** The time of day, in minutes after midnight (21 × 60 for 9:00 PM, when not set). */
    TIME: 'reminders.time',
    /** Whether Scan reminders were ever turned on (a boolean): the result of a late scan then says nothing of them. */
    EVER_ON: 'reminders.ever_on',
    /**
     * The scans whose result said that reminders exist, by the start of each (LAST_ADDING_SCAN_AT), as JSON: three at
     * most.
     */
    OFFERED_FOR: 'reminders.offered_for',
  },
  PATTERNS: {
    /** Up to when messages were read for message formats, in ms. */
    LAST_SCANNED_AT: 'patterns.last_scanned_at',
    /** The version of the rules the stored messages were last linked to their formats by (FORMAT_LINK_RULES). */
    LINK_RULES: 'patterns.link_rules',
    /** The formats the held-back messages were last checked against (releaseHeldBack, #279): a hash. */
    HELD_BACK_CHECKED: 'patterns.held_back_checked',
    /** By draft name: how many messages a draft without a place for the merchant had when it was last drafted again (#277). */
    REDRAFT_TRIED: 'patterns.redraft_tried',
    // V2: samples stored as ReviewTxn (flat sms fields); V1 held the legacy Transaction shape.
    DISCOVERY_SAMPLES_V2: 'patterns.discovery_samples_v2',
  },
} as const
