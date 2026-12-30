import { LEGENDS } from '../dino/species.ts'
import { pick, shuffle } from './dice.ts'
import type { Random } from './questions.ts'
import { dinoCard, four, type Choice, type Maker } from './quiz.ts'
import { STORIES } from './stories.ts'
import { THINGS, type Thing } from './things.ts'

/**
 * One side of a pair: the word, a sentence with it, its picture, and what else some would call the opposite of the OTHER side.
 * The sentence is the hint for the other side. `fits` are the words that would be true in it as well: they never stand on a card then.
 */
interface Side { word: string; before: string; after?: string; pic: string; also?: string; fits?: string }
/** Words of one kind only are choices for each other. `size` words of one end (long, high, thick ...) are close, so none of them is a wrong choice for another. */
interface Opposite { kind: 'size' | 'how' | 'where' | 'do'; more: Side; less: Side }
export const OPPOSITES: Opposite[] = [
  { kind: 'size', more: { word: 'おおきい', before: 'ブラキオは', pic: 'big', fits: 'つよい おそい' }, less: { word: 'ちいさい', before: 'ラプトルは', pic: 'tiny', fits: 'はやい つよい' } },
  { kind: 'size', more: { word: 'ながい', before: 'ブラキオの くびは', pic: 'longNeck', fits: 'つよい やわらかい' }, less: { word: 'みじかい', before: 'アンキロの くびは', pic: 'shortNeck', fits: 'ふとい おもい かたい つよい' } },
  { kind: 'how', more: { word: 'はやい', before: 'ラプトルは はしるのが', pic: 'fast' }, less: { word: 'おそい', before: 'アンキロは あるくのが', pic: 'slow', also: 'のろい' } },
  { kind: 'size', more: { word: 'おもい', before: 'トリケラは', pic: 'heavy', fits: 'つよい かたい おそい' }, less: { word: 'かるい', before: 'プテラは', pic: 'light', fits: 'おおきい たかい はやい つよい よわい' } },
  { kind: 'how', more: { word: 'あつい', before: 'マグマは', pic: 'volcano', also: 'あたたかい ぬるい', fits: 'あかるい やわらかい おもい おそい' }, less: { word: 'つめたい', before: 'こおりは', pic: 'ice', also: 'さむい すずしい うすい ぬるい', fits: 'かたい おもい おおきい ちいさい' } },
  { kind: 'how', more: { word: 'つよい', before: 'おとなの ティラノは', pic: 'dino:trex', fits: 'おおきい おもい ふとい たかい はやい かたい ながい' }, less: { word: 'よわい', before: 'あかちゃんは まだ', pic: 'baby', fits: 'ちいさい かるい みじかい ひくい ほそい おそい やわらかい あたらしい' } },
  { kind: 'how', more: { word: 'あかるい', before: 'おひさまの ひかりは', pic: 'sun', fits: 'あつい つよい はやい やわらかい' }, less: { word: 'くらい', before: 'ほらあなの なかは', pic: 'cave', fits: 'つめたい ふかい ながい おおきい ひくい ほそい ふるい' } },
  { kind: 'size', more: { word: 'たかい', before: 'かざんは', pic: 'tall', fits: 'あつい つよい かたい ふるい あかるい' }, less: { word: 'ひくい', before: 'いわは', pic: 'low', also: 'やすい', fits: 'おもい おおきい ふとい かたい つめたい ふるい つよい' } },
  { kind: 'how', more: { word: 'かたい', before: 'ほねは', pic: 'bone', fits: 'ふるい ながい みじかい ほそい ふとい つよい おもい おおきい ちいさい かるい' }, less: { word: 'やわらかい', before: 'はなびらは', pic: 'flower', fits: 'ちいさい かるい よわい あかるい おおい おおきい' } },
  { kind: 'size', more: { word: 'おおい', before: 'たまごの かずが', pic: 'eggs10' }, less: { word: 'すくない', before: 'たまごの かずが', pic: 'eggs2' } },
  { kind: 'size', more: { word: 'ふとい', before: 'ブラキオの あしは', pic: 'thickLeg', fits: 'つよい かたい おそい' }, less: { word: 'ほそい', before: 'プテラの あしは', pic: 'thinLeg', fits: 'ながい よわい やわらかい はやい おそい' } },
  { kind: 'size', more: { word: 'ふかい', before: 'モササの およぐ うみは', pic: 'deep', fits: 'つめたい くらい あかるい' }, less: { word: 'あさい', before: 'かにの いる うみは', pic: 'shallow', fits: 'おおきい あかるい つめたい あつい' } },
  { kind: 'how', more: { word: 'あたらしい', before: 'ついたばかりの あしあとは', pic: 'foot', fits: 'おおきい ちいさい ふかい あさい ふとい やわらかい おおい' }, less: { word: 'ふるい', before: 'かせきは とても', pic: 'ammoniteRock', fits: 'かたい おおきい ちいさい おもい つめたい つよい おおい すくない' } },
  { kind: 'where', more: { word: 'うえ', before: 'プテラは きの', pic: 'treeAbove', fits: 'まえ' }, less: { word: 'した', before: 'ステゴは きの', pic: 'resting', fits: 'まえ みぎ そと' } },
  { kind: 'where', more: { word: 'まえ', before: 'きょうりゅうの かおは', pic: 'front', fits: 'みぎ うえ そと' }, less: { word: 'うしろ', before: 'きょうりゅうの しっぽは', pic: 'behind', also: 'あと', fits: 'ひだり した そと' } },
  { kind: 'where', more: { word: 'なか', before: 'あかちゃんは たまごの', pic: 'inside', also: 'うち', fits: 'した' }, less: { word: 'そと', before: 'うまれたら たまごの', pic: 'hatching', fits: 'うえ まえ' } },
  { kind: 'where', more: { word: 'みぎ', before: 'うみは', pic: 'rightSea', fits: 'まえ した うえ' }, less: { word: 'ひだり', before: 'かざんは', pic: 'leftVolcano', fits: 'まえ うえ うしろ' } },
  { kind: 'do', more: { word: 'おきる', before: 'おひさまが のぼったら', pic: 'morning', fits: 'でる あける' }, less: { word: 'ねる', before: 'つきが でたら', pic: 'sleeping', also: 'ねむる', fits: 'はいる' } },
  { kind: 'do', more: { word: 'のぼる', before: 'かざんに', pic: 'climbUp', also: 'あがる', fits: 'はいる' }, less: { word: 'おりる', before: 'かざんから', pic: 'climbDown', also: 'くだる さがる', fits: 'でる' } },
  { kind: 'do', more: { word: 'はいる', before: 'ほらあなに', pic: 'caveIn', fits: 'のぼる おりる' }, less: { word: 'でる', before: 'ほらあなから', pic: 'caveOut', fits: 'のぼる おりる' } },
  { kind: 'do', more: { word: 'あける', before: 'たからばこを', pic: 'chestOpen', also: 'ひらく' }, less: { word: 'しめる', before: 'たからばこを', pic: 'chest', also: 'とじる' } },
  { kind: 'do', more: { word: 'かつ', before: 'バトルに', pic: 'king', fits: 'でる はいる' }, less: { word: 'まける', before: 'バトルに', pic: 'lost', fits: 'でる はいる' } },
]
/** はんたいの ことば */
export const opposite: Maker = (level, random) => {
  const pool = level === 'easy' ? OPPOSITES.slice(0, 10) : OPPOSITES, pair = pick(pool, random), end = level === 'easy' || random() < 0.5 ? 'more' : 'less', far = end === 'more' ? 'less' : 'more', { word, before, after, pic } = pair[end], other = pair[far]
  const fits = (o: Opposite) => o !== pair && (o.kind === pair.kind || (o.kind !== 'do' && o.kind !== 'where' && pair.kind !== 'do' && pair.kind !== 'where'))
  const wrong = shuffle(OPPOSITES.filter(fits).flatMap(o => (o.kind === 'size' && pair.kind === 'size' ? [o[end]] : [o.more, o.less])).map(s => s.word).filter(w => !other.fits?.split(' ').includes(w)), random).slice(0, 3)
  return {
    genre: 'words', topic: `words:opposite:${word}`, key: `words:opposite:${pair.more.word}`, scene: { kind: 'words', pic, before, word, after: after ?? '', other: other.pic }, ask: `「${word}」の はんたいは どれ？`,
    ...four({ text: other.word }, wrong.map(text => ({ text })), random), hint: `「${word}」の はんたいだよ。${other.before}（　　）。`,
  }
}

const EATERS = ['tricera', 'stego', 'brachio', 'ankylo', 'para', 'therizino', 'pachy'], HUNTERS = ['trex', 'carno', 'raptor', 'dilopho']
/** What surely belongs to a group and what surely does not. Whatever could be argued about is in neither list. */
export const GROUPS: { id: string; name: string; yes: string[]; no: string[]; hint: string }[] = [
  { id: 'plants', name: 'はっぱを たべる きょうりゅう', yes: EATERS, no: HUNTERS, hint: 'トリケラの なかまは はっぱを もぐもぐ。ティラノの なかまは おにくを ガブリ。' },
  { id: 'hunters', name: 'おにくを たべる きょうりゅう', yes: HUNTERS, no: EATERS, hint: 'ティラノの なかまは おにくを ガブリ。トリケラの なかまは はっぱを もぐもぐ。' },
  { id: 'four', name: '4ほんの あしで あるく きょうりゅう', yes: ['tricera', 'stego', 'brachio', 'ankylo'], no: ['trex', 'raptor', 'carno', 'dilopho', 'pachy'], hint: 'じめんに ついて いる あしを かぞえて みよう。' },
  { id: 'fly', name: 'そらを とぶ いきもの', yes: ['ptera', 'dragonfly', 'butterfly', 'bird'], no: ['trex', 'stego', 'ankylo', 'mosa', 'turtle', 'crab', 'dog'], hint: 'はねを ひろげて とべるかな？' },
  { id: 'sea', name: 'みずの なかを およぐ いきもの', yes: ['mosa', 'fish', 'turtle', 'crocodile'], no: ['trex', 'raptor', 'stego', 'tricera', 'butterfly', 'dragonfly'], hint: 'うみや かわで スイスイ およげるかな？' },
  { id: 'food', name: 'たべもの', yes: ['meat', 'berry', 'apple', 'mushroom'], no: ['rock', 'volcano', 'moon', 'jeep', 'cloud', 'house'], hint: 'もぐもぐ たべられるかな？' },
  { id: 'sky', name: 'そらに ある もの', yes: ['sun', 'moon', 'star', 'cloud'], no: ['fish', 'bone', 'rock', 'mushroom', 'jeep', 'cave'], hint: 'うえを みあげると みえるかな？' },
  { id: 'green', name: 'じめんから はえる しょくぶつ', yes: ['tree', 'flower', 'grass', 'fern', 'bamboo'], no: ['rock', 'dragonfly', 'fish', 'bone', 'turtle', 'star'], hint: 'みずと おひさまで そだつかな？' },
  { id: 'hot', name: 'さわると あつい もの', yes: ['flame', 'volcano', 'sun'], no: ['ice', 'fish', 'flower', 'grass', 'bone', 'mushroom'], hint: 'さわったら やけどしちゃうかな？' },
  { id: 'hard', name: 'かたい もの', yes: ['rock', 'bone', 'ammonite', 'fang'], no: ['flower', 'cloud', 'grass', 'butterfly', 'drop'], hint: 'たたくと コンコン おとが するかな？' },
]
export const cardOf = (id: string): Choice => (id in THINGS ? { text: THINGS[id as Thing], look: { thing: id as Thing } } : dinoCard(id))
const some = (list: string[], n: number, random: Random) => shuffle(list, random).slice(0, n).map(cardOf)
/** なかまはずれ: three belong to the group, one does not. */
export const odd: Maker = (_level, random) => {
  const { id, name, yes, no, hint } = pick(GROUPS, random), [right] = some(no, 1, random)
  return { genre: 'words', topic: `words:group:${id}`, key: `words:group:${id}`, scene: { kind: 'group', name }, ask: 'なかまはずれは どれ？', ...four(right, some(yes, 3, random), random), hint }
}
/** なかまさがし: one belongs to the group, three do not. */
export const friend: Maker = (_level, random) => {
  const { id, name, yes, no, hint } = pick(GROUPS, random), [right] = some(yes, 1, random)
  return { genre: 'words', topic: `words:group:${id}`, key: `words:group:${id}`, scene: { kind: 'group', name }, ask: 'なかまは どれ？', ...four(right, some(no, 3, random), random), hint }
}

/** ことば あなうめ: `＿` is the gap, then the right word and three that no one would say or write there. */
export const BLANKS: [sentence: string, right: string, wrong: string, pic: string][] = [
  ['ティラノ＿ ほえる', 'が', 'を の や', 'dino:trex'],
  ['トリケラが はっぱ＿ たべる', 'を', 'が の へ', 'dino:tricera+fern'],
  ['プテラが そら＿ とぶ', 'を', 'が の や', 'skyPtera'],
  ['スピノが かわ＿ およぐ', 'で', 'が の や', 'dino:spino+river'],
  ['ティラノは もり＿ すんで いる', 'に', 'を が の', 'dino:trex+trees3'],
  ['たまご＿ あかちゃんが うまれた', 'から', 'を へ が', 'hatching'],
  ['ブラキオ＿ くびが ながい', 'は', 'わ を へ', 'dino:brachio'],
  ['カルノ＿ つのが ある', 'は', 'わ を へ', 'dino:carno'],
  ['ラプトルが もり＿ いく', 'へ', 'え お わ', 'dino:raptor+trees3'],
  ['ステゴが す＿ かえる', 'へ', 'え お わ', 'dino:stego+eggs3'],
  ['パキケファロが いわ＿ わる', 'を', 'お わ え', 'dino:pachy+rock'],
  ['カルノが おにく＿ たべる', 'を', 'お え わ', 'dino:carno+meat'],
  ['アンキロが しっぽ＿ たたかう', 'で', 'を が へ', 'dino:ankylo'],
  ['ステゴ＿ トリケラは ともだち', 'と', 'を へ で', 'dino:stego+dino:tricera'],
  ['ティラノ＿ きばは するどい', 'の', 'を に へ', 'mouth'],
  ['モササが うみ＿ もぐる', 'に', 'が の や', 'dino:mosa+wave'],
  ['たまご＿ パカッと われた', 'が', 'を へ の', 'hatching'],
  ['かざん＿ ドカンと ばくはつした', 'が', 'を の へ', 'volcano'],
  ['ティラノが いわの うえ＿ のぼる', 'に', 'が や の', 'above'],
  ['パラサが おおきな こえ＿ なく', 'で', 'が を へ', 'dino:para'],
  ['ディロフォが みず＿ のむ', 'を', 'が へ や', 'dino:dilopho+drop'],
  ['ラプトルが とんぼ＿ おいかける', 'を', 'が へ や', 'dino:raptor+dragonfly'],
  ['そらから あめ＿ ふって きた', 'が', 'を へ の', 'rain'],
  ['テリジノが つめ＿ はっぱを とる', 'で', 'を へ が', 'claws'],
  ['うみ＿ とても ひろい', 'は', 'わ を へ', 'wave'],
  ['ブラキオは ティラノ＿ おおきい', 'より', 'を へ で', 'dino:brachio+dino:trex'],
  ['もりから かざん＿ はしる', 'まで', 'の や わ', 'volcano'],
]
const SPELLED: Record<string, string[]> = { は: ['わ'], へ: ['え'], を: ['お'] }
export const blank: Maker = (level, random) => {
  const [sentence, right, wrong, pic] = pick(level === 'easy' ? BLANKS.slice(0, 16) : BLANKS, random), [before, after] = sentence.split('＿')
  return {
    genre: 'words', topic: 'words:blank', key: `words:blank:${sentence}`, scene: { kind: 'blank', pic, before, after }, ask: '？に はいる ことばは どれ？', ...four({ text: right }, wrong.split(' ').map(text => ({ text })), random),
    // By ear these are the same, so reading aloud would lead astray.
    hint: SPELLED[right]?.some(w => wrong.includes(w)) ? 'つなぐ ことばの 「わ」「え」「お」は、「は」「へ」「を」と かくよ。' : 'こえに だして よんで みよう。へんじゃ ないのは どれ？',
  }
}

/** Words for しりとり: whatever has a picture and does not end with ん, and some animals. */
const CHAIN: string[] = [...(Object.keys(THINGS) as Thing[]).filter(t => !THINGS[t].includes(' ')), 'tricera', 'ptera', 'raptor', 'para', 'mosa', 'brachio', 'trex', 'stego'].filter(id => !/[んン]$/.test(cardOf(id).text!))
const SMALL: Record<string, string> = { ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', っ: 'つ', ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お' }
const hira = (c: string) => c.replace(/[ァ-ヶ]/, k => String.fromCharCode(k.charCodeAt(0) - 96))
/** The sound a word begins with, and the one it ends with. */
export const headOf = (id: string) => hira(cardOf(id).text![0])
export const tailOf = (id: string) => {
  const last = hira(cardOf(id).text!.replace(/ー$/, '').at(-1)!)
  return SMALL[last] ?? last
}
/** か and が are one sound for some families, so they never stand against each other. */
export const plain = (c: string) => c.normalize('NFD')[0]
const LINKS = CHAIN.filter(id => CHAIN.some(next => next !== id && headOf(next) === tailOf(id)))
/** しりとり */
export const chain: Maker = (level, random) => {
  const follow = (id: string, not: string[]) => CHAIN.filter(next => !not.includes(next) && headOf(next) === tailOf(id))
  let first = pick(LINKS, random), second: string | undefined
  if (level === 'hard') {
    // Two words are there, the third is asked for.
    const starts = LINKS.filter(id => follow(id, [id]).some(next => follow(next, [id, next]).length))
    first = pick(starts, random)
    second = pick(follow(first, [first]).filter(next => follow(next, [first, next]).length), random)
  }
  const last = second ?? first, right = pick(follow(last, [first, last]), random)
  const wrong = shuffle(CHAIN.filter(id => id !== first && id !== last && plain(headOf(id)) !== plain(tailOf(last))), random).slice(0, 3)
  return {
    genre: 'words', topic: 'words:chain', key: `words:chain:${last}`, scene: { kind: 'chain', words: [first, ...(second ? [second] : []), null] }, ask: 'しりとりで つながるのは どれ？',
    ...four(cardOf(right), wrong.map(cardOf), random), hint: `さいごの じは 「${cardOf(last).text!.replace(/ー$/, '').at(-1)}」。おなじ おとで はじまる ことばは？`,
  }
}

/** みじかい おはなし */
export const story: Maker = (level, random, friends = []) => {
  const { dino, lines, asks } = pick(STORIES.filter(s => friends.includes(s.dino) || !LEGENDS.some(l => l.id === s.dino)), random), { ask, right, wrong, at } = pick(asks.filter(a => level !== 'easy' || !a.tricky), random)
  return { genre: 'words', topic: 'words:story', key: `words:story:${STORIES.findIndex(s => s.lines === lines)}`, scene: { kind: 'story', dino, lines, at }, ask, ...four({ text: right }, wrong.map(text => ({ text })), random), hint: `${at + 1}ばんめの ぶんを もういちど よんで みよう。` }
}

export const WORDS: Maker[] = [opposite, story, blank, chain, odd, friend]
