# Changelog

## Unreleased

- Docs: Capacitor 9.2 has its own Device Posture and Viewport Segments polyfill. The README and docs say what this plugin adds to it, and to set `displayFeatures.polyfill` to `false` when using `installFoldablePolyfill()`.

## 9.2.1 (2026-12-30)

- `installFoldablePolyfill({ ionicKeyboard: true })` lets `keyboardDidShow` and `ionKeyboardDidShow` through while a text field is focused, so Ionic Angular's `Platform.keyboardDidShow` and window listeners work again. Only `keyboardWillShow`, which Ionic's tab bar listens to, is always stopped, along with the show events a fold sends with nothing focused (#43, #47).

## 9.2.0 (2026-12-25)

- `installFoldablePolyfill()`: the `--fold-*` band is clipped to the viewport. On Android the hinge comes in window coordinates, so a vertical fold read `--fold-top: -28px` and a `--fold-height` taller than the viewport; they now read `0px` and the viewport height. `getFoldState().hingeBounds` is unchanged (#46).
- `ionic-tabs.css`: with the side pill, the safe-area inset is added to `.ion-padding`, `.ion-padding-horizontal` and `.ion-padding-start`/`-end` on `ion-content` instead of replacing it, so a padded page keeps its 16px, and an `ion-footer` without a toolbar gets the same inset so full-width footer buttons no longer run under the bar strip (#44).
- Docs: `ionicKeyboard: true` says in the API docs, `iphone-duo.md` and the skill that it stops `keyboardWillShow`, `keyboardDidShow` and `ionKeyboardDidShow` for the whole app, Ionic Angular's `Platform.keyboardDidShow` included, and shows how to listen through `@capacitor/keyboard` instead (#43, #47).
- Docs: the README and the docs site say under the install table that Capacitor 8 and 7 apps need the `latest-8` or `latest-7` tag, since a plain `npm install` gets the Capacitor 9 line without an error (#42).
- New optional `ionic-overlays.css` keeps Ionic's centred overlays out of the fold: with a vertical fold, alerts, loading indicators, action sheets and card modals (from 768 x 600 up) go in the half where reading starts, mirrored in right-to-left layouts; with a horizontal fold, alerts and loading indicators go above it and action sheets below it (#45).

## 9.1.1 (2026-12-04)

- `installFoldablePolyfill()`: a failed install also removes the classes and CSS variables it already set on `<html>`, so a retry starts clean.
- Android: a second `startRearDisplay()` or `startDualScreen()` while one is pending rejects instead of starting twice, so a stop during the start always takes effect.
- Examples: a late first reply no longer overwrites a newer event in the demos and the example app.
- Releases: a failed `dist-tags.latest` lookup fails the publish instead of falling back to `latest`, and a release needs a dated `## <version> (YYYY-MM-DD)` heading.
- Build: `npm run build` restores `docs/api.md` when docgen fails on Windows too.

## 9.1.0 (2026-12-04)

- **iOS: `activeDisplay` comes from the screen the app is on.** It read `outer` whenever iOS reported no fold region, so on an iPhone Duo where `getReservedRegions()` comes back empty (#33) the open phone counted as closed and `installFoldablePolyfill()` dropped the fold. It now goes by the size of the current screen, and only falls back to the fold region and the hinge when the view has no window.
- **`installFoldablePolyfill()`: the side tab bar clears the outer display's camera again.** Since 8.4.1 the polyfill ignored the whole fold on the outer display, `cameraBounds` included, so `--vertical-tab-bar-bottom` stayed at 24px and the camera covered the last tab of a vertical `ion-tab-bar` in landscape. The camera bounds now apply on both displays.
- **A whole-repository audit for bugs that hide in state.** Every file was read for implicit state machines, in the way Tobi Lütke describes: list the machines, model the risky ones in TLA+, and check the model against the code. The models were checked with [everystate](https://github.com/mattzcarey/everystate) by @mattzcarey, and most fixes below come with a test that failed before it. The native Android and iOS changes could not be built or run here. No API changes.
  - **`installFoldablePolyfill()` can be retried after it fails.** A failed install (for example the bridge not ready yet) was remembered forever and left its listeners behind. It now removes them and the next call starts over.
  - **`installFoldablePolyfill({ ionicKeyboard: true })` works after a plain call.** The option was dropped when the polyfill was already installed. It now takes over the keyboard once, whichever call asks first.
  - The polyfill ignores its first fold state or bar placement reply when a change event already arrived, so a late reply can no longer undo a newer state.
  - **`ionic-tabs-ios26.css`: the opaque bar under reduced transparency, increased contrast and forced colours now applies to the horizontal pill too.** The override lost to the pill's own rules, so only the side pill got it.
  - `ionic-tabs.css`: in right-to-left layouts the content next to the side pill is padded by the safe-area inset on the correct side.
  - **Android: `foldingChange` no longer fires a spurious `true`, then `false`, when a listener is added or the app resumes without hinge motion.**
  - Android: `foldStateChange` and `displayModeChange` no longer repeat an unchanged value when the app resumes.
  - Android: `stopRearDisplay()` and `stopDualScreen()` take effect when called while the start is still pending, and a rejected duplicate start no longer drops the live session.
  - Android: `getHingeAngle()` and `hingeAngleChange` include `status: null`, matching the typings and the other platforms.
  - Android: `getDisplayModes()` followed by `startRearDisplay()` or `startDualScreen()` no longer rejects right after reporting `available`.
  - Android: `getFoldState()` no longer caches `flat` after a timeout, and same-origin URL checks ignore case and default ports.
  - iOS: `getBarPlacement()` catching up on a late bar move now also emits `layoutChange`.
  - iOS: `sizeClassChange` is re-checked 0.3s after a rotation or trait change, so a late layout no longer leaves JS on the old size class.
  - iOS: no spurious `sizeClassChange` on the first orientation notification on iOS 16, and `getSizeClass()` starts change observation.
  - iOS: `setVerticalBarBehavior()` resolves `applied: false` unless the iOS 27.1 update actually ran (iOS before 27.1, builds with an older SDK, Mac Catalyst).
  - iOS: `getFoldState()` and `getReservedRegions()` use the same fold check, so `cameraBounds` is reported on iPhone Duo before the first hinge update.
  - Releases: a failed publish to one registry can be finished by re-running the job, and a version already on a registry is skipped.
  - Releases: patches for older majors are tagged `latest-<major>` instead of taking `latest`, and a release fails if `CHANGELOG.md` has no entry for its version.
  - Build: `npm run build` restores `docs/api.md` even when docgen fails, and the package test checks every entry point against the real tarball.
  - Build: pull requests now run ESLint, Prettier and the web build and tests.
  - Docs site: the support popup counts a view once however it is dismissed, the copy button stays in view while a code block scrolls and says "Copy failed" when the clipboard is unavailable, and the saved theme is applied before first paint.
  - Docs: Android API 26+ and iOS 16+ in the README, store review notes and home page, and the npm tags are `latest-8` and `latest-7`.
  - Docs: the iPhone Duo guide no longer says an older Xcode reports no fold, and describes how the fold state, `activeDisplay` and `cameraBounds` are derived from the hinge angle. It also notes the one unscoped rule in `ionic-tabs.css`, that the keyboard take-over blocks every window listener for the show events, and that `layoutChange` can fire more than once per fold.
  - Docs: the skill's install section lists the npm tag for each Capacitor major, `installFoldablePolyfill()` is documented as called once with every option, the hinge-avoidance example handles vertical hinges, and `startRearDisplay()` and the Android hinge sensor are described as they behave.
  - Examples: leaving a demo before its listener registered no longer leaves the listener (and the Android hinge sensor) running, the reserved regions demo no longer draws boxes after you leave it, and the demos subscribe before they read.
  - Examples: the vertical bars toggle keeps its state when you leave and come back, and one failed call at start-up no longer leaves the app blank or skips the other listeners and buttons.
  - Examples: the example app's event and submitted lists keep the last 50 entries, and its Android instrumented test checks the real application id. The READMEs say to build the plugin at the repo root first, and to add the Android platform before running on Android.

## 9.0.1 (2026-11-30)

- Docs: the README on npm now shows the sponsors section, and Capacitor 8 apps install 8.x with `npm install @erkamyaman/capacitor-foldable@latest-8`.
- Android: builds with Gradle 9.9.3 and the Android Gradle Plugin 9.5.3 (#34).
- No code changes.

## 9.0.0 (2026-11-30)

- **Capacitor 9.** This release targets Capacitor 9.0.0 and is now `latest` on npm. Built and tested against 9.0.0 on web, Android and iOS, and checked in the iPhone Duo simulator open, half open, closed and in portrait.
- Requirements: iOS 16+, Android minSdk 26, compileSdk 37, AGP 9.
- Includes everything up to 8.5.5, including the `getReservedRegions()` fix from #33.
- No API changes from 8.x. Keeping the bars horizontal on Capacitor 9 is set up in `CapacitorView.swift`, see the [iPhone Duo guide](https://erkamyaman.github.io/capacitor-foldable/iphone-duo.html#keep-bars-horizontal).
- Capacitor 8 apps stay on 8.x: `npm install @erkamyaman/capacitor-foldable@latest-8`.

## 8.5.5 (2026-11-30)

- **iOS: `getReservedRegions()` and `getFoldState()` no longer get stuck on an empty fold while iOS reports one.** The plugin decided whether the device had a fold from the view it set up at launch. If that setup missed the view, every call read as a phone without a fold until the app restarted. It now checks the view on each call, and sets itself up on the first call if launch missed it. Thanks @craigstanton for the report (#33).
- iOS: on iPhone Duo, `getReservedRegions()` always returns what iOS reports, including the camera regions when there is no fold. Other iPhones still return none.

## 8.5.4 (2026-11-23)

- Docs: the README and docs now show Ionic tabs on iPhone Duo before and after the plugin in a real mail app, open and closed.
- No code changes.

## 8.5.3 (2026-11-17)

- **New agent skill: `iphone-duo-capacitor-optimized`.** It audits a Capacitor or Ionic app against what Apple calls [optimized for iPhone Duo](https://developer.apple.com/iphone-duo/prepare/): the iOS 27.1 SDK locally and in CI, layout that survives resizing, bars on the vertical edge, and every pose in the simulator. Fixes go through the `capacitor-foldable` skill. Ships in the package under `skills/`, or `npx skills add erkamyaman/iphone-duo-capacitor-skills@iphone-duo-capacitor-optimized`.
- Docs: what apps built with older SDKs look like on iPhone Duo now matches Apple's wording.
- No code changes.

## 8.5.2 (2026-11-16)

- **Node ESM: `import '@erkamyaman/capacitor-foldable'` no longer throws `ERR_MODULE_NOT_FOUND`.** Since 8.4.0 the package's `exports` map points ESM imports at `dist/esm/`, whose files imported each other without `.js` extensions. Bundlers resolved them, but Node did not, so SSR, prerendering and `node --test` failed. App builds were not affected. Thanks @trackoor for the report (#30).

## 8.5.1 (2026-11-05)

- **iOS: `isDeviceFoldable()` no longer reads `false` on iPhone Duo during startup.** The check relied on the first hinge update, which arrives a few hundred milliseconds after the plugin loads. iPhone Duo is now recognized by its model straight away. A foldable iPhone model this plugin doesn't recognize can still read `false` until that first update.

## 8.5.0 (2026-11-04)

- **New `layoutChange` event.** It fires once after a fold or rotation settles, when bar placement or reserved regions changed, with `{ placement, regions }`. Use it for layout that depends on both: `barPlacementChange` misses folds that keep the same placement, and `foldStateChange` can fire before placement settles. Only fires on iOS 27.1 or later. Existing events are unchanged.

## 8.4.5 (2026-11-03)

- **iOS: fold state now updates when reserved regions arrive late.** UIKit can report no reserved regions for a moment after launch, and nothing told the plugin when they appeared. It now watches them, so `foldStateChange` fires when they change.
- Fixed links to Capacitor Native UI and rdlabo's theme, which moved to the `webview-native-ui` organization. The old Native UI links returned 404.
- Docs site: sitemap, canonical URLs and a description for each page.

## 8.4.4 (2026-10-30)

- Docs only, no code changes. The npm page's Homepage link now goes to the [documentation site](https://erkamyaman.github.io/capacitor-foldable/), and the README links to the API, the iPhone Duo guide and the Hinge Guess demo again.

## 8.4.3 (2026-10-29)

- Docs only, no code changes. The npm page now shows the versions table with each Capacitor version's npm tag (`latest` for 8, `latest-7` for 7, `next` for the Capacitor 9 beta).

## 8.4.2 (2026-10-27)

- **`barPlacementChange` no longer reports a missing bar mid-fold.** Every move between displays first fired `{ verticalBarEdge: null, inset: 0 }`, read before the layout had settled, and the real edge only followed if UIKit sent a second trait callback. A side rail built from it could flicker, or lose its spacing, as [RecipeSage](https://github.com/julianpoy/RecipeSage) found. The placement is now read once the switch has settled (0.25 s, then a check at 0.8 s), so real changes arrive about a quarter second after the system reports them.
- When `getBarPlacement()` returns something other than the last event, the settled value is sent again, so a read taken mid-switch is always corrected.

## 8.4.1 (2026-10-11)

- **Fix: the viewport segments could go stale after the app moved between displays.** The web view can report the previous window size for a while after a Duo opens or closes, with no resize event to follow, so the fold was measured against the wrong viewport: the crease at x 456 sits outside a 466 point cover display, which read as no fold at all. The fold is now ignored while the app is on the outer display, since that geometry belongs to the inner one, and a `ResizeObserver` on `<html>` plus a `visibilitychange` listener re-measure when the window really changes.

## 8.4.0 (2026-10-01)

- **The fold now works on an app built with Xcode 27.0.** The hinge and reserved-region APIs arrived in the 27.1 SDK, so a build made with an older Xcode had the code compiled out entirely and reported no fold at all, even running on iPhone Duo. Those builds now reach the same APIs through the Objective-C runtime, so `isDeviceFoldable()`, the fold state and the hinge angle work without waiting for Xcode 27.1. Verified on the Duo simulator: an Xcode 27.0 build tracked the hinge live from 0 to 180 degrees. A build made with 27.1 or later keeps the typed path and is untouched.
- The package declares an `exports` map, so `@erkamyaman/capacitor-foldable` and its two stylesheets resolve the same way under Node, bundlers and TypeScript.

## 8.3.3 (2026-09-27)

- **`getBarPlacement()` reports the bar's width.** The new `inset` is how many points the vertical bar takes on its edge, measured rather than assumed, and `barPlacementChange` fires when it moves. Asked for by [ionic-theme-ios27](https://github.com/rdlabo-dev/ionic-theme-ios27), which needs the real width to reserve space: today it is 84 points on iPhone Duo, but that is not a number to hard-code. `0` where no bar is reported.

## 8.3.2 (2026-09-27)

- **Bar placement on an older Xcode.** `getBarPlacement()` reported no edge whenever the app was built against an SDK without the `verticalBarEdge` trait, even though iPhone Duo still moved the bars. The edge is now inferred from the deep safe-area inset the bar leaves (over 70 points, where an ordinary iPhone stays under it), in the reading direction. Apps built with Xcode 27.1 or later keep reading the trait and are unaffected.
- **Ionic tabs, right-to-left:** the side pill was placed with `left` and `right`, so in Arabic or Hebrew it sat on the opposite side from the native bar. It now uses `inset-inline-start` and `inset-inline-end`, which follow the reading direction the same way the reported edge does.

## 8.3.1 (2026-09-23)

- **Dual screen only loads pages from your own app.** The second web view shares the app's cookies and storage, and it previously took any URL: anything with a scheme went straight to `loadUrl`, and a protocol-relative `//host/page` slipped through the relative branch onto another origin. `startDualScreen()` now rejects anything that is not a page of your app or a `data:` URL you built, and the view refuses to navigate off your origin afterwards. If you were passing a remote URL, it will now be rejected: serve that page from your own build instead.
- The cover page's web view is destroyed when dual screen stops, so its timers and connections stop with it.
- **Ionic tabs, accessibility:** the side pill's buttons were 41px wide, under Apple's 44pt and Material's 48dp minimum, and the labels were hidden with `display: none`, which took every tab's name out of the accessibility tree. The buttons now meet both minimums and the labels are hidden visually but kept for VoiceOver and TalkBack. Both stylesheets also drop the blur under reduced transparency, increased contrast and forced colours.
- Docs: a `data:` page has an opaque origin and cannot read the app's storage, `encodeURIComponent` is not HTML escaping, the Capacitor 7 route closes when Apple requires the iOS 27 SDK in April 2027, and the store-review notes no longer promise more than a dependency can.
- The skill gains an accessibility section, the right-to-left arm its layouts needed, and Apple's ordering rules for the side bar.

## 8.3.0 (2026-09-23)

- **Privacy manifest.** The plugin ships a `PrivacyInfo.xcprivacy` declaring no tracking, no collected data and no required-reason APIs, wired into both the Swift package and the podspec. It gives review nothing to object to, and the declaration now shows up in your app's privacy report.
- **A skill for coding agents** in [`skills/`](skills/capacitor-foldable), also published with the package: laying out around the crease, the API, Ionic specifics, iPhone Duo, Android foldables and how to test on both. Beta, and built from the plugin's own source and measurements.
- Docs: what the vertical bar opt-out is for, since Apple asks you not to override bar placement; how the side bar arrives as `safe-area-inset-right` (84 points) and moves to the top (82) when you disable it; that a flat foldable's fold region is reported inactive, so reading it natively needs `options: .includeInactive`; and that `ionic-tabs.css` keeps one deliberately unscoped rule.
- Examples: the even-columns demo lines its gutter up with the crease properly, and no longer lets tiles land in the fold column from the second row down.

## 8.2.0 (2026-09-20)

- **Fix, iPhone Duo:** the fold state follows the hinge angle when UIKit's hinge status disagrees with it ([#7](https://github.com/erkamyaman/capacitor-foldable/issues/7)). The status updates lazily, so the plugin could report `flat` at 60 degrees, `half-opened` at 170, or no fold at all while the phone was open.
- **Fix:** the polyfill measures the window again after a fold, so segments and CSS variables are right even when the web view reports the previous size for a moment ([#5](https://github.com/erkamyaman/capacitor-foldable/issues/5)).
- **`setVerticalBarBehavior()`:** keep bars horizontal on iPhone Duo, or hand them back to the system, from JavaScript. The plugin ships `FoldableBridgeViewController` for it, which replaces the hand-written view controller subclass the guide used to ask for.
- **`getReservedRegions()`:** every region the system reserves on the current display, with its kind, whether it is active and the margins to keep clear. On iPhone Duo that is the fold, the vertical status bar strip and the under-display camera.
- **`hingeMargins`** on `getFoldState()` and `--fold-margin-*` in the polyfill: the space to keep clear around the crease (20 points each side on iPhone Duo), so layouts can tell the crease from the keep-clear band.
- **`getHingeAngle()`** also returns the system's hinge `status`.
- `cameraBounds` is documented properly: on iPhone Duo it lists all active occlusions, which includes the vertical status bar strip, not only cameras.
- **New `examples` app:** a catalogue of one-file demos, one per API, that lays itself out as two pages around the crease on iPhone Duo. The README also links [Hinge Guess](https://github.com/erkamyaman/hinge-guess), a game built on the plugin.
- **`foldingChange`:** a new event that reports `{ folding: true }` as soon as the hinge starts moving and `{ folding: false }` half a second after it stops, so apps can pause animations or heavy work while the screen is in motion. The polyfill also puts a `folding` class on `<html>`. Android foldables with a hinge sensor, and iPhone Duo on iOS 27.1 or later.

## 8.1.1 (2026-09-20)

- `ionic-tabs.css` leaves a hidden tab bar hidden. It used to re-show `ion-tab-bar[hidden]`, which left an HTML tab bar showing through apps that replace it with a native one.
- Docs: in Angular the stylesheet goes in `global.scss`, since Angular rejects a CSS import from TypeScript.

## 8.1.0 (2026-09-20)

- **Fold position in CSS:** the polyfill sets `--fold-left`, `--fold-top`, `--fold-width` and `--fold-height`, and a `fold-vertical` or `fold-horizontal` class on `<html>`, whenever the device reports a fold, flat or half-open. Layouts can split along the fold without JavaScript ([#3](https://github.com/erkamyaman/capacitor-foldable/issues/3)).
- **Fix, iPhone Duo:** `activeDisplay` comes from the fold region instead of the hinge, so it stays right when the app is still on the outer display with the hinge open.
- **Fix, iPhone Duo:** the fold state is checked again after the app moves between displays, not only after hinge moves, so it no longer reports the previous display.

## 8.0.4 (2026-09-19)

- Published from GitHub Actions through npm Trusted Publishing, with provenance. No code changes.

## 8.0.3 (2026-09-19)

- README: Ionic tabs before and after screenshots, and a Sponsor badge. No code changes.

## 8.0.2 (2026-09-19)

- **Ionic tabs on iPhone Duo:** `ionic-tabs.css` turns `ion-tabs` into a floating pill on the side, where native tab bars go, and moves it above the camera when needed. It only applies where iPhone Duo puts bars on the side. `ionic-tabs-ios26.css` optionally gives the horizontal bar iOS 26's floating style on every iPhone.
- **`installFoldablePolyfill({ ionicKeyboard: true })`** stops Ionic's tab bar from disappearing on iPhone Duo, which sends a keyboard event on every fold. Off by default.
- The polyfill sets `--vertical-tab-bar-bottom` on `<html>`.
- More npm keywords.

## 8.0.1 (2026-09-19)

- README: screenshots of iPhone Duo closed, in book and fully open, and of Pixel Fold in tabletop and book.

## 8.0.0 (2026-09-19)

The first release for Capacitor 8. It has the same features as 7.0.0. iPhone Duo support needs Capacitor 8.5 or later, which adopts the scene lifecycle iOS 27 requires.

## 7.0.0 (2026-09-19)

The first release, for Capacitor 7.

### Features

- **Fold state:** `getFoldState()` and `foldStateChange` report the posture (`flat`, `tabletop` or `book`), the hinge's position and orientation, whether the fold splits the screen, and front camera areas.
- **Hinge angle:** `getHingeAngle()` and `hingeAngleChange`, in degrees.
- **Size classes:** `getSizeClass()` and `sizeClassChange`, with Apple's compact/regular and Material's window width and height classes.
- **Bar placement:** `getBarPlacement()` and `barPlacementChange` report where iPhone Duo moves tab bars and toolbars, so an HTML tab bar can follow.
- **Android display modes:** `startRearDisplay()` moves the app to the outer display, and `startDualScreen()` shows a second page there.
- **Web standards:** `installFoldablePolyfill()` fills in the Device Posture and Viewport Segments APIs, which Android WebView and Safari don't provide, and mirrors their CSS features as classes and variables on `<html>`.

### Platforms

- **Android:** API 23 and later. Tested on Galaxy Z Flip8, Z Fold8 and Z Fold8 Ultra (Android 17), and on Pixel foldable emulators (Android 16 and 17).
- **iOS:** 14 and later. Size classes work everywhere. Fold state, hinge angle and bar placement work on iPhone Duo when the app is built with Xcode 27.1 or later and runs on iOS 27.1 or later. Capacitor 7 apps can't use this: built with Xcode 27 they crash at launch, because iOS 27 requires the scene lifecycle that only Capacitor 8.5 and later adopt.
- **Web:** reports an unfolded device.

### Beta: iPhone Duo

iPhone Duo support is built against the Xcode 27.1 beta and tested in its iPhone Duo simulator in every pose. It hasn't run on a real iPhone Duo, which ships on October 23, 2026, and Apple can still change the APIs before then.
