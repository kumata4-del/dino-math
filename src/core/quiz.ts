import { KINDS } from '../dino/species.ts'
import { shuffle } from './dice.ts'
import type { Clue } from './info.ts'
import type { Kanji } from './kanji.ts'
import type { Level, Question, Random } from './questions.ts'
import type { Edge, Step } from './search.ts'
import type { Cell, Grid, Spot } from './space.ts'
import type { Thing } from './things.ts'

export type Genre = 'calc' | 'space' | 'info' | 'search' | 'kanji' | 'words'
export const GENRES: Genre[] = ['calc', 'space', 'info', 'search', 'kanji', 'words']

/** What is on the board. src/ui/boards.ts draws it, and the tests solve it again from here without knowing the answer. */
export type Scene =
  | { kind: 'sum'; sum: Question }
  | { kind: 'blocks'; heights: Grid }
  | { kind: 'sky'; heights: Grid }
  | { kind: 'island'; spots: Spot[] }
  /** `turn`: the choices may lie another way */
  | { kind: 'piece'; hole: Grid; turn: boolean }
  | { kind: 'shade'; dino: string; turn: boolean }
  | { kind: 'mirror'; dino: string; lake: boolean; flip: boolean }
  /** `gap` is the place of the question mark, `unit` how many things are repeated */
  | { kind: 'row'; row: Thing[]; gap: number; unit: number }
  | { kind: 'grow'; start: number; step: number }
  /** `ids` from the first to the last. In a clue `more` comes before `less` */
  | { kind: 'clues'; about: 'size' | 'weight' | 'race'; ids: string[]; clues: Clue[]; scales: boolean }
  /** `of`: the rows that are asked about */
  | { kind: 'graph'; thing: Thing; rows: [id: string, count: number][]; of: string[] }
  | { kind: 'maze'; wide: number; dino: string; start: number; roads: Edge[]; goals: Thing[]; path: Cell[] }
  | { kind: 'arrows'; start: Cell; steps: Step[]; dinos: [id: string, x: number, y: number][] }
  | { kind: 'vines'; rungs: number[][]; start: number; ids: string[]; goals: Thing[] }
  | { kind: 'pair'; sum: number; pairs: [number, number][] }
  | { kind: 'latin'; marks: string[]; cells: (string | null)[][]; at: Cell }
  | { kind: 'read'; word: Kanji }
  | { kind: 'find'; word: Kanji }
  | { kind: 'words'; pic: string; before: string; word: string; after: string; other?: string }
  | { kind: 'group'; name: string }
  | { kind: 'blank'; pic: string; before: string; after: string }
  | { kind: 'chain'; words: (string | null)[] }
  | { kind: 'story'; dino: string; lines: string[]; at: number }

/** The picture on a card. */
export type Look =
  | { dino: string; flip?: boolean; over?: boolean; dark?: boolean; turn?: number }
  | { thing: Thing }
  | { map: Grid }
  | { spots: Spot[] }
  | { shape: Grid }
  | { order: string[] }
/** `text` is written on the card, `say` is for a screen reader where a picture says it all. */
export interface Choice { text?: string; look?: Look; say?: string }

export interface Quiz {
  genre: Genre
  /** what parents read in their list when it goes wrong */
  topic: string
  /** the same question has the same key */
  key: string
  scene: Scene
  ask: string
  choices: Choice[]
  right: number
  hint: string
}
/** `friends`: the dinosaurs the child has. Stories do not give away a boss that is still to be won. */
export type Maker = (level: Level, random: Random, friends?: string[]) => Quiz

/** The right answer among three others, in any place. */
export function four(right: Choice, wrong: Choice[], random: Random): Pick<Quiz, 'choices' | 'right'> {
  const choices = shuffle([right, ...wrong], random)
  return { choices, right: choices.indexOf(right) }
}
/** The short name every child uses. */
export const nameOf = (id: string) => KINDS.find(s => s.id === id)!.short
export const dinoCard = (id: string): Choice => ({ text: nameOf(id), look: { dino: id } })
