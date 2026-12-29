import { Color, DirectionalLight, HemisphereLight, PMREMGenerator, Scene, type WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/** What shiny things mirror. The graphics card draws it, so it is lost with its memory. */
export function surround(scene: Scene, renderer: WebGLRenderer): void {
  const maker = new PMREMGenerator(renderer)
  scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.32
  maker.dispose()
}

/** The light of a late afternoon, as in the backdrops: the sun high at the back left, a soft light on the faces, a warm edge from behind. */
export function lightUp(scene: Scene, renderer: WebGLRenderer): void {
  surround(scene, renderer)
  scene.add(new HemisphereLight(new Color('#bfe0ff'), new Color('#7a5a35'), 1.15))
  const sun = new DirectionalLight(new Color('#fff0d4'), 2.6)
  sun.position.set(-1.6, 6.2, 1.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 3
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.025
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4.5, bottom: -2.5, near: 0.5, far: 16 })
  const edge = new DirectionalLight(new Color('#ffb46b'), 1.6)
  edge.position.set(-3, 3.2, -4.5)
  const face = new DirectionalLight(new Color('#ffe9cf'), 1.5)
  face.position.set(3.4, 2.6, 5)
  scene.add(sun, sun.target, edge, face)
}
