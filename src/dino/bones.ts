/** The skeleton every dinosaur shares, so one set of movements fits all. Order matters: the .bin models store numbers into this list. */
export const BONES = [
  'hips', 'chest', 'neck1', 'neck2', 'head', 'jaw', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5',
  'armL', 'foreL', 'handL', 'legL', 'shinL', 'footL', 'toeL',
  'armR', 'foreR', 'handR', 'legR', 'shinR', 'footR', 'toeR',
] as const
export type Bone = (typeof BONES)[number]

const PARENT: Partial<Record<string, string>> = {
  chest: 'hips', neck1: 'chest', neck2: 'neck1', head: 'neck2', jaw: 'head',
  tail1: 'hips', tail2: 'tail1', tail3: 'tail2', tail4: 'tail3', tail5: 'tail4',
  arm: 'chest', fore: 'arm', hand: 'fore', leg: 'hips', shin: 'leg', foot: 'shin', toe: 'foot',
}
export const PARENTS: number[] = BONES.map(name => {
  const side = /[LR]$/.exec(name)?.[0] ?? ''
  const up = PARENT[side ? name.slice(0, -1) : name]
  return up === undefined ? -1 : BONES.indexOf((side && !['chest', 'hips'].includes(up) ? up + side : up) as Bone)
})

/** What a surface is made of. Stored per vertex. */
export const SKIN = 0, HORN = 1, TOOTH = 2, EYE = 3, FILM = 4

/** The head of a .bin model. The numbers follow it: positions, normals, bone numbers, bone weights, paint, matter, triangles. */
export interface ModelHead {
  vertices: number
  triangles: number
  /** x, y, z of each bone in the pose the model was sculpted in */
  bones: number[]
  /** positions are stored as 16-bit parts of this length */
  span: number
  /** the middle of the open mouth, where the roar and the breath come from */
  mouth: [number, number, number]
  /** smallest and largest x, y, z */
  box: number[]
}
