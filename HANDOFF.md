# 引き継ぎ

最終更新: 2026-12-30（3.1.0、Phase 4 完成：BGM 3曲。`main` にローカルコミット済み。push はしていない。公開はオーナーの確認のあと）

## いまの状態

- `docs/` は `npx vite build --base=./ --outDir docs` の結果で、そのまま GitHub Pages などに置ける。コミットに含める。
- メダルのごほうびは、記録の `medals` だけから決まる（`src/core/rewards.ts`）。2.0.0 までの記録もそのまま読め、もう3個以上持っていれば、その分は開いた瞬間に手に入っている。お祝いはホームの「ごほうびが きたよ！」から見られる。
- BGM は `src/sound.ts` の後ろ半分。どの画面でどの曲かは `src/app.ts` の `song`（書かなければ `home`）。
- 単体テスト86件: `npm test`（直列、約15秒）。全ジャンルの問題を別に書いた解き方で解き直して正解が1つだけかを調べ、描いた盤面の SVG も読み返して数え直す。ほかに、80字の読み（別に書いた表と照合）、漢字の混入、フォントの網羅、1.0.0 と 2.0.0 の記録の引き継ぎ、孵化、バトル、ごほうびの順番、恐竜のモデル、全16種の頭と王冠のすきま、`docs/` のオフライン再ビルド一致。
- 実 Chrome: `python -X utf8 tests/e2e.py`（部分は dig slip fight genres medals gifts hole book adult offline music sound、画面は `--views pc,tate,yoko`）。PC 共有のロック（`C:\Users\kumat\orca\projects\.chrome_webgl.lock`。`CHROME_LOCK` で変えられる）を取るので、ほかの案件が使っている間は列に並んで待ち、9分で空かなければ `TimeoutError`。3画角で最後まで遊び、例外、コンソール、外部通信、はみ出し、文字の重なり、小さすぎるボタンを調べる。`--shots work/shots` で全画面の画像が残る。
- 全問の見た目: `python -X utf8 tools/boards.py work/boards --check --views tate,yoko,pc,360x640,320x568,...`。漢字・お話・文のすべてと数百のパズルを、ヒントありとなしで並べ、はみ出しと重なりを数える。
- 敵対的レビュー（Phase 3）は3回（状態・描画・子どもの目・証拠の4方面、仕上がりのコードと注文書の突き合わせ、画面写真だけ）。確かめられた指摘はすべて直した。前の版からあった3つの不具合も直した：幅320〜360pxで音のボタンがはみ出す、口を大きく開けたトリケラ・ステゴ・パラサの口の中に黒いトゲが立つ、吠えたときの息が口より下に出る。
- 敵対的レビュー（Phase 2）は4回。査読役と、指摘を疑う反証役に分け、確かめられた指摘はすべて直した。4回目は画面写真だけを見て114問を解き、全問がゲームの正解と一致した。ほかに、コードをわざと43か所壊し、単体テストがどれも見つけることを確かめた。
- 独立レビュー（Astra）の S2 1件も修正済み：「かんじ」のふつうで、似た字が2つ以上並ぶことがあった。似た字の組は `src/core/kanji.ts` の表の最後の欄で、片方の字の欄にしか書いていなくても、もう片方の問題で「似ていない字」には混ざらない。

## 直すときの入口

| 直したいもの | 見る場所 |
|---|---|
| 名前（ブランド） | `src/brand.ts`（`README.md` の見出しも。`tests/site.test.ts` が見張る） |
| けいさんの問題、むずかしさ | `src/core/questions.ts` |
| くうかん・じょうほう・たんさくの問題 | `src/core/space.ts`、`info.ts`、`search.ts`（種類を足したら `course.ts` の `PUZZLES` にも。`grownup.ts` の `KINDS` に名前がないと `tsc` が止める） |
| かんじの読み、例文、ヒント | `src/core/kanji.ts` の表 |
| こくごのことば、文、お話 | `src/core/words.ts`、`src/core/stories.ts` |
| ミックスの混ぜかた | `src/core/course.ts` の `mixOf` |
| 絵（もの、場面） | `src/ui/things.ts` → `python -X utf8 tools/boards.py work/boards --pictures` で見る（枠から切れた絵があれば名前が出る） |
| 問題の盤面とヒントの絵 | `src/ui/boards.ts` → `python -X utf8 tools/boards.py work/boards` で見て、`--check` で全問を調べる |
| ヒントの絵と文 | `src/core/hint.ts` |
| 孵化の順番、レアの出やすさ、敵の順番と体力 | `src/core/egg.ts`、`src/core/battle.ts` |
| メダルのごほうび（いくつで何か） | `src/core/rewards.ts` の `REWARDS`。お祝いの演出と「あと ○こ」は `src/ui/prize.ts` |
| 王冠の形、頭の上の場所 | `src/dino/crown.ts`、`src/dino/species.ts` の `crown` → `python -X utf8 tools/look.py trex,spino work/x.png --views crown,crown-front,crown-back,roar@0.5 --crown` で見る |
| 必殺技の光と名前 | `src/scene/blast.ts`、`src/dino/species.ts` の `special`、流れは `src/ui/actors.ts` の `special` |
| 恐竜の名前、色、わざ、まめちしき | `src/dino/species.ts` |
| 恐竜の形 | `tools/sculpt/species/<名前>.ts` → `node tools/sculpt.ts <名前>` |
| 動き | `src/dino/moves.ts` |
| うろこ、目、レアの質感 | `src/dino/skin.ts` |
| 背景 | `tools/backdrop.ts` → `python -X utf8 tools/backdrop.py` |
| 効果音、鳴き声、BGM の音量と切り替え | `src/sound.ts`（`QUIET` が BGM の音量） |
| BGM の曲 | `src/assets/bgm/` の MP3 を同じ名前で置きかえる。付いている情報を外すコマンドは `tests/music.test.ts` の最後 |
| 画面 | `src/ui/`、`src/style.css` |

- 形、色、質感を変えたら `python -X utf8 tools/posters.py` で図鑑の絵とアイコンを焼き直す。
- 文字を足したら `python -X utf8 tools/make_fonts.py`（`pip install fonttools brotli`。元のフォントを Google Fonts から取るので、このときだけ通信する）。忘れると `tests/fonts.test.ts` が落ちる。
- 直したら `npm test` → ビルド → `python -X utf8 tests/e2e.py` の順に通す。

## 確かめていないこと

- スマホやタブレットの実機と、Safari、Firefox。試したのは Windows の Chrome だけ。
- 実機での速さ。フレームが遅れると解像度を自動で下げる作りだが、古い端末では試していない。
- 効果音と、BGM と重ねたときのバランスは、波形と大きさを数値で確かめただけで、人の耳では聞いていない。
- 6歳の子に実際に遊んでもらっていない。

## 分かっている限界

- 漢字の字形は丸ゴシックで、教科書の字とは細かい形が違う（「八」の右上の横線など）。
- 320×568 や高さ320以下の横画面では、ヒントのたまごが 20〜25px と小さい。568×320 の横画面では、図鑑のカードの幅が 60px になる。保護者の画面は枠の中が動く。
- 初回は約9MBを読み込む。オフラインで動くのは、その読み込みが終わってから。
- 記録は端末のブラウザの中だけにある。ブラウザのデータを消すと記録も消える。複数の子どもの切り替えはない。
- iPhone は消音スイッチが入っていると音が出ないことがある（Web Audio の制約）。
