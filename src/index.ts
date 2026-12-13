export type ImpressionEvent =
  | { readonly type: "show"; readonly id: string; readonly baseline?: number; readonly challenger?: number }
  | { readonly type: "like" | "favorite"; readonly id: string; readonly on?: boolean }
  | { readonly type: "skip" | "leave"; readonly id: string };

export type Interval = readonly [lower: number, upper: number];

export interface Cohort {
  readonly shown: number;
  readonly positives: number;
  readonly negatives: number;
  readonly unresolved: number;
  readonly unscored: number;
}

export interface EvaluationOptions {
  readonly minimumPositives?: number;
  readonly minimumNegatives?: number;
  readonly bootstrapSamples?: number;
  readonly confidence?: number;
  readonly seed?: number;
}

export type Evaluation =
  | { readonly status: "insufficient"; readonly cohort: Cohort }
  | { readonly status: "measured"; readonly cohort: Cohort;
      readonly baseline: number; readonly challenger: number; readonly delta: number;
      readonly intervals: { baseline: Interval; challenger: Interval; delta: Interval } };

type ScorePair = readonly [baseline: number, challenger: number];
type Show = Extract<ImpressionEvent, { type: "show" }>;

interface State {
  show?: Show;
  like?: boolean;
  favorite?: boolean;
  resolved?: boolean;
}

export function rocAuc(positives: readonly number[], negatives: readonly number[]): number | null {
  const rows = [...positives.map((score) => ({ score, positive: 1 })),
    ...negatives.map((score) => ({ score, positive: 0 }))];
  if (rows.some(({ score }) => !Number.isFinite(score))) throw new RangeError("scores must be finite");
  if (!positives.length || !negatives.length) return null;
  rows.sort((a, b) => a.score - b.score);
  let lowerNegatives = 0;
  let concordance = 0;
  for (let i = 0; i < rows.length;) {
    let j = i;
    let blockPositives = 0;
    while (j < rows.length && rows[j].score === rows[i].score) blockPositives += rows[j++].positive;
    const blockNegatives = j - i - blockPositives;
    concordance += blockPositives * (lowerNegatives + 0.5 * blockNegatives);
    lowerNegatives += blockNegatives;
    i = j;
  }
  return concordance / (positives.length * negatives.length);
}

function randomStream(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function compare(positives: readonly ScorePair[], negatives: readonly ScorePair[]) {
  // Both classes have at least one observation by construction.
  const baseline = rocAuc(positives.map((x) => x[0]), negatives.map((x) => x[0]))!;
  const challenger = rocAuc(positives.map((x) => x[1]), negatives.map((x) => x[1]))!;
  return { baseline, challenger, delta: challenger - baseline };
}

function interval(values: number[], confidence: number): Interval {
  values.sort((a, b) => a - b);
  const quantile = (p: number) => {
    const index = (values.length - 1) * p;
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    return values[lower] + (values[upper] - values[lower]) * (index - lower);
  };
  return [quantile((1 - confidence) / 2), quantile((1 + confidence) / 2)];
}

export function evaluateImpressions(events: Iterable<ImpressionEvent>, options: EvaluationOptions = {}): Evaluation {
  const { minimumPositives = 30, minimumNegatives = 30, bootstrapSamples = 1000,
    confidence = 0.95, seed = 42 } = options;
  if ([minimumPositives, minimumNegatives, bootstrapSamples].some((x) => !Number.isSafeInteger(x) || x < 1) ||
      !Number.isSafeInteger(seed) || !(confidence > 0 && confidence < 1)) {
    throw new RangeError("invalid cohort minimums, bootstrap count, confidence, or seed");
  }
  const states = new Map<string, State>();
  for (const event of events) {
    if (!event.id.trim()) throw new RangeError("impression IDs must be nonempty");
    const state = states.get(event.id) ?? {};
    if (event.type === "show") {
      if (state.show && (!Object.is(state.show.baseline, event.baseline) ||
          !Object.is(state.show.challenger, event.challenger))) {
        throw new RangeError(`conflicting show records for ${event.id}`);
      }
      state.show = { ...event };
    } else if (event.type === "like" || event.type === "favorite") {
      state[event.type] = event.on ?? true;
    } else {
      state.resolved = true;
    }
    states.set(event.id, state);
  }

  const positives: ScorePair[] = [];
  const negatives: ScorePair[] = [];
  let shown = 0;
  let unresolved = 0;
  let unscored = 0;
  for (const { show, like, favorite, resolved } of states.values()) {
    if (!show) continue;
    shown += 1;
    const positive = like || favorite;
    if (!positive && !resolved) { unresolved += 1; continue; }
    const { baseline, challenger } = show;
    if (baseline === undefined || challenger === undefined ||
        !Number.isFinite(baseline) || !Number.isFinite(challenger)) { unscored += 1; continue; }
    (positive ? positives : negatives).push([baseline, challenger]);
  }

  const cohort = { shown, positives: positives.length, negatives: negatives.length, unresolved, unscored };
  if (positives.length < minimumPositives || negatives.length < minimumNegatives) {
    return { status: "insufficient", cohort };
  }

  const random = randomStream(seed);
  const sample = (rows: readonly ScorePair[]) => rows.map(() => rows[Math.floor(random() * rows.length)]);
  const draws = Array.from({ length: bootstrapSamples }, () => compare(sample(positives), sample(negatives)));
  const intervals = {
    baseline: interval(draws.map((x) => x.baseline), confidence),
    challenger: interval(draws.map((x) => x.challenger), confidence),
    delta: interval(draws.map((x) => x.delta), confidence),
  };
  return { status: "measured", cohort, ...compare(positives, negatives), intervals };
}
