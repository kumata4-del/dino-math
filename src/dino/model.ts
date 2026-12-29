import { BufferAttribute, BufferGeometry } from 'three'
import type { ModelHead } from './bones.ts'

export interface Model { head: ModelHead; geometry: BufferGeometry }

/** Fetches a .bin made by tools/sculpt.ts. It is packed with gzip. */
export async function loadModel(url: string): Promise<Model> {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
  return readModel(await new Response(answer.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

export function readModel(file: ArrayBuffer): Model {
  const size = new DataView(file).getUint32(0, true), head: ModelHead = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)))
  let at = 4 + size
  const take = (bytes: number) => file.slice(at, (at += bytes)), n = head.vertices, geometry = new BufferGeometry()
  const position = Float32Array.from(new Int16Array(take(n * 6)), x => (x / 32767) * head.span)
  at += (4 - ((n * 6) % 4)) % 4
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(new Int8Array(take(n * 4)), 4, true))
  geometry.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(take(n * 4)), 4))
  geometry.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(take(n * 4)), 4, true))
  geometry.setAttribute('paint', new BufferAttribute(new Uint8Array(take(n * 4)), 4, true))
  geometry.setAttribute('matter', new BufferAttribute(new Uint8Array(take(n * 4)), 4))
  geometry.setIndex(new BufferAttribute(new Uint16Array(take(head.triangles * 6)), 1))
  return { head, geometry }
}
