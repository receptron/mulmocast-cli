# fix: mermaid 13 で図の画像出力が時間切れになる

#1695

## 原因

- `assets/html/mermaid.html` は `mermaid` を版の指定なしで CDN から読むため、13.0.0 の公開と同時に切り替わった。
- 13系は、生成した SVG 自体に `mermaid` という class を付ける（12系は付けない）。
- `renderHTMLToImage` は「すべての `.mermaid` の中に `svg` がある」ことを待つ。SVG 自身も `.mermaid` に一致し、
  その中に `svg` は無いので、描画が済んでいても条件が成り立たない。

## 直し方

- 待つ対象を図の入れ物だけにする（`.mermaid:not(svg, svg *)`）。図の中の要素が同じ class を持っていても数えない。
- 判定を `src/utils/mermaid_render_wait.ts` に切り出し、CDN に頼らずに試験できるようにする。
- 12系と13系が残す形、未描画、一部だけ描画、図なしを試験する。`renderHTMLToImage` を通した試験も1つ置く。

## 確かめること

- `.mermaid` 向けの CSS が SVG にも当たるようになるので、12系と13系の出力画像を並べて、位置と大きさを見る。

## 含めないこと

- CDN の版の固定。再発防止にはなるが、`render_network_policy.ts` の許可一覧にも関わる別の判断なので分ける。
