# きょうりゅうさんすう

**公開アプリ（GitHub Pages）**：https://kumata4-del.github.io/dino-math/

6歳の男の子（年長〜小学1年生）のための、恐竜と算数のゲーム。ブラウザだけで動き、広告、外部リンク、外部との通信はありません。

- **たまご はっくつ**：5問とくと、たまごが割れて恐竜が生まれる。まれにレアカラー。
- **バトル**：相棒の恐竜と、メテオややみの恐竜に算数で立ち向かう。負けることはない。
- **ずかん**：全14種。さわると動いて吠え、ひらがなのまめちしきが読める。

遊ぶには `docs/` を静的サイトとして公開するか、手元で `npx vite preview --outDir docs`。一度開けば、次からは電波がなくても遊べます。

保護者向けの画面は、ホーム左上の小さな「おとな」を長押しすると開きます（今日解いた問題数、苦手な計算、むずかしさ、データの初期化）。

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

仕様は `SPEC.md`、決めた理由は `DECISIONS.md`、引き継ぎは `HANDOFF.md`。
