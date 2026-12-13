import assert from "node:assert/strict";
import test from "node:test";
import { evaluateImpressions, rocAuc } from "../dist/index.js";

test("ROC AUC gives half credit to score ties and rejects invalid scores", () => {
  assert.equal(rocAuc([1, 2], [0, 1, 3]), 7 / 12);
  assert.equal(rocAuc([7], [7]), 0.5);
  assert.equal(rocAuc([7], []), null);
  assert.throws(() => rocAuc([NaN], [4]), /finite/);
});

test("event joining handles reversals, duplicate shows, and missing scores", () => {
  const events = [
    { type: "like", id: "a" }, { type: "favorite", id: "a" },
    { type: "show", id: "a", baseline: 0, challenger: 1 },
    { type: "show", id: "a", baseline: 0, challenger: 1 },
    { type: "like", id: "a", on: false },
    { type: "show", id: "b", baseline: 1, challenger: 0 },
    { type: "skip", id: "b" }, { type: "show", id: "c" },
    { type: "show", id: "d", baseline: 4 }, { type: "leave", id: "d" },
    { type: "skip", id: "never-shown" },
  ];
  assert.equal(evaluateImpressions(events).status, "insufficient");
  const result = evaluateImpressions(events, { minimumPositives: 1, minimumNegatives: 1, bootstrapSamples: 10 });
  assert.deepEqual(result.cohort, { shown: 4, positives: 1, negatives: 1, unresolved: 1, unscored: 1 });
  assert.equal(result.delta, 1);
  assert.deepEqual(result.intervals.delta, [1, 1]);
  assert.throws(() => evaluateImpressions([...events, { type: "show", id: "a", baseline: 8 }]), /conflicting/);
});

test("paired bootstrap cancels identical models on every resample", () => {
  const events = Array.from({ length: 40 }, (_, i) => [
    { type: "show", id: String(i), baseline: i % 11, challenger: i % 11 },
    { type: i % 2 ? "like" : "skip", id: String(i) },
  ]).flat();
  const options = { minimumPositives: 1, minimumNegatives: 1, bootstrapSamples: 40, seed: 21 };
  const result = evaluateImpressions(events, options);
  assert.deepEqual(result, evaluateImpressions(events, options));
  assert.deepEqual(result.intervals.delta, [0, 0]);
});
