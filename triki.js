// Triki capsule over Web Bluetooth (Chrome).
// Protocol (community reverse engineering):
//   Nordic UART service; notify on TX, write START to RX; 14-byte IMU frames starting with 0x22.
const Triki = (() => {
  const NUS = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  const RX  = '6e400002-b5a3-f393-e0a9-e50e24dcca9e'; // commands
  const TX  = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // IMU stream
  const START = new Uint8Array([0x20, 0x10, 0x00, 0xD0, 0x07, 0x34, 0x00, 0x03]); // ±16 g, ±2000 °/s, 52 Hz
  const STOP  = new Uint8Array([0x20, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const GYRO_LSB = 1000 / 70; // LSB per °/s
  const ACC_LSB = 2048;       // LSB per g

  const listeners = {};
  const on = (ev, fn) => { (listeners[ev] ||= []).push(fn); };
  const emit = (ev, x) => { for (const fn of listeners[ev] || []) { try { fn(x); } catch (e) { console.error(e); } } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  let device = null, rx = null, tx = null, buf = [], state = 'idle', manual = false;
  let grav = [0, 0, 1], fastUp = null, lastButton = false, frameTimes = [], battery = null;

  function setState(s, detail) { state = s; emit('state', { state: s, detail, name: device?.name }); }

  async function connect({ any = false } = {}) {
    if (!navigator.bluetooth) throw new Error('Bluetooth у браузері недоступний — відкрийте в Google Chrome');
    const optionalServices = [NUS, 'battery_service'];
    const opts = any
      ? { acceptAllDevices: true, optionalServices }
      : { filters: [{ namePrefix: 'Triki' }, { namePrefix: 'TRIKI' }, { namePrefix: 'triki' }], optionalServices };
    const d = await navigator.bluetooth.requestDevice(opts);
    if (device && device !== d) { try { device.gatt.disconnect(); } catch {} }
    device = d; manual = false;
    device.addEventListener('gattserverdisconnected', onDisconnected);
    await open();
  }

  async function open() {
    setState('connecting');
    const server = await device.gatt.connect();
    const svc = await server.getPrimaryService(NUS);
    rx = await svc.getCharacteristic(RX);
    tx = await svc.getCharacteristic(TX);
    tx.removeEventListener('characteristicvaluechanged', onNotify);
    tx.addEventListener('characteristicvaluechanged', onNotify);
    buf = [];
    await tx.startNotifications();
    await rx.writeValueWithoutResponse(START);
    setState('connected');
    readBattery(server);
  }

  async function readBattery(server) {
    try {
      const c = await (await server.getPrimaryService('battery_service')).getCharacteristic('battery_level');
      const v = await c.readValue(); battery = v.getUint8(0); emit('battery', battery);
      try {
        c.addEventListener('characteristicvaluechanged', e => { battery = e.target.value.getUint8(0); emit('battery', battery); });
        await c.startNotifications();
      } catch {}
    } catch {}
  }

  async function onDisconnected() {
    setState('disconnected');
    if (manual) return;
    for (let i = 0; i < 6 && device && !device.gatt.connected && !manual; i++) {
      await sleep(1500);
      setState('reconnecting', i + 1);
      try { await open(); return; } catch {}
    }
    if (!device?.gatt.connected) setState('disconnected');
  }

  async function disconnect() {
    manual = true;
    try { await rx?.writeValueWithoutResponse(STOP); } catch {}
    try { device?.gatt.disconnect(); } catch {}
    setState('disconnected');
  }

  function onNotify(e) {
    const dv = e.target.value;
    const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
    emit('raw', bytes);
    for (const b of bytes) buf.push(b);
    let i = 0;
    while (i < buf.length) {
      if (buf[i] === 0x22) { if (buf.length - i < 14) break; decode(buf.slice(i, i + 14)); i += 14; }
      else if (buf[i] === 0x21) { if (buf.length - i < 5) break; i += 5; } // "ready" message
      else i++; // unknown byte: skip
    }
    buf = buf.slice(i);
  }

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mag = a => Math.hypot(a[0], a[1], a[2]);

  function decode(b) {
    const i16 = o => { const v = b[o] | (b[o + 1] << 8); return v > 32767 ? v - 65536 : v; };
    const gyro = [i16(2) / GYRO_LSB, i16(4) / GYRO_LSB, i16(6) / GYRO_LSB];
    const accel = [i16(8) / ACC_LSB, i16(10) / ACC_LSB, i16(12) / ACC_LSB];
    const button = (b[1] & 1) === 1;
    const t = performance.now();
    frameTimes.push(t); while (frameTimes.length && t - frameTimes[0] > 1000) frameTimes.shift();

    // slow low-pass of accel = gravity direction (orientation-independent features below)
    for (let j = 0; j < 3; j++) grav[j] += (accel[j] - grav[j]) * 0.06;
    const gm = mag(grav) || 1, up = grav.map(x => x / gm);
    const lin = accel.map((a, j) => a - grav[j]);

    // fast orientation: rotate the up-vector with the gyro (world vector in body frame: du/dt = -ω × u),
    // and pull it gently towards the accelerometer when the capsule isn't being shaken.
    // Sign checked against a real recording: the opposite sign drifts ~3x more.
    const aMag = mag(accel);
    if (!fastUp) fastUp = accel.map(x => x / (aMag || 1));
    const w = gyro.map(x => x * Math.PI / 180), dt = 1 / 52;
    const c = [w[1] * fastUp[2] - w[2] * fastUp[1], w[2] * fastUp[0] - w[0] * fastUp[2], w[0] * fastUp[1] - w[1] * fastUp[0]];
    for (let j = 0; j < 3; j++) fastUp[j] -= c[j] * dt;
    if (Math.abs(aMag - 1) < 0.25) for (let j = 0; j < 3; j++) fastUp[j] += (accel[j] / aMag - fastUp[j]) * 0.03;
    const fm = mag(fastUp) || 1; for (let j = 0; j < 3; j++) fastUp[j] /= fm;

    const f = {
      t, gyro, accel, button,
      aMag,                       // g, ~1 at rest
      gyroMag: mag(gyro),         // °/s
      yaw: dot(gyro, up),         // °/s rotation around the vertical axis (spin), works in any pocket orientation
      linMag: mag(lin),           // g, movement without gravity
      vert: dot(lin, up),         // g, vertical acceleration (+ up)
      up,                         // unit vector of gravity in capsule axes (smooth, lags ~0.3 s)
      upFast: fastUp.slice(),     // same, gyro-tracked: no lag, for aiming
      yawFast: dot(gyro, fastUp), // °/s rotation around the vertical, using upFast
      pose: pose(accel),
    };
    if (button !== lastButton) { lastButton = button; emit(button ? 'press' : 'release', f); }
    emit('frame', f);
  }

  function pose(a) {
    const i = [0, 1, 2].reduce((m, k) => Math.abs(a[k]) > Math.abs(a[m]) ? k : m, 0);
    if (Math.abs(a[i]) < 0.7) return 'під кутом';
    return [['лівий бік', 'правий бік'], ['назад', 'вперед'], ['лого вниз', 'лого вгору']][i][a[i] > 0 ? 1 : 0];
  }

  return {
    connect, disconnect, on,
    _inject: bytes => onNotify({ target: { value: new DataView(new Uint8Array(bytes).buffer) } }), // for testing without a capsule
    get state() { return state; },
    get name() { return device?.name || ''; },
    get rate() { return frameTimes.length; },
    get battery() { return battery; },
    get connected() { return state === 'connected'; },
  };
})();

// Gesture detector on top of Triki frames. Shared by the game and the sensor viewer.
// "Ease" levels: 1 = strict … 3 = normal … 5 = very easy. Lower factor = smaller thresholds = easier.
const TRIKI_EASE = {
  1: { f: 1.3,  name: 'суворо' },
  2: { f: 1.15, name: 'трохи суворіше' },
  3: { f: 1.0,  name: 'звичайно' },
  4: { f: 0.8,  name: 'легко' },
  5: { f: 0.6,  name: 'дуже легко' },
};
function trikiEaseLevel() { try { const v = +localStorage.getItem('trikiEase'); return TRIKI_EASE[v] ? v : 3; } catch { return 3; } }

class TrikiGestures {
  constructor() {
    this.setEase(trikiEaseLevel());
    this.reset();
  }
  // f scales "how much movement is needed": thresholds above 1 g / 0 °/s shrink, tolerances grow.
  setEase(level) {
    this.level = TRIKI_EASE[level] ? level : 3;
    const f = this.f = TRIKI_EASE[this.level].f;
    this.T = {
      jumpPeak: 1 + 0.9 * f,       // g: landing spike (1.9 g at normal)
      landing: 1 + 0.5 * f,        // g: landing after a weightless moment (1.5 g)
      freefall: 1 - 0.6 * f,       // g: "weightless" moment during a jump (0.4 g)
      stepPeak: 1 + 0.3 * f,       // g: step / stomp (1.3 g)
      swing: 400 * f,              // °/s: sword swing
      stillGyro: 20 / f,           // °/s: still if slower than this
      stillAccel: 0.07 / f,        // g: still if |a| within 1 ± this
      active: 0.25 * f,            // activity level that counts as "moving"
      yawDeadband: 15,             // °/s ignored to stop drift
    };
  }
  reset() {
    this.lastT = 0; this.lastJump = this.lastStep = this.lastSwing = this.freeAt = -1e9;
    this.yawDeg = 0; this.stillFor = 0; this.activity = 0; this.activeTime = 0; this.ref = null; this.tilt = 0;
  }
  setReference(f) { this.ref = f ? f.up.slice() : null; this.yawDeg = 0; this.activeTime = 0; this.stillFor = 0; }
  // returns array of events: {type:'jump'|'step'|'swing', strength}
  feed(f) {
    const T = this.T, ev = [];
    const dt = this.lastT ? Math.min(0.1, (f.t - this.lastT) / 1000) : 1 / 52;
    this.lastT = f.t;
    this.activity += ((f.linMag + f.gyroMag / 300) - this.activity) * 0.1;
    if (this.activity > T.active) this.activeTime += dt; // seconds of movement since setReference

    if (f.aMag < T.freefall) this.freeAt = f.t;
    const fromFreefall = f.t - this.freeAt < 600 && f.aMag > T.landing;
    if ((f.aMag > T.jumpPeak || fromFreefall) && f.t - this.lastJump > 450) {
      this.lastJump = f.t; ev.push({ type: 'jump', strength: f.aMag });
    }
    if (f.aMag > T.stepPeak && f.t - this.lastStep > 250) { this.lastStep = f.t; ev.push({ type: 'step', strength: f.aMag }); }
    if (f.gyroMag > T.swing && f.t - this.lastSwing > 300) { this.lastSwing = f.t; ev.push({ type: 'swing', strength: f.gyroMag }); }

    if (Math.abs(f.yaw) > T.yawDeadband) this.yawDeg += f.yaw * dt;
    const still = f.gyroMag < T.stillGyro && Math.abs(f.aMag - 1) < T.stillAccel;
    this.stillFor = still ? this.stillFor + dt : 0;
    if (!this.ref) this.ref = f.up.slice();
    const c = Math.max(-1, Math.min(1, f.up[0] * this.ref[0] + f.up[1] * this.ref[1] + f.up[2] * this.ref[2]));
    this.tilt = Math.acos(c) * 180 / Math.PI;
    return ev;
  }
}
