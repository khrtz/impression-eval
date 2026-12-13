import { evaluateImpressions } from "../dist/index.js";

let state = 3704;
function unit() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
}
const events = [];
for (let i = 0; i < 230; i++) {
  const id = String(i);
  const engaged = unit() < 0.42;
  const baseline = unit() + 0.16 * Number(engaged);
  const challenger = unit() + 0.32 * Number(engaged);
  events.push(i % 19 === 0 ? { type: "show", id, baseline } : { type: "show", id, baseline, challenger });
  if (i % 13 !== 0) events.push({ type: engaged ? "like" : "leave", id });
}
const result = evaluateImpressions(events, { bootstrapSamples: 600, seed: 10 });
if (process.argv.includes("--json")) console.log(JSON.stringify(result));
else console.log(JSON.stringify(result, null, 2));
