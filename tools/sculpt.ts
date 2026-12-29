/** node tools/sculpt.ts trex tricera ...   (no name: all) — makes src/dino/models/<name>.bin from tools/sculpt/species/<name>.ts */
import { readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { MeshoptSimplifier } from 'meshoptimizer'
import { build } from './sculpt/build.ts'

await MeshoptSimplifier.ready
const here = import.meta.dirname
const names = process.argv.slice(2)
for (const name of names.length ? names : readdirSync(`${here}/sculpt/species`).map(f => f.replace('.ts', ''))) {
  const started = Date.now()
  const { head, data } = build((await import(`./sculpt/species/${name}.ts`)).default)
  const file = gzipSync(data, { level: 9 })
  writeFileSync(`${here}/../src/dino/models/${name}.bin`, file)
  console.log(`${name}: ${head.vertices} vertices, ${head.triangles} triangles, ${Math.round(file.length / 1024)} kB, box ${head.box.map(x => x.toFixed(2)).join(' ')}, ${((Date.now() - started) / 1000).toFixed(1)} s`)
}
