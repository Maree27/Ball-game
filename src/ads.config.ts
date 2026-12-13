// ============================================================================
//  ADS CONFIGURATION  (read README.md "Ads & Google Play Families policy")
// ============================================================================
// Ads are OFF until you set `enabled: true` and put in your own AdMob IDs.
// While `testing` is true, Google test ads are shown (safe to click).
// This game targets children, so every request is tagged child-directed,
// non-personalized and limited to "G" content. Do not remove those flags.
// ============================================================================

export const ADS_CONFIG = {
  /** Master switch. Leave false until your AdMob + Play Console setup is done. */
  enabled: false,

  /** true = Google test ads. Set false only for the real Play Store release. */
  testing: true,

  /** Your AdMob interstitial ad unit ID (AdMob > Apps > Ad units). */
  interstitialId: 'ca-app-pub-3940256099942544/1033173712', // Google's public test unit

  /** Show a full-screen ad after every N finished songs (never during play). */
  everyNthLevel: 2,

  /** Never show two ads closer together than this (seconds). */
  minSecondsBetweenAds: 180,
};

// The AdMob *App ID* is not set here: it lives in
// android/app/src/main/res/values/strings.xml  (admob_app_id).
