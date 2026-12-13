// Kid-safe ad wrapper. Only full-screen ads between songs, never during play,
// and only when ADS_CONFIG.enabled is true and we are running inside the Android app.
import { Capacitor } from '@capacitor/core';
import { ADS_CONFIG } from './ads.config';

let ready = false;
let prepared = false;
let lastShown = 0;
let finishedSinceAd = 0;
type AdMobModule = typeof import('@capacitor-community/admob');
let mod: AdMobModule | null = null;

export async function initAds() {
  if (!ADS_CONFIG.enabled || !Capacitor.isNativePlatform()) return;
  try {
    mod = await import('@capacitor-community/admob');
    await mod.AdMob.initialize({
      initializeForTesting: ADS_CONFIG.testing,
      // COPPA + Google Play Families: treat every user as a child.
      tagForChildDirectedTreatment: true,
      tagForUnderAgeOfConsent: true,
      maxAdContentRating: mod.MaxAdContentRating.General,
    });
    ready = true;
    prepare();
  } catch (e) {
    console.warn('Ads disabled:', e);
  }
}

async function prepare() {
  if (!ready || !mod || prepared) return;
  try {
    await mod.AdMob.prepareInterstitial({
      adId: ADS_CONFIG.interstitialId,
      isTesting: ADS_CONFIG.testing,
      npa: true, // non-personalized ads only
      immersiveMode: true,
    });
    prepared = true;
  } catch (e) {
    console.warn('Ad not loaded', e);
  }
}

/** Call when a song is finished. May show an ad (resolves when it is closed). */
export async function maybeShowAdAfterLevel(): Promise<void> {
  finishedSinceAd++;
  if (!ready || !mod || !prepared) return;
  const now = Date.now() / 1000;
  if (finishedSinceAd < ADS_CONFIG.everyNthLevel) return;
  if (now - lastShown < ADS_CONFIG.minSecondsBetweenAds) return;
  try {
    prepared = false;
    await mod.AdMob.showInterstitial();
    lastShown = now;
    finishedSinceAd = 0;
  } catch (e) {
    console.warn('Ad failed to show', e);
  } finally {
    prepare();
  }
}
