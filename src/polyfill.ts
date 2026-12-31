import { Capacitor, type PluginListenerHandle } from '@capacitor/core';

import {
  BAR_CLASSES,
  barClassFor,
  CSS_CLASSES,
  cssFor,
  FOLD_CLASSES,
  FOLD_VARIABLES,
  foldCssFor,
  verticalTabBarBottom,
} from './css.js';
import type { BarPlacement, FoldablePlugin, FoldablePolyfillOptions, FoldState } from './definitions.js';
import { takeOverKeyboard } from './keyboard.js';
import { splitViewport } from './segments.js';

type DevicePostureType = 'continuous' | 'folded';

declare global {
  interface DevicePosture extends EventTarget {
    readonly type: DevicePostureType;
    onchange: ((this: DevicePosture, event: Event) => unknown) | null;
  }

  interface Viewport {
    readonly segments: readonly DOMRect[];
  }

  interface Navigator {
    readonly devicePosture: DevicePosture;
  }

  interface Window {
    readonly viewport: Viewport;
  }
}

class DevicePosturePolyfill extends EventTarget implements DevicePosture {
  onchange: ((this: DevicePosture, event: Event) => unknown) | null = null;

  private current: DevicePostureType = 'continuous';

  get type(): DevicePostureType {
    return this.current;
  }

  update(type: DevicePostureType): void {
    if (type === this.current) return;

    this.current = type;
    const event = new Event('change');
    this.onchange?.call(this, event);
    this.dispatchEvent(event);
  }
}

const postureOf = (fold: FoldState | null): DevicePostureType =>
  fold?.state === 'half-opened' ? 'folded' : 'continuous';

let installation: Promise<void> | null = null;
let keyboardTakenOver = false;

export function install(plugin: FoldablePlugin, options: FoldablePolyfillOptions = {}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();

  if (options.ionicKeyboard && !keyboardTakenOver) {
    keyboardTakenOver = true;
    takeOverKeyboard(window, document);
  }

  if (!installation) {
    const undo: (() => unknown)[] = [];
    installation = run(plugin, undo).catch(async (error) => {
      installation = null;
      await Promise.all(undo.map(async (fn) => fn())).catch(() => undefined);
      throw error;
    });
  }
  return installation;
}

async function run(plugin: FoldablePlugin, undo: (() => unknown)[]): Promise<void> {
  const track = (handle: PluginListenerHandle) => undo.push(() => handle.remove());

  let fold: FoldState | null = null;
  let cameras: NonNullable<FoldState['cameraBounds']> = [];
  const currentSegments = () => splitViewport(fold, window.innerWidth, window.innerHeight);

  if (!('Viewport' in window) && !('viewport' in window)) {
    Object.defineProperty(window, 'viewport', {
      configurable: true,
      value: {
        get segments() {
          return Object.freeze(currentSegments().map((rect) => new DOMRect(rect.x, rect.y, rect.width, rect.height)));
        },
      },
    });
    undo.push(() => {
      Reflect.deleteProperty(window, 'viewport');
    });
  }

  const posture = 'DevicePosture' in window || 'devicePosture' in navigator ? null : new DevicePosturePolyfill();
  if (posture) {
    Object.defineProperty(navigator, 'devicePosture', { configurable: true, value: posture });
    undo.push(() => {
      Reflect.deleteProperty(navigator, 'devicePosture');
    });
  }

  const root = document.documentElement;
  let variables: string[] = [];

  let live = true;

  const applyCss = () => {
    if (!live) return;
    const css = cssFor(currentSegments(), postureOf(fold));
    for (const name of variables) root.style.removeProperty(name);
    variables = Object.keys(css.variables);
    for (const name of variables) root.style.setProperty(name, css.variables[name]);
    for (const name of CSS_CLASSES) root.classList.toggle(name, css.classes.includes(name));
    const foldCss = foldCssFor(fold?.hingeBounds, fold?.hingeOrientation, fold?.hingeMargins, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
    for (const name of FOLD_VARIABLES) {
      if (foldCss.variables[name]) root.style.setProperty(name, foldCss.variables[name]);
      else root.style.removeProperty(name);
    }
    for (const name of FOLD_CLASSES) root.classList.toggle(name, name === foldCss.className);
    root.style.setProperty('--vertical-tab-bar-bottom', `${verticalTabBarBottom(cameras, window.innerHeight)}px`);
  };

  const apply = (next: FoldState) => {
    fold = next.activeDisplay === 'outer' ? null : next;
    cameras = next.cameraBounds ?? [];
    posture?.update(postureOf(fold));
    applyCss();

    // The web view can report the previous window size for a moment after the
    // app moves between displays, so measure again once it has settled.
    requestAnimationFrame(applyCss);
    setTimeout(applyCss, 300);
  };

  undo.push(() => {
    live = false;
    for (const name of [...variables, ...FOLD_VARIABLES, '--vertical-tab-bar-bottom']) root.style.removeProperty(name);
    for (const name of [...CSS_CLASSES, ...FOLD_CLASSES, ...BAR_CLASSES, 'folding']) root.classList.remove(name);
  });

  const applyBars = ({ verticalBarEdge }: BarPlacement) => {
    const active = barClassFor(verticalBarEdge);
    for (const name of BAR_CLASSES) root.classList.toggle(name, name === active);
  };

  let measured = '';
  const applyCssIfResized = () => {
    const size = `${window.innerWidth}x${window.innerHeight}`;
    if (size === measured) return;
    measured = size;
    applyCss();
  };

  track(await plugin.addListener('foldingChange', ({ folding }) => root.classList.toggle('folding', folding)));
  window.addEventListener('resize', applyCss);
  undo.push(() => window.removeEventListener('resize', applyCss));
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(applyCssIfResized);
    observer.observe(root);
    undo.push(() => observer.disconnect());
  }
  document.addEventListener('visibilitychange', applyCssIfResized);
  undo.push(() => document.removeEventListener('visibilitychange', applyCssIfResized));

  let foldEvents = 0;
  let barEvents = 0;
  track(
    await plugin.addListener('foldStateChange', (next) => {
      foldEvents++;
      apply(next);
    }),
  );
  track(
    await plugin.addListener('barPlacementChange', (next) => {
      barEvents++;
      applyBars(next);
    }),
  );

  const seenFold = foldEvents;
  const initialFold = await plugin.getFoldState();
  if (foldEvents === seenFold) apply(initialFold);
  const seenBars = barEvents;
  const initialBars = await plugin.getBarPlacement();
  if (barEvents === seenBars) applyBars(initialBars);
}
