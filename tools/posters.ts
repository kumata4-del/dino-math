/** Draws the still pictures for the album and the icons. Opened by tools/posters.py. */
import { ACESFilmicToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { loadModel } from '../src/dino/model.ts'
import { pose } from '../src/dino/moves.ts'
import { Dino } from '../src/dino/rig.ts'
import { makeSkin } from '../src/dino/skin.ts'
import { KINDS } from '../src/dino/species.ts'
import { lightUp } from '../src/scene/light.ts'

const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.toneMapping = ACESFilmicToneMapping
const scene = new Scene()
lightUp(scene, renderer)

/** A picture as a data: address. `head` is a close view for the icon. */
async function draw(id: string, rare: boolean, w: number, h: number, head = false): Promise<string> {
  const kind = KINDS.find(s => s.id === id)!, model = await loadModel(`/src/dino/models/${id}.bin`), dino = new Dino(model, makeSkin(kind.palette, rare ? kind.rare.finish : 'plain', kind.scales), kind.stance)
  // A flyer lifts its wings, so that both are seen.
  const flies = kind.stance === 'fly'
  dino.show(pose(kind.stance, flies ? 0.4 : 1.2, head ? 'roar' : undefined, 0.75))
  dino.rotation.y = head ? -0.75 : id === 'ptera' ? -0.85 : -0.55
  scene.add(dino)
  dino.updateMatrixWorld(true)
  const camera = new PerspectiveCamera(24, w / h, 0.1, 60), at = new Vector3(), p = new Vector3(), away = new Vector3(0, 0.16, 1).normalize()
  camera.position.copy(away.multiplyScalar(14))
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  // The outline as the camera sees it, so that every animal fills its picture.
  const n = model.geometry.attributes.position.count, low = new Vector3(Infinity, Infinity, 0), high = new Vector3(-Infinity, -Infinity, 0)
  const skull = head ? dino.mouth.getWorldPosition(new Vector3()).project(camera) : null
  for (let i = 0; i < n; i += 3) {
    dino.mesh.getVertexPosition(i, p)
    p.applyMatrix4(dino.mesh.matrixWorld).project(camera)
    if (skull && (Math.abs(p.x - skull.x) > 0.24 || Math.abs(p.y - skull.y) > 0.3)) continue
    low.min(p)
    high.max(p)
  }
  at.addVectors(low, high).multiplyScalar(0.5)
  const grow = (head ? 1.75 : 1.86) / Math.max(high.x - low.x, high.y - low.y)
  renderer.setSize(w, h)
  camera.setViewOffset(w, h, ((at.x + 1) / 2) * w - w / grow / 2, ((1 - at.y) / 2) * h - h / grow / 2, w / grow, h / grow)
  renderer.render(scene, camera)
  dino.dispose()
  return renderer.domElement.toDataURL('image/png')
}
Object.assign(window, { draw, ids: KINDS.map(s => s.id) })
document.title = 'ready'
