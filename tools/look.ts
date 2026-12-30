/** Draws animals from several sides for the sculptor. Opened by tools/look.py. */
import { ACESFilmicToneMapping, Color, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer } from 'three'
import { BONES } from '../src/dino/bones.ts'
import { loadModel } from '../src/dino/model.ts'
import { ACTS, pose, type Act } from '../src/dino/moves.ts'
import { Dino } from '../src/dino/rig.ts'
import { FINISHES, makeSkin, type Finish } from '../src/dino/skin.ts'
import { KINDS } from '../src/dino/species.ts'
import { lightUp } from '../src/scene/light.ts'

const query = new URLSearchParams(location.search), ids = query.get('id')!.split(','), views = query.get('views')!.split(','), cells = ids.flatMap(id => views.map(view => ({ id, view })))
const W = Number(query.get('w') ?? 760), H = Number(query.get('h') ?? 560), columns = Math.min(cells.length, Number(query.get('columns') ?? 2)), rows = Math.ceil(cells.length / columns)
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(W * columns, H * rows)
renderer.toneMapping = ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFShadowMap
renderer.setScissorTest(true)
document.body.append(renderer.domElement)

const scene = new Scene()
scene.background = new Color(query.get('sky') ?? '#9fb6b0')
lightUp(scene, renderer)
const ground = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.4 }))
ground.rotation.x = -Math.PI / 2
ground.receiveShadow = true
scene.add(ground)

const finish = (query.get('finish') ?? 'plain') as Finish

/** A view is a side, an act@share or a finish, e.g. side, front, roar@0.5, bite@0.52, gold. The views crown, crown-front and crown-back come close to the crown. */
for (const [i, { id, view }] of cells.entries()) {
  const kind = KINDS.find(s => s.id === id)!
  const model = await loadModel(`/src/dino/models/${id}.bin`), { box } = model.head, palette = { ...kind.palette, ...JSON.parse(query.get('palette') ?? '{}') }
  const middle = new Vector3((box[0] + box[3]) / 2, (box[1] + box[4]) / 2, 0), wide = box[3] - box[0], tall = box[4] - box[1]
  const [name, share] = view.split('@'), act = name in ACTS ? (name as Act) : undefined
  const dino = new Dino(model, makeSkin(palette, name === 'rare' ? kind.rare.finish : (FINISHES as readonly string[]).includes(name) ? (name as Finish) : finish, kind.scales), kind.stance)
  dino.reach = 0.3
  if (query.has('crown') || view.startsWith('crown')) dino.wear(kind.crown)
  dino.show(pose(kind.stance, 1.2, act, act ? ACTS[act] * Number(share ?? 0.5) : 0))
  scene.add(dino)
  const camera = new PerspectiveCamera(26, W / H, 0.1, 60), aim = middle.clone()
  let from = new Vector3(0.62, 0.2, 1), size = Math.max(wide * 0.98, tall * 1.35)
  if (name === 'side') (from = new Vector3(0, 0.05, 1)), (size = Math.max(wide * 1.06, tall * 1.3))
  if (name === 'front') from = new Vector3(1, 0.12, 0.32)
  if (name === 'back') from = new Vector3(-0.8, 0.45, 0.8)
  if (name === 'top') from = new Vector3(0.01, 1, 0.02)
  if (name === 'head' || name === 'face' || name === 'jaws') {
    dino.updateMatrixWorld(true)
    const h = BONES.indexOf('head') * 3, m = model.head.mouth
    aim.set((model.head.bones[h] + m[0]) / 2 + wide * 0.02, (model.head.bones[h + 1] + m[1]) / 2 + tall * 0.02, 0)
    size = Math.max(0.5, (m[0] - model.head.bones[h]) * 2.6)
    from = name === 'head' ? new Vector3(0.45, 0.1, 1) : name === 'face' ? new Vector3(1, 0.05, 0.35) : new Vector3(0.8, -0.25, 0.8)
    if (name === 'jaws') dino.show(pose(kind.stance, 1.2, 'roar', ACTS.roar * 0.45))
  }
  if (name.startsWith('crown')) {
    dino.updateMatrixWorld(true)
    dino.crown!.getWorldPosition(aim).y += kind.crown.size * 0.4
    size = kind.crown.size * 6
    from = name === 'crown-front' ? new Vector3(1, 0.3, 0.35) : name === 'crown-back' ? new Vector3(-0.8, 0.5, 0.8) : new Vector3(0.35, 0.22, 1)
  }
  camera.position.copy(aim).add(from.normalize().multiplyScalar((size / 2 / Math.tan((camera.fov * Math.PI) / 360)) / Math.min(1.36, W / H) + size * 0.3))
  camera.lookAt(aim)
  const x = (i % columns) * W, y = (rows - 1 - Math.floor(i / columns)) * H
  renderer.setViewport(x, y, W, H)
  renderer.setScissor(x, y, W, H)
  renderer.render(scene, camera)
  dino.dispose()
}
document.title = 'ready'
