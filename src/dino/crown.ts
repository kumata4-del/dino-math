import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Where a crown sits: the middle of its rim on the sculpted head (x, y), its radius, how far it leans back and how far it is turned (radians). */
export interface Seat { at: [number, number]; size: number; lean: number; turn?: number }

const POINTS = 6, STEPS = 16, BAND = 0.44, TOP = 1.12, THICK = 0.1
/** How high the wall is, `u` of the way round, and how far out it stands at a height: a little wider above. */
const high = (u: number) => BAND + (TOP - BAND) * Math.abs(((u * POINTS) % 1) * 2 - 1) ** 1.25
const out = (y: number) => 1 + 0.17 * y

function wall(): BufferGeometry {
  const n = POINTS * STEPS, rows = 5, at: number[] = [], faces: number[] = []
  // Outside, inside and the edge on top have corners of their own, so that they shine apart.
  const strip = (count: number, place: (u: number, k: number) => [number, number]) => {
    const base = at.length / 3
    for (let i = 0; i <= n; i++) for (let k = 0; k < count; k++) {
      const u = i / n, [r, y] = place(u, k), a = u * Math.PI * 2
      at.push(Math.cos(a) * r, y, Math.sin(a) * r)
      if (i && k) faces.push(base + (i - 1) * count + k - 1, base + (i - 1) * count + k, base + i * count + k - 1, base + i * count + k - 1, base + (i - 1) * count + k, base + i * count + k)
    }
  }
  strip(rows, (u, k) => [out((high(u) * k) / (rows - 1)), (high(u) * k) / (rows - 1)])
  strip(2, (u, k) => [out(high(u)) - THICK * k, high(u)])
  strip(rows, (u, k) => [out((high(u) * (rows - 1 - k)) / (rows - 1)) - THICK, (high(u) * (rows - 1 - k)) / (rows - 1)])
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(Float32Array.from(at), 3))
  shape.setIndex(faces)
  shape.computeVertexNormals()
  return shape
}
const ball = (r: number, a: number, far: number, y: number, flat = 1) => new SphereGeometry(r, 14, 10).scale(flat, 1, 1).translate(far, y, 0).rotateY(-a)
const ring = (y: number, thick: number) => new TorusGeometry(out(y) - 0.02, thick, 8, 56).rotateX(Math.PI / 2).translate(0, y, 0)

/** One crown for all heads, made once: gold and jewels. */
let parts: [BufferGeometry, MeshStandardMaterial][] | undefined
function make(): [BufferGeometry, MeshStandardMaterial][] {
  const turn = (i: number) => (i / POINTS) * Math.PI * 2, spots = Array.from({ length: POINTS }, (_, i) => i)
  const plain = (shape: BufferGeometry) => (shape.deleteAttribute('uv'), shape)
  const gold = mergeGeometries([wall(), ring(0.02, 0.075), ring(BAND - 0.04, 0.045), ...spots.map(i => ball(0.135, turn(i), out(TOP) - THICK / 2, TOP + 0.07))].map(plain))
  const jewels = mergeGeometries(spots.flatMap(i => [ball(0.14, turn(i), out(0.21), 0.21, 0.55), ball(0.085, turn(i + 0.5), out(0.21), 0.21, 0.55)].map((shape, small) => {
    const color = new Color(small ? '#f4fbff' : ['#ff1f3d', '#1f7bff', '#12c46a'][i % 3]), n = shape.getAttribute('position').count
    return plain(shape).setAttribute('color', new BufferAttribute(Float32Array.from({ length: n * 3 }, (_, k) => color.toArray()[k % 3]), 3))
  })))
  return [
    [gold, new MeshStandardMaterial({ color: '#ffbf1f', metalness: 0.72, roughness: 0.24, emissive: '#a85a00', emissiveIntensity: 0.34 })],
    [jewels, new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, emissive: '#ffffff', emissiveIntensity: 0.05 })],
  ]
}

/** `head` is the place of the bone it hangs on. */
export function makeCrown({ at, size, lean, turn = 0 }: Seat, head: number[]): Group {
  const crown = new Group()
  for (const [shape, stuff] of (parts ??= make())) {
    const mesh = new Mesh(shape, stuff)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.rotation.y = turn
    crown.add(mesh)
  }
  crown.position.set(at[0] - head[0], at[1] - head[1], 0)
  crown.rotation.z = lean
  crown.scale.setScalar(size)
  return crown
}
