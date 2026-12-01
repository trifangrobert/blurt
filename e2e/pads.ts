import { expect, test as base, type Locator, type Page } from '@playwright/test';

type Spy = { starts: number[]; live: Set<unknown>; most: number; contexts: AudioContext[] };
declare global { interface Window { spy: Spy } }

/** Notes every sound that is played, but not the ones that are only mixed. */
function spy() {
  const s: Spy = window.spy = { starts: [], live: new Set(), most: 0, contexts: [] };
  const Real = window.AudioContext;
  window.AudioContext = class extends Real { constructor(o?: AudioContextOptions) { super(o); s.contexts.push(this); } };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
    if (!(this.context instanceof OfflineAudioContext)) {
      s.starts.push(this.buffer!.duration);
      s.live.add(this);
      s.most = Math.max(s.most, s.live.size);
      this.addEventListener('ended', () => s.live.delete(this));
    }
    return start.apply(this, args);
  };
}

export class Sound {
  constructor(readonly data: number[], readonly rate: number) {}
  get seconds() { return this.data.length / this.rate; }
  private part(from: number, to: number) { return this.data.slice(Math.max(0, Math.round(from * this.rate)), Math.round(to * this.rate)); }
  peak(from: number, to: number) { return this.part(from, to).reduce((m, x) => Math.max(m, Math.abs(x)), 0); }
  pitch(at: number) {
    const p = this.part(at, at + 0.1);
    let n = 0;
    for (let i = 1; i < p.length; i++) if (p[i - 1] < 0 && p[i] >= 0) n++;
    return n / 0.1;
  }
  onset(from = 0) { return this.data.findIndex((x, i) => i >= from * this.rate && Math.abs(x) > 0.05) / this.rate; }
}

export class Pads {
  readonly group: Locator; readonly all: Locator; readonly blocks: Locator; readonly audio: Locator; readonly dialog: Locator; readonly effects: Locator; readonly effectsOn: Locator;
  constructor(readonly page: Page) {
    this.group = page.getByRole('group', { name: /^(Pads|Choose a pad to change)$/ });
    this.all = this.group.getByRole('button');
    this.blocks = page.locator('.blocks i');
    this.audio = page.locator('.mashup audio');
    this.dialog = page.getByRole('dialog', { name: 'Choose a sound' });
    this.effects = page.getByRole('group', { name: 'Effect', exact: true });
    this.effectsOn = page.getByRole('switch', { name: 'Effects on' });
  }
  async open() {
    await this.page.goto('/pads');
    await this.loaded();
  }
  async loaded() {
    await expect(this.all).toHaveCount(12);
    await expect(this.group.locator('[aria-busy=true]')).toHaveCount(0);
  }
  pad(name: string) { return this.group.getByRole('button', { name, exact: true }); }
  button(name: string) { return this.page.getByRole('button', { name, exact: true }); }
  /** A touch in the middle, without first waiting for the pad to stand still. */
  async tap(pad: Locator | string) {
    const box = (await (typeof pad === 'string' ? this.pad(pad) : pad).boundingBox())!;
    await this.page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  }
  names = () => this.all.locator('span').allTextContents();
  labels = () => this.all.evaluateAll((all) => all.map((p) => p.querySelector('small')?.textContent ?? ''));
  starts = () => this.page.evaluate(() => window.spy.starts);
  live = () => this.page.evaluate(() => window.spy.live.size);
  /** How long the sound is that this pad plays. */
  async plays(pad: Locator | string) {
    const before = (await this.starts()).length;
    await this.tap(pad);
    await expect.poll(async () => (await this.starts()).length).toBe(before + 1);
    const seconds = (await this.starts()).at(-1)!;
    await this.silence();
    return seconds;
  }
  async silence() {
    const stop = this.button('Stop');
    if (await stop.isEnabled()) await stop.tap();
    await expect.poll(this.live).toBe(0);
  }
  async record() {
    await this.button('Record').tap();
    await expect(this.page.getByText('Tap a pad to start')).toBeVisible();
  }
  async stop() {
    await this.button('Stop recording').tap();
    await expect(this.audio).toBeAttached();
  }
  async recorded() {
    const { data, rate } = await this.audio.evaluate(async (el) => {
      const file = await (await fetch((el as HTMLAudioElement).src)).arrayBuffer(), view = new DataView(file);
      const channels = view.getUint16(22, true), rate = view.getUint32(24, true), out: number[] = [];
      for (let at = 44; at + 2 <= file.byteLength; at += 2 * channels) out.push(view.getInt16(at, true) / 32768);
      return { data: out, rate };
    });
    return new Sound(data, rate);
  }
  /** Records one pad for `seconds`. */
  async take(pad: string, seconds: number) {
    await this.record();
    await this.tap(pad);
    await this.page.waitForTimeout(seconds * 1000);
    await this.stop();
    const sound = await this.recorded();
    await this.button('Discard').tap();
    return sound;
  }
  async choose(pad: Locator, title: string) {
    await this.button('Change pads').tap();
    await this.tap(pad);
    await this.dialog.getByRole('button', { name: title, exact: true }).tap();
    await expect(this.dialog).toBeHidden();
    await this.button('Done changing pads').tap();
  }
  async paint(effect: string, pad: Locator | string) {
    await this.button('Effects').tap();
    await this.effects.getByRole('button', { name: effect }).tap();
    const seconds = await this.plays(pad);
    await this.button('Done with effects').tap();
    return seconds;
  }
  /** Nothing to scroll, and no text cut off in the buttons. */
  async fits() {
    // Not innerWidth: on phones it grows with what does not fit.
    const [wide, high, cut] = await this.page.evaluate((size) => {
      const d = document.documentElement;
      return [d.scrollWidth - size.width, Math.max(0, d.scrollHeight - size.height), [...document.querySelectorAll('.pad-bar .btn, .effects button, .chip')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent)];
    }, this.page.viewportSize()!);
    expect([wide, high, cut]).toEqual([0, 0, []]);
  }
  /** Presses at `from`, moves in steps, rests and lifts. */
  async drag(from: Locator, x: number, y: number, end: 'touchEnd' | 'touchCancel' = 'touchEnd') {
    const b = (await from.boundingBox())!, fx = b.x + b.width / 2, fy = b.y + b.height / 2;
    const cdp = await this.page.context().newCDPSession(this.page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', at?: [number, number]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    await send('touchStart', [fx, fy]);
    for (const k of [0.25, 0.6, 1]) await send('touchMove', [fx + (x - fx) * k, fy + (y - fy) * k]);
    // Lifting while still moving is a flick, and Chrome on Linux sends no click for the tap after one.
    await this.page.waitForTimeout(200);
    await send(end);
    await cdp.detach();
  }
  async twoFingers(a: string, b: string) {
    const at = async (name: string, id: number) => { const r = (await this.pad(name).boundingBox())!; return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }; };
    const cdp = await this.page.context().newCDPSession(this.page), one = await at(a, 1), two = await at(b, 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [one] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [one, two] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }
}

export const test = base.extend<{ pads: Pads }>({
  pads: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', (e) => errors.push(e));
    await page.addInitScript(spy);
    const pads = new Pads(page);
    await pads.open();
    await use(pads);
    expect(errors).toEqual([]);
  },
});
export { expect };
/** From small to large phones. */
export const SIZES = [[320, 568], [375, 667], [390, 844]] as const;
