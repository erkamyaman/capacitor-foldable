import { Capacitor, type PluginListenerHandle } from '@capacitor/core';

import { BAR_CLASSES, barClassFor, CSS_CLASSES, cssFor } from './css';
import type { BarPlacement, FoldablePlugin, FoldState } from './definitions';
import { splitViewport } from './segments';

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

export function install(plugin: FoldablePlugin): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();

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
  const currentSegments = () => splitViewport(fold, window.innerWidth, window.innerHeight);

  if (!('Viewport' in window)) {
    Object.defineProperty(window, 'viewport', {
      configurable: true,
      value: {
        get segments() {
          return Object.freeze(currentSegments().map((rect) => new DOMRect(rect.x, rect.y, rect.width, rect.height)));
        },
      },
    });
  }

  const posture = 'DevicePosture' in window ? null : new DevicePosturePolyfill();
  if (posture) {
    Object.defineProperty(navigator, 'devicePosture', { configurable: true, value: posture });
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
  };

  const apply = (next: FoldState) => {
    fold = next;
    posture?.update(postureOf(next));
    applyCss();
  };

  undo.push(() => {
    live = false;
    for (const name of variables) root.style.removeProperty(name);
    for (const name of [...CSS_CLASSES, ...BAR_CLASSES]) root.classList.remove(name);
  });

  const applyBars = ({ verticalBarEdge }: BarPlacement) => {
    const active = barClassFor(verticalBarEdge);
    for (const name of BAR_CLASSES) root.classList.toggle(name, name === active);
  };

  window.addEventListener('resize', applyCss);
  undo.push(() => window.removeEventListener('resize', applyCss));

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
