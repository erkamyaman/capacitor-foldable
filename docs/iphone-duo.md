---
description: "How Capacitor Foldable supports iPhone Duo on iOS 27.1: fold state, hinge angle, bar placement, what each pose reports, and how the Xcode you build with changes the window."
---

# iPhone Duo support for Capacitor apps

iPhone Duo support for Capacitor apps uses the iOS 27.1 APIs. The fold is reported when the app uses Capacitor 8.5 or later and runs on iOS 27.1 or later, whichever Xcode builds it: against the 27.1 SDK the plugin uses the typed APIs, and against an older one it reaches the same APIs through the Objective-C runtime. The SDK you build with decides how much of the display the app gets, see [below](#how-much-of-the-screen-your-app-gets). Capacitor 7 apps must stay on Xcode 26: iOS 27 requires the scene lifecycle, which only Capacitor 8.5 and later adopt, so a Capacitor 7 app built with Xcode 27 crashes at launch.

Apple says apps submitted from April 2027 must include iPhone Duo screenshots, so fold support shows up on your product page. See [Store review](store-review.md).

- `getFoldState()` and `window.viewport.segments` come from the fold's reserved region. The fold is a 40-point band in the middle of the inner display: split around it while half-open, one segment while fully open.
- Half-open and fully open follow the hinge angle whenever it is known: 20 to 160 degrees is half-open, and below 20 the fold is dropped. The hinge status is only the fallback when there is no angle, so `foldStateChange` fires as soon as the hinge moves.
- `getHingeAngle()` and `hingeAngleChange` come from the hinge. UIKit reports the angle in radians, and the plugin converts it to degrees to match Android: 0 closed, 180 fully open.
- `activeDisplay` (inner or outer) comes from the size of the screen the app is on, so it stays right even when iOS reports no regions; without a window it falls back to the fold region and the hinge. `cameraBounds` lists every active occlusion region, which includes the strip for the vertical status bar as well as a camera in use.
- **Bar placement.** On iPhone Duo, native tab bars and toolbars move to the side of the display, but HTML tab bars stay where they are. `getBarPlacement()` reports `{ verticalBarEdge: 'leading' | 'trailing' | null, inset: number }`, with a `barPlacementChange` event and a `vertical-bars-leading` / `vertical-bars-trailing` class on `<html>`, so your tab bar can move to the side too. It reports `null` on Android. For layout that depends on both placement and reserved regions, `layoutChange` fires after a fold or rotation settles, and can fire more than once for one fold while placement settles, so treat each event as the latest layout.

## What the plugin reports

Measured in the iPhone Duo simulator from Xcode 27.1 beta:

| Pose | `state` · `posture` | Window | Size class | Hinge | Bars |
| --- | --- | --- | --- | --- | --- |
| Closed | flat · flat, outer display | 466 × 678 (678 × 466 sideways) | compact width | 0° | vertical, on the side away from the camera |
| Fully open | flat · flat | 951 × 669 (669 × 951 upright) | regular | 180° | vertical in landscape, horizontal upright |
| Half-open, held sideways | half-opened · book | 951 × 669, split 456 \| 455 | regular | about 128° | vertical |
| Half-open, held upright | half-opened · tabletop | 669 × 951, split 456 over 455 | regular | about 128° | horizontal |

## How much of the screen your app gets

iPhone Duo treats an app by the SDK it was built with ([Apple](https://developer.apple.com/iphone-duo/prepare/)): apps built with the iOS 26 SDK or earlier sit centered on the inner display with empty space around them, apps built with the iOS 27 SDK fill most of the inner display but still leave a gap by the status bar, and apps built with the iOS 27.1 SDK or later get the whole display, which Apple calls optimized for iPhone Duo. So `npx cap sync ios` with Xcode 27.1 matters as much as the code in this plugin.

Apple also requires every app and game uploaded to App Store Connect from [April 2027](https://developer.apple.com/news/?id=k1mtkt1k) to be built with the iOS 27 SDK or later, so every app meets the second tier by then whether or not it adapts to the fold.

## Keep bars horizontal

Apple's guidance is to leave this alone: ["In general, don't override the default bar placement. The position of controls on the vertical axis is one of the core patterns of iPhone Duo."](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo) The same page leaves one door open, "Consider using the full display width for interfaces where bars aren't necessary", which is where this belongs: games, a camera viewfinder, a drawing canvas, anything immersive that has no system bars to speak of. Reach for it because your layout has no bars, not to avoid adapting one.

When iPhone Duo moves bars to the side, the status bar turns vertical too, and the system adds a leading or trailing safe-area inset for it. To opt out:

1. Use the view controller the plugin ships. On Capacitor 9, which starts the app from SwiftUI, return it from `ios/App/App/CapacitorView.swift`:

   ```swift
   import SwiftUI
   import Capacitor
   import FoldablePlugin

   public struct CapacitorView: UIViewControllerRepresentable {
       public func makeUIViewController(context: Context) -> CAPBridgeViewController {
           FoldableBridgeViewController()
       }

       public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
   }
   ```

   On Capacitor 8, set it in `ios/App/App/SceneDelegate.swift` with `window?.rootViewController = FoldableBridgeViewController()`. Older apps create the controller in `Main.storyboard` instead. There, set the class to `FoldableBridgeViewController` with module `FoldablePlugin`. That is the module name for a Swift Package install, which is what `npx cap add ios` sets up for a new app. On a CocoaPods install the module is `ErkamyamanCapacitorFoldable`, so `import FoldablePlugin` above and the storyboard module change to that. After `npx cap migrate` to Capacitor 9, remove that window setup from `SceneDelegate.swift`, because the SwiftUI app now owns the window.

2. Then choose the behaviour from JavaScript, at any time:

   ```typescript
   await Foldable.setVerticalBarBehavior({ behavior: 'disabled' });  // everything stays horizontal
   await Foldable.setVerticalBarBehavior({ behavior: 'automatic' }); // back to the system default
   ```

It resolves to `{ applied: false }` when the app does not use `FoldableBridgeViewController`, so you can tell the setup is missing. Android, web and iOS before 27.1 always answer `false`.

The web view's safe areas follow the bars either way, so you rarely have to do the arithmetic yourself. Measured on the simulator, with the bars on the side the strip arrives as `env(safe-area-inset-right)` of 84 points on both displays; with `disabled`, that becomes `env(safe-area-inset-top)` of 82 and the right inset drops to zero, live and without a reload. `getBarPlacement()` returns the same width as `inset`, which is the number to read if you need it in JavaScript rather than CSS.

To move your tab bar to the side instead, like native apps, see [Ionic tabs](#ionic-tabs).

## Reading the regions yourself

`getReservedRegions()` returns everything the system reserves on the current display, which on iPhone Duo is the fold, the strip for the vertical status bar and the under-display camera:

```typescript
const { regions } = await Foldable.getReservedRegions();
// [
//   { kind: 'division', x: 456, y: 0, width: 40, height: 669,
//     margins: { top: 0, right: 20, bottom: 0, left: 20 }, isActive: true },
//   { kind: 'occlusion', x: 677, y: 21, width: 58, height: 37,
//     margins: { top: 0, right: 0, bottom: 0, left: 0 }, isActive: false },
//   { kind: 'occlusion', x: 867, y: 0, width: 84, height: 120,
//     margins: { top: 0, right: 0, bottom: 0, left: 0 }, isActive: true },
// ]
```

- The fold's frame is the crease **plus** the margins the system wants kept clear, 20 points each side on iPhone Duo. `getFoldState()` reports the same margins as `hingeMargins`, and the polyfill sets them as `--fold-margin-*`.
- An inactive division means the phone is flat: the fold is still there, and its position is still useful for lining a layout up with the crease. The plugin always includes inactive regions, so the fold is reported whatever the phone is doing.
- An inactive occlusion is a camera that is not in use.
- `getHingeAngle()` also reports the system's `status` (`closed`, `partiallyOpen`, `fullyOpen`). It can lag the angle, so the plugin trusts the angle when they disagree.

### Straight from UIKit

Writing native code beside the plugin, in a bridge view controller subclass or in SwiftUI, the same regions come from `UIView`:

```swift
let regions = view.reservedRegions(kind: .division, options: .includeInactive)
```

`options: .includeInactive` is the part that catches people out. A flat iPhone Duo still has a fold, but the system marks that region inactive, so a plain `reservedRegions(kind: .division)` returns an empty array until the phone is folded. The same is true of the under-display camera, which is only active while the camera is in use.

## Ionic tabs

On iPhone Duo, native tab bars move to the side of the display as a small floating pill under the clock. Ionic's `ion-tabs` is HTML, so it stays a full-width bar at the bottom, next to a status bar that has already moved to the side:

| Without the plugin | With `ionic-tabs.css` |
| --- | --- |
| <img src="images/ionic-before-closed.png" width="260" alt="Ionic tab bar at the bottom of the closed iPhone Duo"> | <img src="images/ionic-after-closed.png" width="260" alt="Ionic tab bar as a pill under the clock on the closed iPhone Duo"> |
| <img src="images/ionic-before-open.png" width="360" alt="Ionic tab bar at the bottom of the open inner display"> | <img src="images/ionic-after-open.png" width="360" alt="Ionic tab bar as a pill on the side of the open inner display"> |

The plugin ships a stylesheet that turns `ion-tabs` into that pill wherever iPhone Duo puts bars on the side:

```typescript
import '@erkamyaman/capacitor-foldable/ionic-tabs.css';
import { installFoldablePolyfill } from '@erkamyaman/capacitor-foldable';

await installFoldablePolyfill({ ionicKeyboard: true });
```

Call `installFoldablePolyfill()` once at startup with every option you want. A later call that asks for `ionicKeyboard` still takes the keyboard over, once, whatever order the calls came in, and a failed install can be retried by calling it again.

Angular rejects a CSS import in a TypeScript file, so put the stylesheet in `src/global.scss` instead:

```scss
@use '@erkamyaman/capacitor-foldable/ionic-tabs.css';
```

- The pill follows the side the system uses (it switches with the camera as you rotate), and moves up to clear the camera when the camera is below it. `installFoldablePolyfill()` sets the `vertical-bars-*` classes and the `--vertical-tab-bar-bottom` variable it needs.
- Everything in it is scoped to those classes, so it changes nothing on other iPhones, iPads, Android or the web, or on iPhone Duo held open and upright, with one deliberate exception: `.foldable-keyboard-open ion-tab-bar, ion-tab-bar[hidden] { display: none; }` applies everywhere. It hides the tab bar while `foldable-keyboard-open` is set, and keeps a tab bar marked `hidden` hidden.
- It's plain CSS, so you can override any of it, such as the colors of the selected tab.

### The disappearing tab bar

<img src="images/ionic-before-folded.png" width="360" alt="Ionic tab bar missing after folding">

Without the plugin, Ionic apps on iPhone Duo can lose their tab bar entirely, as above. Two things cause it:

- iPhone Duo sends a "keyboard will show" event on every fold, with no text field focused. Ionic hides the tab bar while the keyboard is open, so folding hides it.
- When the keyboard closes, Ionic waits for the window to return to the height it had when the keyboard first opened. Type on the outer display (678 pt tall), then close the keyboard on the inner display (669 pt tall), and that never happens, so the tab bar stays hidden until you fold back.

`ionicKeyboard: true` takes over from Ionic: keyboard events no longer reach it, and the plugin sets a `foldable-keyboard-open` class on `<html>` only while a text field really has the keyboard. `ionic-tabs.css` hides the tab bar with that class. It's off by default because it changes which listeners see the keyboard events: the Keyboard plugin's own `Keyboard.addListener` still gets them, but `keyboardWillShow`, `keyboardDidShow` and `ionKeyboardDidShow` no longer reach any window listener, whenever it was added (only capture listeners registered earlier still run). `keyboardWillHide` is not stopped.

So with `ionicKeyboard: true`, Ionic Angular's `Platform.keyboardDidShow` and `keyboardWillShow` never fire, nor does any `window.addEventListener('keyboardDidShow', ...)`. Code that reacts to the keyboard, such as a chat screen that scrolls to the latest message, should listen through `@capacitor/keyboard`, whose own listeners are not stopped:

```ts
import { Keyboard } from '@capacitor/keyboard';

// Instead of platform.keyboardDidShow.subscribe(...) or
// window.addEventListener('keyboardDidShow', ...):
const handle = await Keyboard.addListener('keyboardDidShow', () => scrollToLatestMessage());
// when the page goes away:
await handle.remove();
```

### iOS 26 tab bar

<img src="images/ionic-after-upright.png" width="300" alt="Ionic tab bar as an iOS 26 floating pill on the open inner display">

With the inner display upright, iPhone Duo keeps a horizontal tab bar: iOS 26's floating Liquid Glass pill. Ionic still draws the older full-width bar. To match iOS 26 there too, and on every other iPhone, add:

```typescript
import '@erkamyaman/capacitor-foldable/ionic-tabs-ios26.css';
```

This one changes every iPhone running your app, which is why it's a separate file.

### Overlays

Alerts, loading indicators, action sheets and card modals are centred on the screen, so with a vertical fold they sit right across the crease. An optional stylesheet moves them into one half:

```typescript
import '@erkamyaman/capacitor-foldable/ionic-overlays.css';
```

With a vertical fold they go in the half where reading starts (left in left-to-right layouts, right in right-to-left ones); card modals move only from 768 x 600 up, where Ionic shows them as cards. With a horizontal fold, alerts and loading indicators go above it and action sheets stay below it; a dialog taller than the half scrolls. It keys on `fold-vertical`, `fold-horizontal` and the `--fold-*` variables, so it does nothing without `installFoldablePolyfill()` and a fold.

## Test on the iPhone Duo simulator

1. Install Xcode 27.1 or later, then open **Settings → Components** and download the **iOS 27.1** simulator. The iOS 27.2 beta simulator doesn't run iPhone Duo.
2. Build your app with that Xcode and run it on an **iPhone Duo** simulator.
3. Xcode 27 replaces the Simulator app with **DeviceHub**. Its controls open, close, half-fold and rotate the phone.
4. The phone starts closed, so the app appears on the outer display. From a terminal, `xcrun simctl io <device> screenshot --display=1` captures the outer display and `--display=3` the inner one.

Agent and automation tooling has not caught up with two panels: screenshots come back from the inner panel whatever the fold state, so a folded capture is black, taps do not land, and some tools report the closed display's coordinates while the phone is open. Three projects have open bugs about it. Drive the simulator from the terminal instead, where `--display=1` and `--display=3` pick the panel and the `hinge` CLI sets the angle.

Without the simulator, a browser's responsive mode at the outer display's 466 × 678 and the inner display's 951 × 669 gets you most of the way. Apple's published inner display size, 626 × 890, is smaller than what the simulator reports, so check both.
