<p align="center"><img src="https://raw.githubusercontent.com/erkamyaman/capacitor-foldable/main/docs/images/logo/logo.svg" width="168" height="129" alt="Capacitor Foldable logo"></p>
<h1 align="center">Capacitor Foldable</h1>
<p align="center"><strong><code>@erkamyaman/capacitor-foldable</code></strong></p>
<p align="center">
  <img src="https://img.shields.io/maintenance/yes/2026?style=for-the-badge" />
  <a href="https://www.npmjs.com/package/@erkamyaman/capacitor-foldable"><img src="https://img.shields.io/npm/v/@erkamyaman/capacitor-foldable?style=for-the-badge" /></a>
  <a href="https://www.npmjs.com/package/@erkamyaman/capacitor-foldable"><img src="https://img.shields.io/npm/dw/@erkamyaman/capacitor-foldable?style=for-the-badge" /></a>
  <a href="https://www.npmjs.com/package/@erkamyaman/capacitor-foldable"><img src="https://img.shields.io/npm/dt/@erkamyaman/capacitor-foldable?style=for-the-badge" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/@erkamyaman/capacitor-foldable?style=for-the-badge" /></a>
  <a href="https://github.com/sponsors/erkamyaman"><img src="https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?style=for-the-badge&logo=githubsponsors&logoColor=white" /></a>
</p>
<p align="center">
Fold state, posture, hinge angle, size classes and bar placement for foldable phones such as Galaxy Z Fold and Flip, Pixel Fold and iPhone Duo, in Capacitor apps.
</p>

<table align="center">
  <tr>
    <td align="center">📚 <a href="https://erkamyaman.github.io/capacitor-foldable/"><strong>Documentation</strong></a></td>
    <td align="center"><a href="https://erkamyaman.github.io/capacitor-foldable/api.html">API</a></td>
    <td align="center"><a href="https://erkamyaman.github.io/capacitor-foldable/iphone-duo.html">iPhone Duo guide</a></td>
    <td align="center"><a href="https://github.com/erkamyaman/hinge-guess">Hinge Guess demo</a></td>
  </tr>
</table>

| Ionic tabs on iPhone Duo without the plugin | With the plugin |
| --- | --- |
| <img src="https://raw.githubusercontent.com/erkamyaman/capacitor-foldable/main/docs/images/ionic-before-open.png" width="360" alt="Ionic tab bar along the bottom of the open iPhone Duo"> | <img src="https://raw.githubusercontent.com/erkamyaman/capacitor-foldable/main/docs/images/ionic-after-open.png" width="360" alt="Ionic tab bar moved to the side on the open iPhone Duo"> |

> [!IMPORTANT]
> **No crypto token.** This project has no coin or token, and never will. Any token using its name or mine (for example on pump.fun) is not mine: I did not create it, I don't endorse it, and I take no money from it. Don't buy it.

## Install

```bash
npm install @erkamyaman/capacitor-foldable
npx cap sync
```

| Capacitor | Plugin | Install | iOS |
| --------- | ------ | ------- | --- |
| v9.x      | v9.x   | `npm install @erkamyaman/capacitor-foldable` | Size classes and iPhone Duo, iOS 16+ |
| v8.x      | v8.x   | `npm install @erkamyaman/capacitor-foldable@latest-8` | Size classes, plus iPhone Duo on Capacitor 8.5+ and iOS 27.1, built with any Xcode |
| v7.x      | v7.x   | `npm install @erkamyaman/capacitor-foldable@latest-7` | Size classes only |

On Capacitor 8 or 7, install with the tag in the table. A plain `npm install` gets the Capacitor 9 line, and npm can install it without an error even though its `@capacitor/core` peer is 9, so check that the plugin's major matches your `@capacitor/core` major.

Android works on API 26+ and iOS on 16+, with any foldable Jetpack WindowManager supports. The web build is a stub that reports `flat`.

## Usage

```typescript
import { Foldable } from '@erkamyaman/capacitor-foldable';

const { posture } = await Foldable.getFoldState(); // 'flat' | 'tabletop' | 'book'

Foldable.addListener('foldStateChange', ({ posture }) => {
  document.documentElement.dataset.posture = posture;
});
```

Prefer CSS? Call `installFoldablePolyfill()` once at startup, with every option you want. It sets `--fold-*` variables and classes on `<html>`, and fills in the Device Posture and Viewport Segments APIs that Capacitor's web views turn off. Using `ion-tabs`? `import '@erkamyaman/capacitor-foldable/ionic-tabs.css'`.

## Capacitor's own polyfill

Capacitor 9.2 and later fills in the Device Posture and Viewport Segments APIs by itself. If a two-pane CSS layout is all you need, that may be enough. This plugin adds the rest:

| | Capacitor 9.2+ | This plugin |
| --- | --- | --- |
| `navigator.devicePosture`, `window.viewport.segments`, `--viewport-segment-*` | Yes | Yes |
| Fold position while the phone is flat (`--fold-*`, `hingeBounds`) | No | Yes |
| Hinge angle and folding events | No | Yes |
| Size classes, bar placement, camera positions | No | Yes |
| Rear display and dual screen (Android) | No | Yes |
| Stylesheets for Ionic tabs and overlays | No | Yes |
| Capacitor 8 and 7 | No | Yes |

If you call `installFoldablePolyfill()` on Capacitor 9.2 or later, [turn Capacitor's polyfill off](https://erkamyaman.github.io/capacitor-foldable/examples.html#with-capacitors-own-polyfill) so the two don't write the same CSS variables.

**Everything else is in the [documentation](https://erkamyaman.github.io/capacitor-foldable/).**

## Guides

- [API reference](https://erkamyaman.github.io/capacitor-foldable/api.html)
- [iPhone Duo](https://erkamyaman.github.io/capacitor-foldable/iphone-duo.html)
- [Layout tips](https://erkamyaman.github.io/capacitor-foldable/layout-tips.html)
- [Examples](https://erkamyaman.github.io/capacitor-foldable/examples.html)
- [Testing on Android](https://erkamyaman.github.io/capacitor-foldable/testing-android.html)
- [Store review](https://erkamyaman.github.io/capacitor-foldable/store-review.html)

## Agent skill

```bash
npx skills add erkamyaman/capacitor-foldable@capacitor-foldable
npx skills add erkamyaman/capacitor-foldable@iphone-duo-capacitor-optimized
```

The second one audits an app against what Apple calls optimized for iPhone Duo (the iOS 27.1 SDK locally and in CI, layout that survives resizing, bars on the vertical edge, every pose in the simulator) and fixes what fails with this plugin.

Also ships in the npm package under [`skills/`](skills), and on its own at [iphone-duo-capacitor-skills](https://github.com/erkamyaman/iphone-duo-capacitor-skills).

## Used by

- [Capacitor Native UI](https://github.com/webview-native-ui/capacitor-plugin) and [Ionic Theme iOS 27](https://github.com/webview-native-ui/ionic-theme-ios27) by rdlabo
- [RecipeSage](https://github.com/julianpoy/RecipeSage), a collaborative recipe keeper and meal planner, moves its native tab bar to the side on iPhone Duo with it
- [AI Gist](https://github.com/yarin-zhang/AI-Gist), a privacy-first AI prompt manager, moves its tab bar to the side rail on iPhone Duo with it, alongside rdlabo's theme
- [Hinge Guess](https://github.com/erkamyaman/hinge-guess), a game where the phone's hinge is the controller

## Sponsors

<p align="center">
  Made in Türkiye 🇹🇷 by <a href="https://github.com/erkamyaman">erKam Yaman</a><br>
  X: <a href="https://x.com/erkamyaman_ng">@erkamyaman_ng</a><br>
  Capacitor Foldable is free and open source. If it helps your work, sponsoring keeps it going.
</p>

<p align="center"><sub>Your safety comes first: sponsors get a logo and a link here, and a shout-out on social media. No paid recommendations and no setup guides for third-party AI API resellers, so nothing here steers your code, keys or data somewhere you didn't choose.</sub></p>

<!-- sponsors:start, made by scripts/sponsors.mjs -->

<p align="center"><b>Platinum Sponsor</b></p>

<p align="center">
  <a href="https://coderabbit.link/er-kam" rel="sponsored"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/coderabbit-dark.svg"><img src="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/coderabbit-light.svg" width="360" alt="CodeRabbit"></picture></a>
</p>

<p align="center"><b>Domain Sponsor</b></p>

<p align="center">
  <a href="https://www.atakdomain.com/" rel="sponsored"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/atak-domain-dark.svg"><img src="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/atak-domain-light.svg" width="190" alt="Atak Domain"></picture></a>
</p>

<p align="center"><b>Sponsors</b></p>

<p align="center">
  <a href="https://github.com/sponsors/erkamyaman"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/people-dark.svg"><img src="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/people-light.svg" width="800" alt="Santosh Yadav, Hakan Soytürk, Ali Yilmaz, Fatih Uzuntaş, bugrcvi, Azazel, Poyraz Avsever, HyunJI"></picture></a>
</p>

<p align="center"><b>Past Sponsors</b></p>

<p align="center">
  <a href="https://github.com/sponsors/erkamyaman"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/past-dark.svg"><img src="https://raw.githubusercontent.com/erkamyaman/rust-anything/main/docs/assets/sponsors/wall/past-light.svg" width="800" alt="Ashley Hunter, starwish.ing, omerrgoren"></picture></a>
</p>

<!-- sponsors:end -->

<p align="center">
  <a href="https://github.com/sponsors/erkamyaman"><img src="https://img.shields.io/badge/Become_a_sponsor-%E2%9D%A4-db61a2?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Become a sponsor"></a>
  <a href="https://buymeacoffee.com/erkamyaman"><img src="https://img.shields.io/badge/Buy_me_a_coffee-%E2%98%95-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy me a coffee"></a>
</p>

<p align="center">Sponsoring as a company, or anything else? <a href="mailto:erkamyaman35@gmail.com">erkamyaman35@gmail.com</a></p>

<p align="center">Getting a Capacitor app ready for iPhone Duo or other foldables? I offer consulting for it: <a href="mailto:erkamyaman35@gmail.com">erkamyaman35@gmail.com</a></p>

## Trademarks and licence

This plugin is MIT licensed, and that covers the work in this repository. Quoted passages from Apple's and Google's documentation belong to them and are used here to explain their guidance.

iPhone and iPhone Duo are trademarks of Apple Inc., registered in the U.S. and other countries. Android and Pixel are trademarks of Google LLC. Galaxy Z Fold and Galaxy Z Flip are trademarks of Samsung Electronics Co., Ltd. This project is not affiliated with, endorsed by, or sponsored by any of them; the names appear only to say which devices the plugin works with.
