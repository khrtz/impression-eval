# Impression Eval

[日本語](README.md) · [CI](https://github.com/khrtz/impression-eval/actions/workflows/ci.yml) · [Releases](https://github.com/khrtz/impression-eval/releases)

![Paired ROC AUC and bootstrap intervals for two rankers on the same synthetic impressions.](docs/overview.png)

Compare two rankings on the same exposed items using ROC AUC. Reconstruct outcomes from impression events and estimate uncertainty in the difference with paired, class-stratified bootstrap samples.

## Install

Node.js 22 or newer. ESM with no runtime dependencies.

```sh
npm install https://github.com/khrtz/impression-eval/releases/download/v0.1.0/khrtz-impression-eval-0.1.0.tgz
```

## Quickstart

```ts
import { evaluateImpressions } from "@khrtz/impression-eval";

const result = evaluateImpressions([
  { type: "show", id: "one", baseline: 0.35, challenger: 0.81 },
  { type: "like", id: "one" },
  { type: "show", id: "two", baseline: 0.60, challenger: 0.20 },
  { type: "skip", id: "two" },
], { minimumPositives: 1, minimumNegatives: 1 });

if (result.status === "measured") console.log(result.delta); // 1
```

- Join events by impression ID. An active like or favorite is positive. An unliked item resolved by a skip or leave is negative. Reaction toggles are applied in event order.
- Evaluate the same scored impressions for both models. Unresolved and unscored counts are reported separately. With fewer than the configured positives or negatives, the result is `insufficient` (default: 30 of each).
- The result describes discrimination over displayed items. It does not adjust for exposure selection or position bias; use an experiment for causal lift.

## Demo and tests

The figure uses outputs from the demo on synthetic inputs. [Demo source](examples/demo.mjs)

```sh
npm ci
npm test
npm run demo
```

[MIT License](LICENSE)
