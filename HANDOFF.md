# 引き継ぎ

最終更新: 2026-12-29（全機能完成、独立レビューの S2 4件も修正済み、`main` にローカルコミット済み、push はしていない）

## いまの状態

- `docs/` は `npx vite build --base=./ --outDir docs` の結果で、そのまま GitHub Pages などに置ける。コミットに含める。
- 単体テスト28件: `npm test`（直列）。算数の範囲とくりあがり・くりさがり、重複、ヒントの数、孵化、レア、バトル、保存、フォントの網羅、恐竜のモデルと動き、`docs/` のオフライン再ビルド一致、Service Worker。
- 実 Chrome: `python -X utf8 tests/e2e.py`。PC 共有のロック（`C:\Users\kumat\orca\projects\.chrome_webgl.lock`。`CHROME_LOCK` で変えられる）を取るので、ほかの案件が使っている間は待つ。3画角で最後まで遊び、例外、コンソール、外部通信、はみ出し、文字の重なり、小さすぎるボタンを調べる。`--shots work/shots` で全画面の画像が残る。
- 敵対的レビューを3回（5人、3人、2人。2回目からは指摘ごとに反証役つき）行い、出た指摘はすべて直した。3回目に残っていたのは S3 が4件だけ。その後の独立レビュー（Astra）の S2 4件は、落ちるテストを先に書いてから直した（`tests/questions.test.ts`、`tests/progress.test.ts`、`tests/e2e.py` の slip）。3画角のほか 320×568、360×640、568×320、667×375、800×300、829×690、960×945、1024×768 でも画面を目で見た。

## 直すときの入口

| 直したいもの | 見る場所 |
|---|---|
| 名前（ブランド） | `src/brand.ts` だけ |
| 問題、むずかしさ | `src/core/questions.ts` |
| ヒントの絵と文 | `src/core/hint.ts` |
| 孵化の順番、レアの出やすさ、敵の順番と体力 | `src/core/egg.ts`、`src/core/battle.ts` |
| 恐竜の名前、色、わざ、まめちしき | `src/dino/species.ts` |
| 恐竜の形 | `tools/sculpt/species/<名前>.ts` → `node tools/sculpt.ts <名前>` |
| 動き | `src/dino/moves.ts` |
| うろこ、目、レアの質感 | `src/dino/skin.ts` |
| 背景 | `tools/backdrop.ts` → `python -X utf8 tools/backdrop.py` |
| 音 | `src/sound.ts` |
| 画面 | `src/ui/`、`src/style.css` |

- 形、色、質感を変えたら `python -X utf8 tools/posters.py` で図鑑の絵とアイコンを焼き直す。
- 文字を足したら `python -X utf8 tools/make_fonts.py`（`pip install fonttools brotli`。元のフォントを Google Fonts から取るので、このときだけ通信する）。忘れると `tests/fonts.test.ts` が落ちる。
- 直したら `npm test` → ビルド → `python -X utf8 tests/e2e.py` の順に通す。

## 確かめていないこと

- スマホやタブレットの実機と、Safari、Firefox。試したのは Windows の Chrome だけ。
- 実機での速さ。フレームが遅れると解像度を自動で下げる作りだが、古い端末では試していない。
- 音は波形と大きさを数値で確かめただけで、人の耳では聞いていない。
- 6歳の子に実際に遊んでもらっていない。

## 分かっている限界

- 320×568 や高さ320以下の横画面では、ヒントのたまごが 20〜25px と小さい。保護者の画面は枠の中が動く。
- 初回は約6MBを読み込む。オフラインで動くのは、その読み込みが終わってから。
- 記録は端末のブラウザの中だけにある。ブラウザのデータを消すと記録も消える。複数の子どもの切り替えはない。
- iPhone は消音スイッチが入っていると音が出ないことがある（Web Audio の制約）。
