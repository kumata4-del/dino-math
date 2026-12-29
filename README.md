# きょうりゅう クエスト

**公開アプリ（GitHub Pages）**：https://kumata4-del.github.io/dino-math/

さんすう・パズル・かんじ・こくご。6歳の男の子（年長〜小学1年生）のための、恐竜と学ぶゲーム。ブラウザだけで動き、広告、外部リンク、外部との通信はありません。

6つのジャンルと、その「ぜんぶ」から選べます。

| ジャンル | 出てくる問題 |
|---|---|
| けいさん | 足し算、引き算、くりあがり、くりさがり、あなうめ |
| くうかん | 積み木の数、化石のかたち合わせ、上から見た形、影、島の地図、鏡うつし |
| じょうほう | 並びの決まり、比べっこ推理、天びん、グラフ、数の並び |
| たんさく | 迷路、あみだくじ、矢印の道、マス目のパズル、合わせていくつ |
| かんじ | 小学1年生の80字の読みと字さがし |
| こくご | 反対のことば、仲間さがし、文の穴うめ、しりとり、短いお話 |

- **たまご はっくつ**：5問とくと、たまごが割れて恐竜が生まれる。まれにレアカラー。
- **バトル**：相棒の恐竜と、メテオややみの恐竜に、正解して立ち向かう。負けることはない。
- **ずかん**：全14種。さわると動いて吠え、ひらがなのまめちしきが読める。

遊ぶには `docs/` を静的サイトとして公開するか、手元で `npx vite preview --outDir docs`。一度開けば、次からは電波がなくても遊べます。

保護者向けの画面は、ホーム左上の小さな「おとな」を長押しすると開きます（今日解いた問題数、ジャンル別の正答率と苦手な問題、出題するジャンル、むずかしさ、データの初期化）。

## 開発

Node 22.18 以上。`tools/` と `tests/e2e.py` は Windows、Chrome、Python（`pip install playwright pillow`）が要る。

```sh
npm ci
npm run dev
npm test                                          # 単体テスト（直列）
npx tsc --noEmit
npx vite build --base=./ --outDir docs
python -X utf8 tests/e2e.py                       # 実 Chrome。共有ロックを取って 1 本だけ動く
```

恐竜を直すときは `tools/sculpt/species/<名前>.ts` → `node tools/sculpt.ts <名前>` → `python -X utf8 tools/look.py <名前> work/x.png` で見る → `python -X utf8 tools/posters.py <名前>` → ビルド。文字を足したら `python -X utf8 tools/make_fonts.py`。

問題の絵や文を直すときは、`python -X utf8 tools/boards.py work/boards` で全種類の画面を1枚ずつ見て、`--check` で全部の漢字・お話・文とたくさんのパズルが画面に収まるかを調べる（`--views` で大きさを選べる）。

仕様は `SPEC.md`、決めた理由は `DECISIONS.md`、引き継ぎは `HANDOFF.md`。
