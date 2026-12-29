import type { Act, Stance } from './moves.ts'
import type { Finish, Palette } from './skin.ts'

/** What an attack is called on screen, and which movement it is. */
export interface Move { act: Act; name: string }
/** The voice, for sound.ts: how deep, how long, how rough. */
export interface Voice { kind: 'roar' | 'screech' | 'horn' | 'song'; pitch: number; seconds: number }

export interface Kind {
  id: string
  name: string
  /** in questions and stories, where the whole name is too long */
  short: string
  /** what a rare one is called: めずらしい いろ + short name */
  rare: { finish: Finish; name: string }
  stance: Stance
  /** larger numbers make smaller scales */
  scales: number
  palette: Palette
  moves: Move[]
  voice: Voice
  /** おおきさ、たべもの、とくぎ */
  size: string
  food: string
  skill: string
}

export const SPECIES: Kind[] = [
  {
    id: 'trex', name: 'ティラノサウルス', short: 'ティラノ', rare: { finish: 'gold', name: 'おうごんティラノ' }, stance: 'biped', scales: 1,
    palette: { back: '#4a1d12', flank: '#a8431f', belly: '#eebf85', pattern: '#1d0c0a', accent: '#1d0c0a', horn: '#2b2220', iris: '#ffb319' },
    moves: [{ act: 'bite', name: 'かみつき！' }, { act: 'tail', name: 'しっぽアタック！' }, { act: 'stomp', name: 'ドスンドスン！' }],
    voice: { kind: 'roar', pitch: 1, seconds: 1.5 },
    size: 'バス 1だいより ながい 12メートル', food: 'おにく', skill: 'ほねも くだく つよい あご',
  },
  {
    id: 'tricera', name: 'トリケラトプス', short: 'トリケラ', rare: { finish: 'ice', name: 'こおりトリケラ' }, stance: 'quad', scales: 1,
    palette: { back: '#22392c', flank: '#5f8238', belly: '#f0dda4', pattern: '#131d18', accent: '#d8431d', horn: '#eadcbc', iris: '#ffb02e' },
    moves: [{ act: 'horn', name: 'つのアタック！' }, { act: 'stomp', name: 'ドスンドスン！' }, { act: 'bite', name: 'かみつき！' }],
    voice: { kind: 'horn', pitch: 1, seconds: 1.2 },
    size: 'ゾウより おおきい 9メートル', food: 'はっぱ', skill: '3ぼんの つので たたかう',
  },
  {
    id: 'stego', name: 'ステゴサウルス', short: 'ステゴ', rare: { finish: 'rainbow', name: 'にじいろステゴ' }, stance: 'quad', scales: 1,
    palette: { back: '#164653', flank: '#2b8c90', belly: '#f0dfb0', pattern: '#0a1d26', accent: '#ff6a12', horn: '#efe3c4', iris: '#ffc83a' },
    moves: [{ act: 'tail', name: 'とげしっぽ！' }, { act: 'stomp', name: 'ドスンドスン！' }],
    voice: { kind: 'horn', pitch: 0.85, seconds: 1.3 },
    size: 'トラックくらい 9メートル', food: 'はっぱ', skill: 'しっぽの とげで みを まもる',
  },
  {
    id: 'spino', name: 'スピノサウルス', short: 'スピノ', rare: { finish: 'fire', name: 'ほのおスピノ' }, stance: 'biped', scales: 1,
    palette: { back: '#155068', flank: '#2596a8', belly: '#f0e2b6', pattern: '#071a28', accent: '#ee3f22', horn: '#2b2724', iris: '#ffd23a' },
    moves: [{ act: 'bite', name: 'ガブリかみつき！' }, { act: 'claw', name: 'つめアタック！' }, { act: 'tail', name: 'しっぽアタック！' }],
    voice: { kind: 'roar', pitch: 1.15, seconds: 1.5 },
    size: 'ティラノより ながい 15メートル', food: 'おおきな さかな', skill: 'およいで さかなを とる',
  },
  {
    id: 'brachio', name: 'ブラキオサウルス', short: 'ブラキオ', rare: { finish: 'galaxy', name: 'うちゅうブラキオ' }, stance: 'quad', scales: 1.2,
    palette: { back: '#2b62ad', flank: '#3d8bd1', belly: '#f4e9cf', pattern: '#142a52', accent: '#ff7d1f', horn: '#f0dfb4', iris: '#ffc21f' },
    moves: [{ act: 'stomp', name: 'ズシーン！' }, { act: 'tail', name: 'しっぽアタック！' }],
    voice: { kind: 'song', pitch: 0.7, seconds: 1.8 },
    size: '4かいだての たてものくらい たかい', food: 'たかい きの はっぱ', skill: 'ながい くびで とおくまで みえる',
  },
  {
    id: 'ptera', name: 'プテラノドン', short: 'プテラ', rare: { finish: 'thunder', name: 'かみなりプテラ' }, stance: 'fly', scales: 1.3,
    palette: { back: '#6e2416', flank: '#dd9327', belly: '#f8ebc8', pattern: '#1c0f14', accent: '#e2341c', horn: '#2e2320', iris: '#ffd23a' },
    moves: [{ act: 'dive', name: 'そらから アタック！' }, { act: 'gust', name: 'かぜおこし！' }],
    voice: { kind: 'screech', pitch: 1, seconds: 1.1 },
    size: 'はねを ひろげると 7メートル', food: 'さかな', skill: 'かぜに のって そらを とぶ',
  },
  {
    id: 'ankylo', name: 'アンキロサウルス', short: 'アンキロ', rare: { finish: 'gold', name: 'おうごんアンキロ' }, stance: 'quad', scales: 1,
    palette: { back: '#2a2a33', flank: '#bd7a2c', belly: '#f0d9a2', pattern: '#1b1a21', accent: '#cf2f1d', horn: '#dabd88', iris: '#ffc21a' },
    moves: [{ act: 'tail', name: 'ハンマーしっぽ！' }, { act: 'horn', name: 'よろいタックル！' }],
    voice: { kind: 'horn', pitch: 0.75, seconds: 1.1 },
    size: 'ワゴンしゃより ながい 7メートル', food: 'はっぱ', skill: 'かたい よろいと しっぽの ハンマー',
  },
  {
    id: 'raptor', name: 'ヴェロキラプトル', short: 'ラプトル', rare: { finish: 'thunder', name: 'かみなりラプトル' }, stance: 'biped', scales: 1.2,
    palette: { back: '#0c2342', flank: '#175f9e', belly: '#f2dfb0', pattern: '#090f1e', accent: '#f25c0a', horn: '#2a2628', iris: '#ffc21a' },
    moves: [{ act: 'kick', name: 'かぎづめキック！' }, { act: 'bite', name: 'かみつき！' }],
    voice: { kind: 'screech', pitch: 0.75, seconds: 0.9 },
    size: 'おおきな いぬくらい 2メートル', food: 'おにく', skill: 'とても はやくて かしこい',
  },
  {
    id: 'mosa', name: 'モササウルス', short: 'モササ', rare: { finish: 'ice', name: 'こおりモササ' }, stance: 'swim', scales: 1.2,
    palette: { back: '#0e3560', flank: '#2b86b8', belly: '#f0f2e4', pattern: '#081527', accent: '#22d3c0', horn: '#2b6f86', iris: '#ffc52e' },
    moves: [{ act: 'bite', name: 'ガブリかみつき！' }, { act: 'dive', name: 'おおなみジャンプ！' }],
    voice: { kind: 'roar', pitch: 0.8, seconds: 1.6 },
    size: 'バスより ながい 15メートル', food: 'さかなや かめ', skill: 'うみで いちばん つよい',
  },
  {
    id: 'pachy', name: 'パキケファロサウルス', short: 'パキケファロ', rare: { finish: 'fire', name: 'ほのおパキケファロ' }, stance: 'biped', scales: 1.1,
    palette: { back: '#2a1d57', flank: '#6040a8', belly: '#f3d49a', pattern: '#140d2b', accent: '#ff8a1c', horn: '#e6a63c', iris: '#ffd22e' },
    moves: [{ act: 'horn', name: 'ずつきアタック！' }, { act: 'tail', name: 'しっぽアタック！' }],
    voice: { kind: 'horn', pitch: 1.3, seconds: 0.9 },
    size: 'じどうしゃくらい 4メートル', food: 'はっぱや きのみ', skill: 'いしみたいに かたい あたま',
  },
  {
    id: 'carno', name: 'カルノタウルス', short: 'カルノ', rare: { finish: 'fire', name: 'マグマカルノ' }, stance: 'biped', scales: 1,
    palette: { back: '#4a0d14', flank: '#c0261f', belly: '#f0c088', pattern: '#17070b', accent: '#f7b51e', horn: '#e8cfa0', iris: '#ffe04a' },
    moves: [{ act: 'horn', name: 'つのアタック！' }, { act: 'bite', name: 'かみつき！' }],
    voice: { kind: 'roar', pitch: 1.3, seconds: 1.3 },
    size: 'トラックくらい 8メートル', food: 'おにく', skill: 'つのが あって はしるのが はやい',
  },
  {
    id: 'para', name: 'パラサウロロフス', short: 'パラサ', rare: { finish: 'rainbow', name: 'にじいろパラサ' }, stance: 'biped', scales: 1.2,
    palette: { back: '#8a4a10', flank: '#e8a11c', belly: '#fbeec4', pattern: '#241a4a', accent: '#e63212', horn: '#2c2438', iris: '#e6f23a' },
    moves: [{ act: 'roar', name: 'おおごえアタック！' }, { act: 'tail', name: 'しっぽアタック！' }],
    voice: { kind: 'song', pitch: 1.2, seconds: 1.6 },
    size: 'トラックくらい 10メートル', food: 'はっぱ', skill: 'ながい とさかで ラッパみたいに なく',
  },
  {
    id: 'therizino', name: 'テリジノサウルス', short: 'テリジノ', rare: { finish: 'galaxy', name: 'うちゅうテリジノ' }, stance: 'biped', scales: 1.2,
    palette: { back: '#4a5162', flank: '#a9afbd', belly: '#f6ead0', pattern: '#0e0e14', accent: '#cf0f1a', horn: '#201c23', iris: '#ffb400' },
    moves: [{ act: 'claw', name: 'ながづめスラッシュ！' }, { act: 'stomp', name: 'ドスンドスン！' }],
    voice: { kind: 'screech', pitch: 0.55, seconds: 1.4 },
    size: 'バスくらい 10メートル', food: 'はっぱ', skill: '1メートルの ながい つめ',
  },
  {
    id: 'dilopho', name: 'ディロフォサウルス', short: 'ディロフォ', rare: { finish: 'ice', name: 'こおりディロフォ' }, stance: 'biped', scales: 1.1,
    palette: { back: '#0c3020', flank: '#1f7535', belly: '#f3e3a0', pattern: '#081a12', accent: '#f5380c', horn: '#2a2420', iris: '#ffa51a' },
    moves: [{ act: 'bite', name: 'かみつき！' }, { act: 'claw', name: 'つめアタック！' }],
    voice: { kind: 'screech', pitch: 0.65, seconds: 1.2 },
    size: 'じどうしゃより ながい 6メートル', food: 'おにく', skill: 'あたまに 2まいの とさか',
  },
]
