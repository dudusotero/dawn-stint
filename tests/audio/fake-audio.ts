/**
 * A stand-in for the browser's audio that really mixes (spec 020, research R3): sources, gains and the
 * scheduled values of their params, followed over time as Web Audio does, 128 samples at a time. The
 * time stands still until `advance`; what reaches a node can be recorded with `record`.
 */
const BLOCK = 128;

type ParamEvent = { at: number; value: number; tau: number | null };

export class FakeParam {
  /** The value as last set, whatever way it was scheduled. */
  #last: number;
  #now: number;
  #target: { value: number; tau: number } | null = null;
  #events: ParamEvent[] = [];
  readonly inputs = new Set<FakeNode>();
  constructor(value = 1) {
    this.#last = this.#now = value;
  }
  get value() {
    return this.#last;
  }
  set value(value: number) {
    this.#last = this.#now = value;
    this.#target = null;
  }
  cancelScheduledValues(at: number) {
    this.#events = this.#events.filter((e) => e.at < at);
  }
  setValueAtTime(value: number, at: number) {
    this.#last = value;
    this.#events.push({ at, value, tau: null });
  }
  setTargetAtTime(value: number, at: number, tau: number) {
    this.#last = value;
    this.#events.push({ at, value, tau });
  }
  /** The value of the sample at `time`, the next one after `step` seconds. */
  sample(time: number, step: number): number {
    while (this.#events.length > 0 && this.#events[0]!.at <= time + 1e-9) {
      const { value, tau } = this.#events.shift()!;
      if (tau === null) this.#now = value;
      this.#target = tau === null ? null : { value, tau };
    }
    const now = this.#now;
    if (this.#target !== null) {
      const { value, tau } = this.#target;
      this.#now = value + (now - value) * Math.exp(-step / tau);
    }
    return now;
  }
}

export class FakeNode {
  target: FakeNode | FakeParam | null = null;
  readonly targets = new Set<FakeNode | FakeParam>();
  readonly inputs = new Set<FakeNode>();
  readonly context: FakeContext;
  #block = -1;
  #out = new Float64Array(BLOCK);
  constructor(context: FakeContext) {
    this.context = context;
  }
  connect(target: FakeNode | FakeParam) {
    this.target = target;
    this.targets.add(target);
    target.inputs.add(this);
  }
  disconnect() {
    for (const target of this.targets) target.inputs.delete(this);
    this.targets.clear();
    this.target = null;
  }
  pull(block: number): Float64Array {
    if (this.#block !== block) {
      this.#block = block;
      this.#out.fill(0);
      this.process(this.#out, block);
    }
    return this.#out;
  }
  protected mixInputs(out: Float64Array, block: number) {
    for (const input of this.inputs) {
      const samples = input.pull(block);
      for (let i = 0; i < BLOCK; i++) out[i]! += samples[i]!;
    }
  }
  protected process(out: Float64Array, block: number) {
    this.mixInputs(out, block);
  }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam();
  protected override process(out: Float64Array, block: number) {
    this.mixInputs(out, block);
    const { sampleRate } = this.context;
    for (let i = 0; i < BLOCK; i++) {
      out[i]! *= this.gain.sample((block * BLOCK + i) / sampleRate, 1 / sampleRate);
    }
  }
}

export interface FakeBuffer {
  readonly length: number;
  readonly sampleRate: number;
  getChannelData(): Float32Array;
}

export class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null;
  loop = false;
  playbackRate = new FakeParam();
  onended: (() => void) | null = null;
  started = 0;
  stopped = false;
  #startAt = 0;
  #stopAt = Infinity;
  #position = 0;
  start(at = 0) {
    this.started += 1;
    this.#startAt = at;
  }
  stop(at = 0) {
    this.stopped = true;
    this.#stopAt = at;
  }
  /** Whether the source has come to its end by `time`. */
  endedBy(time: number): boolean {
    const done = !this.loop && this.#position >= (this.buffer?.length ?? 0);
    return this.started > 0 && (done || this.#stopAt <= time);
  }
  protected override process(out: Float64Array, block: number) {
    const { sampleRate } = this.context;
    const buffer = this.buffer!;
    const samples = buffer.getChannelData();
    const n = samples.length;
    // The rate is read once a block, with what is connected to it added.
    let rate = this.playbackRate.sample((block * BLOCK) / sampleRate, BLOCK / sampleRate);
    for (const input of this.playbackRate.inputs) rate += input.pull(block)[0]!;
    const step = (rate * buffer.sampleRate) / sampleRate;
    for (let i = 0; i < BLOCK; i++) {
      const time = (block * BLOCK + i) / sampleRate;
      if (time < this.#startAt - 1e-9 || time >= this.#stopAt) continue;
      if (this.#position >= n) {
        if (!this.loop) return;
        this.#position %= n;
      }
      const at = Math.floor(this.#position);
      const next = at + 1 < n ? samples[at + 1]! : this.loop ? samples[0]! : 0;
      out[i] = samples[at]! + (next - samples[at]!) * (this.#position - at);
      this.#position += step;
    }
  }
}

/** The browser's audio: suspended until `resume()`, keeping every source it is asked to play. */
export class FakeContext {
  static all: FakeContext[] = [];
  state = 'suspended';
  readonly sampleRate = 44100;
  readonly destination = new FakeNode(this);
  readonly buffers: FakeBuffer[] = [];
  readonly sources: FakeSource[] = [];
  #blocks = 0;
  constructor() {
    FakeContext.all.push(this);
  }
  get currentTime() {
    return (this.#blocks * BLOCK) / this.sampleRate;
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  createGain() {
    return new FakeGain(this);
  }
  createAnalyser() {
    return Object.assign(new FakeNode(this), { fftSize: 0, getFloatTimeDomainData: () => {} });
  }
  createBuffer(_channels: number, length: number, sampleRate: number): FakeBuffer {
    const samples = new Float32Array(length);
    const buffer = { length, sampleRate, getChannelData: () => samples };
    this.buffers.push(buffer);
    return buffer;
  }
  createBufferSource() {
    const source = new FakeSource(this);
    this.sources.push(source);
    return source;
  }
  /** Plays up to `time`, giving every block of each of `nodes` to `heard`. */
  advance(time: number, nodes: readonly FakeNode[], heard: (blocks: Float64Array[]) => void) {
    while (this.currentTime < time) {
      heard(nodes.map((node) => node.pull(this.#blocks)));
      this.#blocks += 1;
      for (const source of this.sources) {
        if (source.onended === null || !source.endedBy(this.currentTime)) continue;
        const { onended } = source;
        source.onended = null;
        onended();
      }
    }
  }
}
