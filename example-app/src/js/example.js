import { Foldable, installFoldablePolyfill } from '@erkamyaman/capacitor-foldable';

const TAG = '[foldable]';

const $ = (id) => document.getElementById(id);
const els = {
  foldable: $('foldable'),
  state: $('state'),
  orientation: $('orientation'),
  hingeBounds: $('hingeBounds'),
  bounds: $('bounds'),
  sizeClass: $('sizeClass'),
  barPlacement: $('barPlacement'),
  rearDisplay: $('rearDisplay'),
  dualScreen: $('dualScreen'),
  angle: $('angle'),
  posture: $('posture'),
  segments: $('segments'),
  window: $('window'),
  keyboard: $('keyboard'),
  rotation: $('rotation'),
  log: $('log'),
  sent: $('sent'),
  hinge: $('hinge'),
  layoutNote: $('layoutNote'),
};

const MAX_ITEMS = 50;

let foldEvents = 0;
let sentCount = 0;

const attempt = async (label, step) => {
  try {
    await step();
  } catch (err) {
    console.error(TAG, `${label} rejected:`, err?.message ?? err);
  }
};

const trim = (list) => {
  while (list.children.length > MAX_ITEMS) list.lastElementChild.remove();
};

function describe(fold) {
  return [
    `state=${fold.state}`,
    `hingeOrientation=${fold.hingeOrientation ?? 'none'}`,
    fold.hingeBounds
      ? `hingeBounds=${fold.hingeBounds.x},${fold.hingeBounds.y} ${fold.hingeBounds.width}x${fold.hingeBounds.height}`
      : 'hingeBounds=none',
    fold.occludedBounds
      ? `occludedBounds=${fold.occludedBounds.x},${fold.occludedBounds.y} ${fold.occludedBounds.width}x${fold.occludedBounds.height}`
      : 'occludedBounds=none',
    `window=${window.innerWidth}x${window.innerHeight}`,
  ].join(' ');
}

function applyLayout(fold) {
  const tabletop = fold.state === 'half-opened' && fold.hingeOrientation === 'horizontal';
  const book = fold.state === 'half-opened' && fold.hingeOrientation === 'vertical';

  document.body.classList.toggle('tabletop', tabletop);
  document.body.classList.toggle('book', book);

  els.layoutNote.textContent = tabletop
    ? 'Tabletop: readout above the crease, compose below.'
    : book
      ? 'Book: readout left of the crease, compose right.'
      : 'Flat: single column. Fold to 90° to split.';

  console.log(TAG, `layout=${tabletop ? 'tabletop' : book ? 'book' : 'single-column'}`);
}

function render(fold) {
  els.state.textContent = `${fold.state} · ${fold.posture}`;
  els.orientation.textContent = fold.hingeOrientation ?? '—';
  els.window.textContent = `${window.innerWidth} × ${window.innerHeight}`;

  const h = fold.hingeBounds;
  els.hingeBounds.textContent = h ? `x ${h.x}, y ${h.y}, ${h.width} × ${h.height}` : '—';

  const b = fold.occludedBounds;
  els.bounds.textContent = b ? `x ${b.x}, y ${b.y}, ${b.width} × ${b.height}` : '—';

  els.hinge.hidden = !b;
  if (b) {
    Object.assign(els.hinge.style, {
      left: `${b.x}px`,
      top: `${b.y}px`,
      width: `${b.width}px`,
      height: `${b.height}px`,
    });
  }

  applyLayout(fold);
  renderWebApis();
}

function renderWebApis() {
  els.posture.textContent = navigator.devicePosture?.type ?? 'unavailable';

  const segments = window.viewport?.segments;
  els.segments.textContent = segments
    ? segments.map((s) => `${Math.round(s.x)},${Math.round(s.y)} ${Math.round(s.width)}×${Math.round(s.height)}`).join(' | ')
    : 'unavailable';
}

function logFold(fold) {
  if (foldEvents === 0) els.log.textContent = '';
  const item = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = new Date().toLocaleTimeString();
  item.append(time, `${fold.state}${fold.hingeOrientation ? ` · ${fold.hingeOrientation}` : ''}`);
  els.log.prepend(item);
  trim(els.log);
  foldEvents += 1;
}

$('send').addEventListener('click', () => {
  const payload = {
    name: $('name').value.trim(),
    email: $('email').value.trim(),
    topic: $('topic').value,
    message: $('message').value.trim(),
  };
  console.log(TAG, 'submit:', JSON.stringify(payload));

  if (sentCount === 0) els.sent.textContent = '';
  const item = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = new Date().toLocaleTimeString();
  item.append(time, `${payload.topic} · ${payload.name || 'anonymous'} · ${payload.message.length} chars`);
  els.sent.prepend(item);
  trim(els.sent);
  sentCount += 1;

  $('message').value = '';
  $('message').blur();
});

$('clear').addEventListener('click', () => {
  for (const id of ['name', 'email', 'message']) $(id).value = '';
  console.log(TAG, 'form cleared');
});

window.visualViewport?.addEventListener('resize', () => {
  const inset = Math.round(window.innerHeight - window.visualViewport.height);
  const open = inset > 80;
  els.keyboard.textContent = open ? `open · ${inset}px inset` : 'closed';
  console.log(TAG, `keyboard ${open ? 'open' : 'closed'} inset=${inset} visualViewport=${Math.round(window.visualViewport.width)}x${Math.round(window.visualViewport.height)}`);
});

await attempt('isDeviceFoldable()', async () => {
  const { foldable, supportsTabletop } = await Foldable.isDeviceFoldable();
  els.foldable.textContent = foldable ? `yes${supportsTabletop ? ' · tabletop capable' : ''}` : 'no';
  console.log(TAG, `isDeviceFoldable() → ${foldable}`);
});

await attempt('installFoldablePolyfill()', async () => {
  await installFoldablePolyfill();
  console.log(TAG, `polyfill installed: devicePosture=${navigator.devicePosture?.type} segments=${window.viewport?.segments.length}`);
});
navigator.devicePosture?.addEventListener('change', () => {
  console.log(TAG, `devicePosture change → ${navigator.devicePosture.type} segments=${window.viewport.segments.length}`);
  renderWebApis();
});

const renderSizeClass = ({ horizontal, vertical }) => {
  els.sizeClass.textContent = `${horizontal} width · ${vertical} height`;
};

await attempt('getSizeClass()', async () => {
  let events = 0;
  await Foldable.addListener('sizeClassChange', (next) => {
    events++;
    console.log(TAG, `sizeClassChange: ${JSON.stringify(next)}`);
    renderSizeClass(next);
  });
  const sizeClass = await Foldable.getSizeClass();
  console.log(TAG, `getSizeClass() → ${JSON.stringify(sizeClass)}`);
  if (events === 0) renderSizeClass(sizeClass);
});

const renderBarPlacement = ({ verticalBarEdge }) => {
  els.barPlacement.textContent = verticalBarEdge ? `vertical · ${verticalBarEdge}` : 'horizontal';
};

await attempt('getBarPlacement()', async () => {
  let events = 0;
  await Foldable.addListener('barPlacementChange', (next) => {
    events++;
    console.log(TAG, `barPlacementChange: ${JSON.stringify(next)}`);
    renderBarPlacement(next);
  });
  const barPlacement = await Foldable.getBarPlacement();
  console.log(TAG, `getBarPlacement() → ${JSON.stringify(barPlacement)}`);
  if (events === 0) renderBarPlacement(barPlacement);
});

await attempt('getHingeAngle()', async () => {
  let events = 0;
  await Foldable.addListener('hingeAngleChange', (event) => {
    events++;
    console.log(TAG, `hingeAngleChange: ${event.angle}`);
    els.angle.textContent = `${event.angle.toFixed(2)}°`;
  });
  const { angle } = await Foldable.getHingeAngle();
  console.log(TAG, `getHingeAngle() → ${angle}`);
  if (events > 0) return;
  els.angle.textContent = angle === null ? 'no sensor' : `${angle.toFixed(2)}°`;
});

const renderDisplayModes = ({ rearDisplay, dualScreen }) => {
  els.rearDisplay.textContent = rearDisplay;
  els.dualScreen.textContent = dualScreen;
};

await attempt('getDisplayModes()', async () => {
  let events = 0;
  await Foldable.addListener('displayModeChange', (modes) => {
    events++;
    console.log(TAG, `displayModeChange: ${JSON.stringify(modes)}`);
    renderDisplayModes(modes);
  });
  const modes = await Foldable.getDisplayModes();
  if (events === 0) renderDisplayModes(modes);
});

$('rear').addEventListener('click', async () => {
  try {
    const { rearDisplay } = await Foldable.getDisplayModes();
    await (rearDisplay === 'active' ? Foldable.stopRearDisplay() : Foldable.startRearDisplay());
  } catch (err) {
    console.error(TAG, 'rear display:', err?.message ?? err);
  }
});

const coverPage = `data:text/html,${encodeURIComponent(
  '<h1 style="font:600 40px system-ui;text-align:center;margin-top:40vh">Hello from the outer display</h1>',
)}`;

$('dual').addEventListener('click', async () => {
  try {
    const { dualScreen } = await Foldable.getDisplayModes();
    await (dualScreen === 'active' ? Foldable.stopDualScreen() : Foldable.startDualScreen({ url: coverPage }));
  } catch (err) {
    console.error(TAG, 'dual screen:', err?.message ?? err);
  }
});

console.log(TAG, 'booting, calling getFoldState()');

await attempt('getFoldState()', async () => {
  let events = 0;
  await Foldable.addListener('foldStateChange', (fold) => {
    events++;
    console.log(TAG, 'foldStateChange:', describe(fold));
    render(fold);
    logFold(fold);
  });
  console.log(TAG, 'listener registered');

  const initial = await Foldable.getFoldState();
  console.log(TAG, 'getFoldState() resolved:', describe(initial));
  if (events === 0) render(initial);
});

function readRotation() {
  const o = screen.orientation;
  return o ? { angle: o.angle, type: o.type } : { angle: null, type: 'unavailable' };
}

function renderRotation() {
  const { angle, type } = readRotation();
  els.rotation.textContent = `${angle}° · ${type}`;
  return { angle, type };
}

screen.orientation?.addEventListener('change', () => {
  const { angle, type } = renderRotation();
  console.log(TAG, `orientationchange: angle=${angle} type=${type} window=${window.innerWidth}x${window.innerHeight}`);

  void attempt('getFoldState()', async () => {
    const fold = await Foldable.getFoldState();
    console.log(TAG, `  after rotation → ${describe(fold)}`);
    render(fold);
  });
});

window.addEventListener('orientationchange', () => {
  console.log(TAG, `legacy orientationchange: window.orientation=${window.orientation}`);
});

window.addEventListener('resize', () => {
  els.window.textContent = `${window.innerWidth} × ${window.innerHeight}`;
  renderWebApis();
});

const boot = renderRotation();
console.log(TAG, `rotation at boot: angle=${boot.angle} type=${boot.type}`);
