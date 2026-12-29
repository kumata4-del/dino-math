/** What can be drawn besides the dinosaurs (src/ui/things.ts holds the pictures), and what a child calls it. */
export const THINGS = {
  egg: 'たまご', foot: 'あしあと', bone: 'ほね', fern: 'シダ', ammonite: 'アンモナイト', fang: 'きば', star: 'ほし',
  meat: 'おにく', fish: 'さかな', crab: 'かに', berry: 'きのみ', mushroom: 'きのこ', cone: 'まつぼっくり', apple: 'りんご',
  rock: 'いわ', volcano: 'かざん', tree: 'き', pond: 'みずうみ', flower: 'はな', grass: 'くさ', bamboo: 'たけ',
  sun: 'たいよう', moon: 'つき', cloud: 'くも', rain: 'あめ', flame: 'ほのお', ice: 'こおり', drop: 'みず', wave: 'なみ', river: 'かわ',
  dragonfly: 'とんぼ', butterfly: 'ちょうちょ', bird: 'とり', turtle: 'かめ', crocodile: 'わに', dog: 'いぬ',
  jeep: 'くるま', house: 'いえ', map: 'ちず', ear: 'みみ', cave: 'ほらあな', crown: 'かんむり', book: 'ほん',
} as const
export type Thing = keyof typeof THINGS
