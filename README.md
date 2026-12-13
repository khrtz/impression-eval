# Impression Eval

[English](README.en.md) · [CI](https://github.com/khrtz/impression-eval/actions/workflows/ci.yml) · [Releases](https://github.com/khrtz/impression-eval/releases)

![同じ合成表示ログで、基準モデルと候補モデルの ROC AUC と信頼区間を比較する](docs/overview.png)

推薦候補を実際に表示したログから、2つのランキングスコアの ROC AUC を同じ母集団で評価する TypeScript ライブラリです。未確定の表示を除外し、対応付きブートストラップで差の信頼区間を計算します。

## インストール

Node.js 22 以上。ESM 形式で、実行時の依存パッケージはありません。

```sh
npm install https://github.com/khrtz/impression-eval/releases/download/v0.1.0/khrtz-impression-eval-0.1.0.tgz
```

## 使い方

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

- 表示 ID でイベントを照合します。最終状態に有効な like または favorite があれば正例、反応がなく skip または leave で確定していれば負例です。
- 両モデルに有限のスコアがある表示だけを同じ標本で比較します。正例・負例が所定数に届かなければ `insufficient` を返します。既定は各30件です。
- 表示済みの母集団に関する識別性能を測ります。表示選択や表示位置の偏りは補正されないため、モデル変更が反応に与える因果効果の推定には A/B テスト等が必要です。

## デモとテスト

図は合成入力を使ったデモの実行結果です。 [デモのソース](examples/demo.mjs)

```sh
npm ci
npm test
npm run demo
```

[MIT License](LICENSE)
