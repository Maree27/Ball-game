# Bouncy Buddy 🐣

_by Xeon Technologies_

A gentle, bright tile-hopping music game for little kids (ages 3+), built for Android.

A round buddy hops forward one tile per beat. Slide a finger left or right to steer. Every tile you land on plays the next note of the song, so the child "plays" the tune by hopping. Missing a tile is never a game over: a fluffy cloud catches the buddy and the song keeps going. Every finished song earns at least one star.

Everything is original: the name, the five buddies (Sunny, Ribbit, Berry, Mochi, Cocoa), the four songs (Sunny Meadow, Candy Clouds, Bubble Bay, Sleepy Stars), the art (drawn in code) and all sounds and music (synthesized live, no audio files).

## Features

- 4 worlds, each with its own original song, colors and scenery
- Big, simple controls: slide anywhere on the screen
- Gentle steering help when the buddy is close to a tile
- Gems on tiles unlock new buddies
- No fail state, no timers, no text needed to play
- Grown-ups area behind a parent gate (sound settings, privacy policy, reset)
- Pauses automatically when the app goes to the background
- Kid-safe ad hooks (off by default), see below

## Tech

- TypeScript + HTML5 Canvas, bundled with Vite
- Wrapped as a native Android app with [Capacitor](https://capacitorjs.com/)
- Ads through [`@capacitor-community/admob`](https://github.com/capacitor-community/admob) (Google AdMob)

## Run it

```bash
npm install
npm run dev          # play in a desktop browser (use the mouse to drag)
```

Build the Android app (needs Node 24, JDK 21 and Android Studio / Android SDK):

```bash
npm run android:sync # builds the game and copies it into android/
npm run android:open # opens Android Studio, press Run
```

Every push also builds a debug APK on GitHub Actions (**Actions → Build Android APK → Artifacts**). You can install that APK on a phone to try the game.

## Ads & Google Play Families policy (read before publishing)

Because this game is for children under 13, Google Play's **Families policy** applies. The code is already set up for it:

- Every ad request is tagged **child-directed** (`tagForChildDirectedTreatment`) and **under age of consent**.
- Only **non-personalized** ads (`npa: true`) with max content rating **G**.
- The Advertising ID permission is **removed** from the app (`AndroidManifest.xml`).
- Ads only show **between songs** (after every 2nd finished song, at most once every 3 minutes), never during play. No banners, no rewarded ads.
- Ads are **off** until you turn them on.

What you need to do:

1. **AdMob account**: create one at <https://admob.google.com>, add an Android app, and create one **Interstitial** ad unit. In the app's AdMob settings, mark it as **child-directed** / designed for families.
2. Put your IDs in:
   - `android/app/src/main/res/values/strings.xml` → `admob_app_id` (App ID, contains `~`)
   - `src/ads.config.ts` → `interstitialId` (ad unit ID, contains `/`)
3. In `src/ads.config.ts` set `enabled: true`. Keep `testing: true` while you test; set it to `false` only for the Play Store release build. Never click your own real ads.
4. **Privacy policy**: required for apps for kids. Host one (a template is in [`docs/privacy-policy.md`](docs/privacy-policy.md)) and put its URL in `src/app.config.ts`.
5. **Google Play Console** ($25 one-time developer account):
   - Target audience: choose the age groups (e.g. "5 and under", "6–8"). This opts the app into the Families policy.
   - Fill the Data safety form (the app itself collects nothing; declare what the AdMob SDK collects for child-directed traffic).
   - Answer "Contains ads: Yes".
   - Content rating questionnaire (IARC).
6. **App ID**: the package name is `com.xeontechnologies.bouncybuddy` (in `capacitor.config.json` and `android/app/build.gradle`). Change it before your first upload if you want a different one; it can't change later.
7. **Release build**: create an upload key in Android Studio (**Build → Generate Signed Bundle**) and upload the `.aab` to Play Console. Keep the keystore safe and never commit it.

## Project layout

```
src/
  main.ts        menus, screens, parent gate
  game.ts        the hopping game (rendering, input, scoring)
  songs.ts       the four original songs and world themes
  audio.ts       synthesizer for music and sound effects
  buddies.ts     the buddy characters (drawn in code)
  ads.ts         kid-safe AdMob wrapper
  ads.config.ts  ad switches and IDs   <- edit this
  app.config.ts  privacy policy URL    <- edit this
android/         native Android project (Capacitor)
assets/          source images for the app icon and splash screen
```

To add a song, add an entry to `SONGS` in `src/songs.ts`: one note per beat and one chord per 4 beats.
