import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeQuizzes } from '../src/core/course.ts'
import { FIRST, KANJI, KANJIS } from '../src/core/kanji.ts'
import type { Level } from '../src/core/questions.ts'
import type { Choice, Quiz } from '../src/core/quiz.ts'
import { fresh } from '../src/core/save.ts'
import { STORIES } from '../src/core/stories.ts'
import { THINGS } from '../src/core/things.ts'
import { BLANKS, blank, cardOf, chain, friend, GROUPS, headOf, odd, opposite, OPPOSITES, plain, story, tailOf } from '../src/core/words.ts'
import { KINDS } from '../src/dino/species.ts'
import { dice } from './dice.ts'

const LEVELS: Level[] = ['easy', 'normal', 'hard'], KANA = /^[ぁ-んァ-ヶー0-9 、。！？「」]+$/
const only = (q: Quiz, fits: (c: Choice) => boolean) => assert.deepEqual(q.choices.flatMap((c, i) => (fits(c) ? [i] : [])), [q.right], `${q.key}: ${q.ask} ${JSON.stringify(q.choices)}`)
const draw = (make: (level: Level, random: () => number) => Quiz, n = 500) => LEVELS.flatMap((level, i) => {
  const random = dice(31 + i)
  return Array.from({ length: n }, () => ({ ...make(level, random), level }))
})

/** Written down a second time and on its own, from the table of kanji for everyday use: what each of the 80 can be read as. */
const OFFICIAL = `一イチ・イツ・ひと 右ウ・ユウ・みぎ 雨ウ・あめ・あま 円エン・まる 王オウ 音オン・イン・おと・ね 下カ・ゲ・した・しも・もと・さ・くだ・お 火カ・ひ・ほ 花カ・はな 貝かい 学ガク・まな 気キ・ケ 九キュウ・ク・ここの 休キュウ・やす 玉ギョク・たま
金キン・コン・かね・かな 空クウ・そら・あ・から 月ゲツ・ガツ・つき 犬ケン・いぬ 見ケン・み 五ゴ・いつ 口コウ・ク・くち 校コウ 左サ・ひだり 三サン・み・みっ 山サン・やま 子シ・ス・こ 四シ・よ・よっ・よん 糸シ・いと 字ジ・あざ 耳ジ・みみ 七シチ・なな・なの
車シャ・くるま 手シュ・て・た 十ジュウ・ジッ・とお・と 出シュツ・スイ・で・だ 女ジョ・ニョ・ニョウ・おんな・め 小ショウ・ちい・こ・お 上ジョウ・ショウ・うえ・うわ・かみ・あ・のぼ 森シン・もり 人ジン・ニン・ひと 水スイ・みず 正セイ・ショウ・ただ・まさ
生セイ・ショウ・い・う・は・き・なま・お 青セイ・ショウ・あお 夕セキ・ゆう 石セキ・シャク・コク・いし 赤セキ・シャク・あか 千セン・ち 川セン・かわ 先セン・さき 早ソウ・サッ・はや 草ソウ・くさ 足ソク・あし・た 村ソン・むら 大ダイ・タイ・おお
男ダン・ナン・おとこ 竹チク・たけ 中チュウ・ジュウ・なか 虫チュウ・むし 町チョウ・まち 天テン・あめ・あま 田デン・た 土ド・ト・つち 二ニ・ふた 日ニチ・ジツ・ひ・か 入ニュウ・い・はい 年ネン・とし 白ハク・ビャク・しろ・しら 八ハチ・や・やっ・よう
百ヒャク 文ブン・モン・ふみ 木ボク・モク・き・こ 本ホン・もと 名メイ・ミョウ・な 目モク・ボク・め・ま 立リツ・リュウ・た 力リョク・リキ・ちから 林リン・はやし 六ロク・む・むっ・むい`
const hira = (s: string) => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
const official = new Map(OFFICIAL.split(/\s+/).map(e => [e[0], hira(e.slice(1)).split('・')]))

test('the 80 kanji of the first school year, each once, with every official reading', () => {
  assert.equal(official.size, 80)
  assert.deepEqual(KANJI.map(k => k.char).sort(), [...official.keys()].sort())
  for (const k of KANJI) {
    const reads = official.get(k.char)!
    assert.ok(reads.includes(k.read) || (k.char === '四' && k.read === 'よん'), `${k.char} ${k.read}`)
    assert.deepEqual(reads.filter(r => !k.all.includes(r)), [], `${k.char} lacks a reading`)
  }
})

/** Every sentence as it is read aloud, and its picture. Checked by hand: whoever changes one has to read it here once more. */
const SAID = `一 いちばん_つよい_ティラノ eggs1　二 カルノの_つのは_にほん eggs2　三 トリケラの_つのは_さんぼん eggs3　四 ステゴの_あしは_よんほん eggs4
五 たまごが_ごこ eggs5　六 ろくさいの_たんけんたい eggs6　七 はねを_ひろげて_ななメートル eggs7　八 はちばんめの_かせき eggs8
九 トリケラは_きゅうメートル eggs9　十 テリジノは_じゅうメートル eggs10　日 ひが_のぼる_ジャングル sun　月 つきが_ひかる_よる moon
火 かざんの_ひが_もえる flame　水 つめたい_みずを_のむ drop　木 たかい_きの_はっぱ tree　土 つちから_でた_かせき ground
山 けむりの_でる_やま volcano　川 かわで_およぐ_スピノ river　石 かせきの_はいった_いし ammoniteRock　花 あかい_はなが_さく flower
森 ブラキオの_すむ_もり trees3　空 プテラが_とぶ_そら skyPtera　雨 ジャングルに_あめが_ふる rain　犬 いぬくらいの_ラプトル dog
虫 おおむかしの_むしが_とぶ dragonfly　口 くちを_あけて_ほえる mouth　目 めが_するどい_ティラノ eye　耳 みみを_すます_パラサ ear
手 ての_つめが_ながい claws　足 おおきな_あしあと foot　人 かせきを_ほる_ひと digger　子 きょうりゅうの_こども baby
大 おおきな_ブラキオ big　小 ちいさな_たまご small　上 いわの_うえで_ほえる above　下 きの_したで_やすむ below
中 たまごの_なかに_いる inside　赤 あかい_カルノタウルス dino:carno　青 あおい_ブラキオサウルス dino:brachio　白 しろい_たまご whiteEgg
百 ひゃくばんめの_たまご hundred　千 よぞらに_ほしが_せんこ nightSky　金 きんいろの_ティラノ dino:trex-rare　田 たんぼの_あしあと field
竹 たけみたいに_ながい_くび bamboo　林 はやしを_ぬける_ラプトル trees2　草 くさを_たべる_トリケラ grass　天 てんまで_とどく_くび heaven
夕 ゆうやけに_ほえる sunset　貝 かいの_かせき shell　男 たんけんたいの_おとこの_こ boy　女 たんけんたいの_おんなの_こ girl
力 ものすごい_ちからの_しっぽ power　王 きょうりゅうの_おう king　左 ひだりに_まがると_かざん leftVolcano　右 みぎに_まがると_うみ rightSea
見 とおくを_みる_ブラキオ looking　立 2ほんの_あしで_たつ standing　出 ほらあなから_でる caveOut　入 ほらあなに_はいる caveIn
休 こかげで_やすむ_ステゴ resting　学 かせきの_ことを_まなぶ study　校 きょうりゅうの_がっこう school　先 しっぽの_さきに_とげ tailTip
生 たまごから_うまれる hatching　年 としを_とった_おおきな_き oldTree　早 あさ_はやく_おきる morning　正 ただしい_みちを_えらぶ correct
気 げんきな_あかちゃん lively　音 ドスンと_おおきな_おと noise　車 たんけんたいの_くるま jeep　糸 いとで_ほねを_つなぐ thread
玉 メテオは_ほのおの_たま meteor　円 えんを_かいて_とぶ_プテラ circle　本 きょうりゅうの_ほんを_よむ book　字 いわに_じを_かく letter
文 かせきの_ことを_ぶんに_かく paper　名 きょうりゅうの_なまえ nameTag　町 かざんの_ふもとの_まち town　村 もりの_なかの_むら village`
test('all 80 sentences are read as written here, each with its own picture', () => {
  assert.deepEqual(KANJI.map(k => `${k.char} ${(k.before + k.read + k.after).replaceAll(' ', '_')} ${k.pic}`), SAID.split(/[　\n]/))
})

test('cards that are like the kanji: none when easy, one of three on the middle level, all three when hard', () => {
  /** Alike is alike from both sides. Two kanji may share a reading, so the cards of よみかた are compared by what is written on them. */
  const alike = (q: Quiz) => {
    assert.ok(q.scene.kind === 'read' || q.scene.kind === 'find')
    const { word, kind } = q.scene, cards = KANJI.filter(k => word.like.includes(k.char) || k.like.includes(word.char)).map(k => (kind === 'read' ? k.read : k.char))
    return q.choices.filter((c, i) => i !== q.right && cards.includes(c.text!)).length
  }
  // This throw once brought 人 and 水 beside 火.
  const fire = KANJIS[1]('normal', () => 0.32)
  assert.equal(fire.key, 'kanji:find:火')
  assert.equal(alike(fire), 1, JSON.stringify(fire.choices))
  for (const make of KANJIS) for (const [level, n, words] of [['easy', 0, 40], ['normal', 1, 80], ['hard', 3, 80]] as const) {
    const random = dice(77), seen = new Map<string, number>()
    for (let i = 0; i < 12000; i++) {
      const q = make(level, random)
      assert.equal(q.choices.length, 4)
      assert.equal(alike(q), n, `${level} ${q.key} ${JSON.stringify(q.choices)}`)
      seen.set(q.key, (seen.get(q.key) ?? 0) + 1)
    }
    assert.ok(seen.size === words && Math.min(...seen.values()) >= 40, `${level}: every kanji many times`)
  }
})

test('what is said about a kanji is in kana, does not give the reading away, and has a gap for it', () => {
  assert.equal(FIRST, 40)
  assert.ok([...'一二三四五六七八九十日月火水木土山川花口目手足大小上下赤青白'].every(c => KANJI.slice(0, FIRST).some(k => k.char === c)))
  for (const k of KANJI) {
    assert.match(k.before + k.after, KANA)
    assert.ok((k.before + k.after).length <= 14, k.char)
    // 玉 may point at 王, which it is told apart from.
    assert.match(k.hint.replace('「王」', ''), KANA, k.char)
    // Not as a word of its own.
    const words = k.hint.split(/[ 、。！？「」]/).map(w => w.replace(/(が|を|に|の|は|で|と|も|から|や)$/, ''))
    assert.ok(!words.includes(k.read) && (k.read.length < 2 || !k.hint.includes(k.read)), `${k.char}: ${k.hint}`)
    assert.ok([...k.like].every(c => official.has(c) && c !== k.char), k.char)
    assert.ok(!(k.before + k.after).split(' ').includes(k.read), k.char)
  }
})

test('one of four readings is right, whichever dictionary one asks, and one of four kanji', () => {
  const [read, find] = KANJIS.map(make => draw(make, 1500)), met = (list: Quiz[]) => new Set(list.map(q => q.topic)).size
  assert.deepEqual([met(read), met(find)], [80, 80], 'all of them come')
  for (const q of read) if (q.scene.kind === 'read') {
    const { word } = q.scene
    only(q, c => word.all.includes(c.text!) || official.get(word.char)!.includes(c.text!))
    assert.equal(new Set(q.choices.map(c => c.text)).size, 4)
  }
  for (const q of find) if (q.scene.kind === 'find') {
    const { word } = q.scene
    only(q, c => official.get(c.text!)!.includes(word.read) || KANJI.find(k => k.char === c.text)!.all.includes(word.read))
    assert.ok(q.ask.includes(`「${word.read}」`) && q.choices.every(c => c.text!.length === 1))
  }
  // 王 and 大 sound the same. They would meet once in some thousand questions.
  const random = dice(3)
  for (let i = 0; i < 40000; i++) {
    const q = KANJIS[0]('normal', random)
    if (['kanji:王', 'kanji:大'].includes(q.topic)) assert.ok(!['おう', 'おお'].every(r => q.choices.some(c => c.text === r)), q.key)
  }
  for (const q of [...read, ...find]) if (q.level === 'easy') assert.ok(KANJI.findIndex(k => `kanji:${k.char}` === q.topic) < FIRST)
})

test('opposites: the other word of the pair, and none that some would take as well', () => {
  const words = OPPOSITES.flatMap(o => [o.more, o.less])
  assert.equal(new Set(words.map(w => w.word)).size, words.length)
  for (const { word, before, after = '', also = '', fits = '' } of words) assert.match(word + before + after + also, KANA), assert.ok(fits.split(' ').every(w => !w || words.some(o => o.word === w && w !== word)), `${word}: ${fits}`)
  // Words of one end that a child may mix up: high, long, thick, many, big. The other end is a wrong choice for none of them.
  const large = OPPOSITES.filter(o => o.kind === 'size').map(o => o.more.word), tiny = OPPOSITES.filter(o => o.kind === 'size').map(o => o.less.word)
  assert.deepEqual([large.length, tiny.includes('みじかい')], [7, true])
  const met = new Set<string>()
  for (const q of draw(opposite)) if (q.scene.kind === 'words') {
    const { word } = q.scene, pair = OPPOSITES.find(o => [o.more.word, o.less.word].includes(word))!, other = pair.more.word === word ? pair.less : pair.more
    met.add(word)
    only(q, c => [other.word, ...(other.also ?? '').split(' ')].includes(c.text!))
    assert.ok(q.choices.every(c => c.text !== word))
    if (large.includes(word)) only(q, c => tiny.includes(c.text!))
    if (tiny.includes(word)) only(q, c => large.includes(c.text!))
    assert.ok(q.hint.startsWith(`「${word}」の はんたいだよ。${other.before}（`) && !q.hint.includes(other.word))
    // The hint is a sentence with a gap: no wrong card may fit into it.
    assert.ok(!q.choices.some(c => other.fits?.split(' ').includes(c.text!)), q.key)
  }
  assert.equal(met.size, words.length, 'both ways round')
})

test('groups: three of a kind and one that is not, or the other way round, and nothing to argue about', () => {
  const known = [...Object.keys(THINGS), ...KINDS.map(s => s.id)], eats = (id: string) => KINDS.find(s => s.id === id)?.food
  for (const g of GROUPS) {
    assert.ok(g.yes.length >= 3 && g.no.length >= 3 && [...g.yes, ...g.no].every(id => known.includes(id)), g.id)
    assert.ok(!g.yes.some(id => g.no.includes(id)), g.id)
    assert.match(g.name + g.hint, KANA)
  }
  // As in the album.
  for (const { id, yes, no } of GROUPS) if (id === 'plants' || id === 'hunters') {
    assert.ok((id === 'plants' ? yes : no).every(d => /はっぱ/.test(eats(d)!)) && (id === 'plants' ? no : yes).every(d => eats(d) === 'おにく'))
  }
  assert.deepEqual(GROUPS.find(g => g.id === 'four')!.yes.map(id => KINDS.find(s => s.id === id)!.stance), Array(4).fill('quad'))
  assert.ok(GROUPS.find(g => g.id === 'four')!.no.every(id => KINDS.find(s => s.id === id)!.stance === 'biped'))
  const idOf = (c: Choice) => { const look = c.look as { dino?: string; thing?: string }; return look.dino ?? look.thing! }
  for (const [make, wanted] of [[odd, false], [friend, true]] as const) for (const q of draw(make)) {
    const g = GROUPS.find(g => q.topic === `words:group:${g.id}`)!
    only(q, c => g[wanted ? 'yes' : 'no'].includes(idOf(c)))
    only(q, c => !g[wanted ? 'no' : 'yes'].includes(idOf(c)))
    assert.ok(q.scene.kind === 'group' && q.scene.name === g.name && q.ask.includes('はずれ') === !wanted)
  }
})

test('the things are called what they are', () => {
  const names = `egg たまご foot あしあと bone ほね fern シダ ammonite アンモナイト fang きば star ほし meat おにく fish さかな crab かに berry きのみ mushroom きのこ cone まつぼっくり apple りんご rock いわ volcano かざん tree き pond みずうみ flower はな grass くさ bamboo たけ
sun たいよう moon つき cloud くも rain あめ flame ほのお ice こおり drop みず wave なみ river かわ dragonfly とんぼ butterfly ちょうちょ bird とり turtle かめ crocodile わに dog いぬ jeep くるま house いえ map ちず ear みみ cave ほらあな crown かんむり book ほん`
  assert.deepEqual(Object.entries(THINGS).flat(), names.split(/\s/))
})

test('gaps: one little word fits, three do not, and nobody could say は or が where the other one is asked', () => {
  for (const [sentence, right, wrong, pic] of BLANKS) {
    const all = [right, ...wrong.split(' ')]
    assert.equal(new Set(all).size, 4, sentence)
    assert.ok(sentence.split('＿').length === 2 && pic)
    assert.match(sentence.replace('＿', ''), KANA)
    // These can stand for each other in most sentences.
    // Over, in, to: with a verb of motion most of them are right somehow.
    if (/(とぶ|およぐ|はしる|のぼる|もぐる|いく|かえる|ふって きた)$/.test(sentence) && 'をでにへまで'.includes(right)) for (const w of ['を', 'で', 'に', 'へ', 'まで']) assert.ok(w === right || !all.includes(w), `${sentence}: ${right} / ${w}`)
    for (const [a, b] of [['が', 'は'], ['に', 'へ'], ['から', 'より'], ['と', 'や'], ['も', 'は'], ['も', 'が'], ['も', 'を']]) assert.ok(!(right === a && all.includes(b)) && !(right === b && all.includes(a)), `${sentence}: ${a} / ${b}`)
  }
  for (const q of draw(blank)) if (q.scene.kind === 'blank') {
    const row = BLANKS.find(b => b[0] === `${(q.scene as { before: string }).before}＿${(q.scene as { after: string }).after}`)!
    only(q, c => c.text === row[1])
    assert.equal(q.hint.includes('かくよ'), ['はわ', 'へえ', 'をお'].some(p => p[0] === row[1] && q.choices.some(c => c.text === p[1])), 'reading aloud does not help with は, へ and を')
  }
})

test('しりとり: one word goes on, no word ends the game, and か never stands against が', () => {
  assert.deepEqual([tailOf('egg'), headOf('ptera'), tailOf('para'), headOf('raptor'), plain('が'), plain('ぱ')], ['ご', 'ぷ', 'さ', 'ら', 'か', 'は'])
  for (const q of draw(chain)) if (q.scene.kind === 'chain') {
    const { words } = q.scene, given = words.filter(w => w !== null), last = cardOf(given.at(-1)!).text!, end = hira(last).at(-1)!
    only(q, c => plain(hira(c.text!)[0]) === plain(end))
    assert.equal(hira(q.choices[q.right].text!)[0], end)
    assert.ok(q.hint.startsWith(`さいごの じは 「${last.replace(/ー$/, '').at(-1)}」`), q.hint)
    assert.doesNotMatch(q.choices[q.right].text! + given.map(w => cardOf(w).text).join(''), /[んン](?=$)/)
    if (given.length === 2) assert.equal(hira(cardOf(given[0]).text!).at(-1), hira(last)[0], q.key)
    assert.ok(given.every(w => cardOf(w).text !== q.choices[q.right].text))
  }
})

test('32 stories, two for each dinosaur: the answer is in one sentence and no wrong one is', () => {
  assert.deepEqual(STORIES.map(s => s.dino).sort(), KINDS.flatMap(s => [s.id, s.id]).sort())
  for (const { dino, lines, asks } of STORIES) {
    const { short } = KINDS.find(s => s.id === dino)!
    assert.ok(lines.length === 3 && lines.join('').includes(short) && lines.every(l => l.length <= 36), lines[0])
    assert.ok(lines.join('').length <= 88, `${lines.join('').length} ${lines[0]}`)
    assert.ok(asks.length === 3 && asks.some(a => !a.tricky))
    for (const { ask, right, wrong, at } of asks) {
      assert.match(lines.join('') + ask + right + wrong.join(''), KANA)
      assert.ok(lines[at].includes(right), `${right} is not in: ${lines[at]}`)
      assert.equal(new Set([right, ...wrong]).size, 4)
      for (const w of wrong) assert.ok(!lines[at].includes(w), `${w} is in: ${lines[at]}`)
      assert.ok([right, ...wrong].every(w => w.length <= 9), ask)
    }
  }
  for (const q of draw(story)) if (q.scene.kind === 'story') {
    const { lines, at } = q.scene
    assert.ok(q.hint.startsWith(`${at + 1}ばんめの ぶん`))
    only(q, c => lines[at].includes(c.text!))
    if (q.level === 'easy') only(q, c => lines.join('').includes(c.text!))
  }
})

test('a story tells of a boss only once it has become a friend', () => {
  // Through whole rounds, as in the game.
  const told = (friends: string[]) => new Set(Array.from({ length: 300 }, (_, seed) => makeQuizzes('words', 'normal', 7, dice(seed + 1), [], fresh().tally, [], friends)).flat().flatMap(q => (q.scene.kind === 'story' ? [q.scene.dino] : [])))
  for (const [friends, giga, quetz] of [[[], false, false], [['trex', 'giga'], true, false], [['giga', 'quetz'], true, true]] as [string[], boolean, boolean][]) {
    const who = told(friends)
    assert.deepEqual([who.has('giga'), who.has('quetz'), who.size], [giga, quetz, 14 + Number(giga) + Number(quetz)])
  }
})

test('every dinosaur in a text is called by a name the album knows', () => {
  const texts = [...STORIES.flatMap(s => [...s.lines, ...s.asks.flatMap(a => [a.ask, a.right, ...a.wrong])]), ...KANJI.flatMap(k => [k.before, k.after, k.hint]), ...OPPOSITES.flatMap(o => [o.more, o.less]).flatMap(w => [w.word, w.before, w.after ?? '']), ...GROUPS.flatMap(g => [g.name, g.hint]), ...BLANKS.flatMap(b => b.slice(0, 3)), ...Object.values(THINGS)]
  const names = new Set(KINDS.flatMap(s => [s.short, s.name])), other = new Set([...new Set(texts.flatMap(t => t.match(/[ァ-ヶー]{2,}/g) ?? []))].filter(w => !names.has(w)))
  // Everything else in katakana. A new word has to be added here by hand, a wrong name cannot slip in.
  assert.deepEqual([...other].sort(), 'アンモナイト ガオーッ ガブリ コンコン ゴツン シダ ジャングル スイスイ タイヤ ダンス ドカン ドキドキ ドスン ハンマー バトル パカッ パワー パンダ ヒーロー ピアノ プール ページ マグマ メダル メテオ メートル ラッパ ワンワン'.split(' ').sort())
})
