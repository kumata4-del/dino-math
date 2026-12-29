import { pick, shuffle } from './dice.ts'
import type { Level, Random } from './questions.ts'
import { four, type Maker } from './quiz.ts'

/** The only file besides src/ui/grownup.ts that holds any kanji: the 80 of the first school year. */
export interface Kanji {
  char: string
  /** how it is read in the sentence */
  read: string
  /** every way to read it, so that none of them is offered as a wrong one */
  all: string[]
  before: string
  after: string
  hint: string
  /** the picture, see src/ui/things.ts */
  pic: string
  /** others that look or mean something like it */
  like: string
}
/** The ones a child meets first: numbers, nature, the body, sizes and colours. */
export const FIRST = 40

const ROWS: [char: string, reads: string, sentence: string, hint: string, pic: string, like: string][] = [
  ['一', 'いち いつ ひと いっ', '＿ばん つよい ティラノ', 'よこの ぼうが 1ぽん。かずの はじまり。', 'eggs1', '二三十'],
  ['二', 'に ふた じ', 'カルノの つのは ＿ほん', 'よこの ぼうが 2ほん。', 'eggs2', '一三土'],
  ['三', 'さん み みっ みつ', 'トリケラの つのは ＿ぼん', 'よこの ぼうが 3ぼん。', 'eggs3', '二一王'],
  ['四', 'よん し よ よっ', 'ステゴの あしは ＿ほん', '3の つぎの かず。', 'eggs4', '田口目'],
  ['五', 'ご いつ', 'たまごが ＿こ', 'かたほうの てに ある ゆびの かず。', 'eggs5', '王正三'],
  ['六', 'ろく む むい むっ ろっ', '＿さいの たんけんたい', '5の つぎの かず。', 'eggs6', '大文八'],
  ['七', 'なな しち なの', 'はねを ひろげて ＿メートル', '6の つぎの かず。にじの いろの かず。', 'eggs7', '九十千'],
  ['八', 'はち や やっ よう はっ', '＿ばんめの かせき', '7の つぎの かず。たこの あしの かず。', 'eggs8', '人入六'],
  ['九', 'きゅう く ここの', 'トリケラは ＿メートル', '10より 1つ すくない かず。', 'eggs9', '七力十'],
  ['十', 'じゅう じっ じゅっ とお と', 'テリジノは ＿メートル', 'りょうほうの てに ある ゆびの かず。', 'eggs10', '千土七'],
  ['日', 'ひ か にち じつ び ぴ に', '＿が のぼる ジャングル', 'まるい たいようの かたちから できたよ。', 'sun', '目白田'],
  ['月', 'つき げつ がつ づき', '＿が ひかる よる', 'よるの そらで ほそく なったり まるく なったり。', 'moon', '日目円'],
  ['火', 'ひ か ほ び', 'かざんの ＿が もえる', 'ほのおが もえあがる かたち。さわると あつい！', 'flame', '人水大'],
  ['水', 'みず すい', 'つめたい ＿を のむ', 'ながれる ようすの かたち。のどが かわいたら のむよ。', 'drop', '木小川'],
  ['木', 'き こ もく ぼく ぎ', 'たかい ＿の はっぱ', 'えだと ねっこが ある かたち。はっぱが つくよ。', 'tree', '本林大'],
  ['土', 'つち ど と', '＿から でた かせき', 'じめんから もりあがった かたち。かせきが うまって いるよ。', 'ground', '上十王'],
  ['山', 'やま さん ざん', 'けむりの でる ＿', 'とがった てっぺんが 3つ ならんだ かたち。', 'volcano', '出川小'],
  ['川', 'かわ せん がわ', '＿で およぐ スピノ', 'みずが ながれる すじの かたち。', 'river', '三水小'],
  ['石', 'いし せき しゃく こく', 'かせきの はいった ＿', 'がけの したに ころがる かたまりの かたち。', 'ammoniteRock', '右口名'],
  ['花', 'はな か ばな', 'あかい ＿が さく', 'きれいに さいて いい においが するよ。', 'flower', '草早七'],
  ['森', 'もり しん', 'ブラキオの すむ ＿', 'きが 3つ。たくさん しげった ところ。', 'trees3', '林木本'],
  ['空', 'そら あ あき から くう ぞら す むな', 'プテラが とぶ ＿', 'うえを みると ひろがって いるよ。くもが うかぶよ。', 'skyPtera', '立金六'],
  ['雨', 'あめ う あま さめ', 'ジャングルに ＿が ふる', 'くもから しずくが おちて くる かたち。', 'rain', '円水車'],
  ['犬', 'いぬ けん', '＿くらいの ラプトル', 'ワンワンと なく どうぶつ。', 'dog', '大天木'],
  ['虫', 'むし ちゅう', 'おおむかしの ＿が とぶ', 'とんぼや ちょうちょの なかま。', 'dragonfly', '中貝車'],
  ['口', 'くち こう く ぐち', '＿を あけて ほえる', 'たべたり ほえたり する ところの かたち。', 'mouth', '日四中'],
  ['目', 'め もく ま ぼく', '＿が するどい ティラノ', 'ものを みる ところ。たてに した かたちだよ。', 'eye', '日耳貝'],
  ['耳', 'みみ じ', '＿を すます パラサ', 'あたまの よこに あって おとを きく ところ。', 'ear', '目五青'],
  ['手', 'て しゅ た で', '＿の つめが ながい', 'ゆびが ひらいた かたち。ものを つかむよ。', 'claws', '年生右'],
  ['足', 'あし そく た ぞく', 'おおきな ＿あと', 'ひざから さきの かたち。あるく ときに つかうよ。', 'foot', '虫名見'],
  ['人', 'ひと じん にん り と びと', 'かせきを ほる ＿', 'よこを むいて たって いる かたち。', 'digger', '入八大'],
  ['子', 'こ し す ご ね', 'きょうりゅうの ＿ども', 'あかちゃんが りょうてを ひろげた かたち。', 'baby', '字学女'],
  ['大', 'おお だい たい', '＿きな ブラキオ', 'りょうてと りょうあしを ひろげた かたち。', 'big', '犬天人'],
  ['小', 'ちい しょう こ お さ', '＿さな たまご', 'ちょこんと した つぶが 3つ ならんだ かたち。', 'small', '水川子山'],
  ['上', 'うえ じょう しょう うわ かみ あ のぼ', 'いわの ＿で ほえる', 'よこの せんより たかい ところを さす しるし。', 'above', '下土正'],
  ['下', 'した しも もと さ くだ お か げ べ', 'きの ＿で やすむ', 'よこの せんより ひくい ところを さす しるし。', 'below', '上五正'],
  ['中', 'なか ちゅう じゅう', 'たまごの ＿に いる', 'しかくに ぼうを まっすぐ とおした かたち。「そと」の はんたい。', 'inside', '虫口田'],
  ['赤', 'あか せき しゃく', '＿い カルノタウルス', 'もえる ほのおの いろ。りんごの いろ。', 'dino:carno', '青土足'],
  ['青', 'あお せい しょう', '＿い ブラキオサウルス', 'はれた そらの いろ。うみの いろ。', 'dino:brachio', '赤月生'],
  ['白', 'しろ はく びゃく しら じろ', '＿い たまご', 'ゆきの いろ。くもの いろ。', 'whiteEgg', '日百目'],
  ['百', 'ひゃく びゃく ぴゃく もも', '＿ばんめの たまご', '10が 10こ あつまった かず。', 'hundred', '白日千'],
  ['千', 'せん ち', 'よぞらに ほしが ＿こ', '100が 10こ あつまった かず。', 'nightSky', '十百年'],
  ['金', 'きん こん かね かな ごん', '＿いろの ティラノ', 'つちの なかで ぴかぴか ひかる たから。', 'dino:trex-rare', '王玉空'],
  ['田', 'た でん だ', '＿んぼの あしあと', 'おこめを つくる ところを うえから みた かたち。', 'field', '日町男'],
  ['竹', 'たけ ちく だけ', '＿みたいに ながい くび', 'ほそい はっぱの かたち。パンダが たべるよ。', 'bamboo', '草花林'],
  ['林', 'はやし りん ばやし', '＿を ぬける ラプトル', '「もり」より すこし きが すくない ところ。きが 2つ ならんだ かたち。', 'trees2', '森木村'],
  ['草', 'くさ そう ぐさ', '＿を たべる トリケラ', 'じめんに はえる みどりの しょくぶつ。', 'grass', '早花竹'],
  ['天', 'てん あま あめ そら', '＿まで とどく くび', 'あたまの ずっと うえ。いちばん たかい ところ。', 'heaven', '大犬文'],
  ['夕', 'ゆう せき', '＿やけに ほえる', 'おひさまが しずむ ころ。そらが あかく なるよ。', 'sunset', '名月千'],
  ['貝', 'かい がい ばい', '＿の かせき', 'うみに いる からの ある いきものの かたち。', 'shell', '見目虫'],
  ['男', 'おとこ だん なん お', 'たんけんたいの ＿の こ', 'おとうさんや おじいさんは こっち。', 'boy', '田力町'],
  ['女', 'おんな じょ にょ め にょう', 'たんけんたいの ＿の こ', 'おかあさんや おばあさんは こっち。', 'girl', '子文六'],
  ['力', 'ちから りょく りき', 'ものすごい ＿の しっぽ', 'ぐっと ふんばると でて くる パワー。', 'power', '九男入'],
  ['王', 'おう のう', 'きょうりゅうの ＿', 'くにで いちばん えらくて かんむりを かぶる ひと。', 'king', '玉正五'],
  ['左', 'ひだり さ', '＿に まがると かざん', 'とけいの 9が ある ほう。', 'leftVolcano', '右石名'],
  ['右', 'みぎ う ゆう', '＿に まがると うみ', 'とけいの 3が ある ほう。', 'rightSea', '左石名'],
  ['見', 'み けん', 'とおくを ＿る ブラキオ', 'めに あしが ついた かたち。めを つかって する こと。', 'looking', '貝目足'],
  ['立', 'た だ りつ りゅう', '2ほんの あしで ＿つ', 'じめんの うえに いる ひとの かたち。「すわる」の はんたい。', 'standing', '音空六'],
  ['出', 'で だ しゅつ すい', 'ほらあなから ＿る', 'なかから そとへ いく こと。', 'caveOut', '山川上'],
  ['入', 'はい い にゅう', 'ほらあなに ＿る', 'そとから なかへ いく こと。', 'caveIn', '人八大'],
  ['休', 'やす きゅう', 'こかげで ＿む ステゴ', 'ひとが きに よりかかる かたち。つかれたら する こと。', 'resting', '木本林'],
  ['学', 'まな がく がっ', 'かせきの ことを ＿ぶ', 'しらない ことを おぼえる こと。', 'study', '字子早'],
  ['校', 'こう', 'きょうりゅうの がっ＿', 'せんせいや ともだちに あえる ところ。', 'school', '林村木'],
  ['先', 'さき せん', 'しっぽの ＿に とげ', 'ものの いちばん はしの ところ。', 'tailTip', '生年千気'],
  ['生', 'う せい しょう い は き なま お じょう', 'たまごから ＿まれる', 'じめんから めが でた かたち。いのちが はじまる こと。', 'hatching', '先年正'],
  ['年', 'とし ねん', '＿を とった おおきな き', 'おたんじょうびが くると 1つ ふえるよ。', 'oldTree', '生手千'],
  ['早', 'はや そう さっ', 'あさ ＿く おきる', 'おひさまが のぼる ころ。「おそい」の はんたい。', 'morning', '草日車'],
  ['正', 'ただ せい しょう まさ', '＿しい みちを えらぶ', 'まちがって いない こと。まるが もらえるよ。', 'correct', '上王五'],
  ['気', 'き け げ', 'げん＿な あかちゃん', 'ゆげが もくもく のぼる ようすから できたよ。', 'lively', '天年先'],
  ['音', 'おと おん ね いん', 'ドスンと おおきな ＿', 'みみに きこえて くる もの。', 'noise', '立青早'],
  ['車', 'くるま しゃ ぐるま', 'たんけんたいの ＿', 'タイヤが まわって はしる のりもの。', 'jeep', '田虫早'],
  ['糸', 'いと し', '＿で ほねを つなぐ', 'ほそくて ながい もの。ぬいものに つかうよ。', 'thread', '木水小'],
  ['玉', 'たま ぎょく だま', 'メテオは ほのおの ＿', 'まるくて ころころ。「王」に てんが 1つ。', 'meteor', '王金五'],
  ['円', 'えん まる', '＿を かいて とぶ プテラ', 'まあるい かたち。おかねの よびかたにも なるよ。', 'circle', '日月四'],
  ['本', 'ほん もと ぼん ぽん', 'きょうりゅうの ＿を よむ', 'ページを めくって よむ もの。', 'book', '木休林'],
  ['字', 'じ あざ', 'いわに ＿を かく', 'かいたり よんだり する しるし。ひらがなも そう。', 'letter', '子学空'],
  ['文', 'ぶん もん ふみ', 'かせきの ことを ＿に かく', 'ことばを ならべた もの。さいごに 「。」が つくよ。', 'paper', '六天女'],
  ['名', 'な めい みょう', 'きょうりゅうの ＿まえ', 'だれかを よぶ ときに つかう ことば。', 'nameTag', '夕右石'],
  ['町', 'まち ちょう', 'かざんの ふもとの ＿', 'おうちや おみせが たくさん ある ところ。', 'town', '田村男'],
  ['村', 'むら そん', 'もりの なかの ＿', 'おうちが すこし あつまった ところ。', 'village', '林校町'],
]
export const KANJI: Kanji[] = ROWS.map(([char, reads, sentence, hint, pic, like]) => {
  const all = reads.split(' '), [before, after] = sentence.split('＿')
  return { char, read: all[0], all, before, after, hint, pic, like }
})

export const kanjiOf = (char: string) => KANJI.find(k => k.char === char)!

/** The kanji to ask for, and those that come to mind when a child is not sure. None of them can be read like it. */
function draw(level: Level, random: Random, fits: (other: Kanji, word: Kanji) => boolean): [Kanji, Kanji[]] {
  const pool = level === 'easy' || (level === 'normal' && random() < 0.5) ? KANJI.slice(0, FIRST) : KANJI, word = pick(pool, random)
  const fine = (list: Kanji[]) => shuffle(list.filter(k => k !== word && fits(k, word)), random), near = fine([...word.like].map(kanjiOf)).slice(0, { easy: 0, normal: 1, hard: 3 }[level])
  // The rest is neither like it, whichever of the two names the other, nor read like one that is.
  const alike = KANJI.filter(k => word.like.includes(k.char) || k.like.includes(word.char))
  return [word, [...near, ...fine(pool).filter(k => !alike.some(a => a.read === k.read))]]
}
/** よみかた: a kanji in a sentence, and four ways to read it. */
const read: Maker = (level, random) => {
  // おう sounds like おお.
  const said = (read: string) => read.replace('おう', 'おお')
  const [word, others] = draw(level, random, (k, word) => !word.all.some(r => said(r) === said(k.read))), reads = [...new Set(others.map(k => k.read))].slice(0, 3)
  return { genre: 'kanji', topic: `kanji:${word.char}`, key: `kanji:read:${word.char}`, scene: { kind: 'read', word }, ask: 'なんと よむ？', ...four({ text: word.read }, reads.map(text => ({ text })), random), hint: word.hint }
}
/** かんじ さがし: a sentence with a picture, and four kanji. */
const find: Maker = (level, random) => {
  const [word, others] = draw(level, random, (k, word) => !k.all.includes(word.read))
  return { genre: 'kanji', topic: `kanji:${word.char}`, key: `kanji:find:${word.char}`, scene: { kind: 'find', word }, ask: `「${word.read}」の かんじは どれ？`, ...four({ text: word.char }, others.slice(0, 3).map(k => ({ text: k.char })), random), hint: word.hint }
}
export const KANJIS: Maker[] = [read, find]
