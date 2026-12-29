import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, RGBAFormat } from 'three'

/** Colours of one animal, as #rrggbb. */
export interface Palette {
  back: string
  flank: string
  belly: string
  /** stripes and spots */
  pattern: string
  /** crest, face, warning marks */
  accent: string
  horn: string
  iris: string
}
/** Order matters: the number goes into the shader. */
export const FINISHES = ['plain', 'gold', 'fire', 'ice', 'thunder', 'galaxy', 'rainbow', 'shadow'] as const
export type Finish = (typeof FINISHES)[number]

/** One tile of scales: R height, G a random number for each scale, B a second, finer height. It repeats without a seam. */
function scaleTile(): DataTexture {
  const size = 256, data = new Uint8Array(size * size * 4)
  let seed = 7
  const random = () => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647
  const layer = (cells: number, write: (i: number, height: number, id: number) => void) => {
    const points = Array.from({ length: cells * cells }, (_, i) => {
      const x = i % cells, y = Math.floor(i / cells)
      return [x + 0.5 + (y % 2 ? 0.25 : -0.25) + (random() - 0.5) * 0.42, y + 0.5 + (random() - 0.5) * 0.42, random()]
    })
    for (let i = 0; i < size * size; i++) {
      const x = ((i % size) / size) * cells, y = (Math.floor(i / size) / size) * cells
      let a = 9, b = 9, id = 0
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy, [px, py, r] = points[((cy + cells) % cells) * cells + ((cx + cells) % cells)]
        const d = Math.hypot(px + Math.floor(cx / cells) * cells - x, py + Math.floor(cy / cells) * cells - y)
        if (d < a) (b = a), (a = d), (id = r)
        else if (d < b) b = d
      }
      const edge = Math.min(1, (b - a) * 2.6)
      write(i, edge * (2 - edge) * (1 - a * 0.35), id)
    }
  }
  layer(12, (i, h, id) => ((data[i * 4] = h * 255), (data[i * 4 + 1] = id * 255)))
  layer(26, (i, h) => ((data[i * 4 + 2] = h * 255), (data[i * 4 + 3] = 255)))
  const tile = new DataTexture(data, size, size, RGBAFormat)
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.magFilter = LinearFilter
  tile.minFilter = LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.anisotropy = 4
  tile.needsUpdate = true
  return tile
}
let tile: DataTexture | undefined
export const scales = () => (tile ??= scaleTile())

const HEAD = /* glsl */ `
varying vec4 vPaint;
varying vec4 vMatter;
varying vec3 vBind;
varying vec3 vBindN;
`
const PIECES = /* glsl */ `
uniform sampler2D scales;
uniform vec3 cBack, cFlank, cBelly, cPattern, cAccent, cHorn, cIris;
uniform int finish;
uniform float clock, blink, flash, size;
vec3 around(vec3 n) { vec3 w = pow(abs(n), vec3(5.)); return w / (w.x + w.y + w.z); }
vec4 scaleAt(vec3 p, vec3 w) { return texture2D(scales, p.zy) * w.x + texture2D(scales, p.xz) * w.y + texture2D(scales, p.xy) * w.z; }
float tall(vec4 s, float fine) { return mix(s.r, s.b, fine); }
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.); }
float star(vec3 p, float n) {
  vec3 q = p * n, c = floor(q); float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  return h > .93 ? smoothstep(.32, .0, length(fract(q) - .5 - (fract(h * vec3(91.7, 57.3, 23.9)) - .5) * .4)) * (.6 + .4 * sin(clock * 3. + h * 400.)) : 0.;
}
`
const COLOR = /* glsl */ `
float kind = floor(vMatter.x + .5), wet = 0., metal = 0., rough = .68, soft = 1.;
vec3 around3 = around(normalize(vBindN)), glow = vec3(0.);
float fine = vMatter.w;
vec4 grain = scaleAt(vBind * size, around3);
float bumps = tall(grain, fine), ao = vPaint.w, stripe = 0., belly = vPaint.x, lid = 1.;
vec3 paintColor, eye = vec3(0.), shining = vec3(0.);
if (kind == 3.) {
  // The eyeball: vPaint holds the direction from its middle, z towards the pupil.
  vec3 e = normalize(vPaint.xyz * 2. - 1.);
  float ring = length(e.xy), slit = length(e.xy * vec2(2.6, 1.));
  vec3 iris = mix(cIris * 1.25, cIris * .35, smoothstep(.25, .74, ring)) * (.8 + .35 * sin(atan(e.y, e.x) * 26.));
  eye = mix(iris, vec3(.02), smoothstep(.5, .42, slit));
  eye = mix(eye, vec3(.03, .02, .02), smoothstep(.68, .78, ring));
  float shine = smoothstep(.26, .16, length(e.xy - vec2(.24, .36))) + .6 * smoothstep(.12, .06, length(e.xy - vec2(-.25, -.3)));
  // A scaly lid comes down from above, with a dark line where it ends.
  float brink = mix(1.1, -.75, blink);
  lid = smoothstep(.03, -.03, e.y - brink);
  shining = vec3(shine) + (finish == 7 ? vec3(1., .12, .05) * smoothstep(.75, .3, ring) * 1.6 : cIris * .22 * smoothstep(.75, .4, ring));
  belly = .15; ao = 1. - .75 * smoothstep(.16, .0, abs(e.y - brink));
  paintColor = mix(cBack, cFlank, .45) * (.82 + .36 * grain.g) * mix(.62, 1.06, smoothstep(.0, .7, bumps));
} else if (kind == 1.) {
  float line = sin(dot(vBind, vec3(41., 23., 37.)) + grain.b * 3.);
  paintColor = mix(cHorn * .55, cHorn * 1.15, smoothstep(0., .75, vPaint.x)) * (.92 + .08 * line);
  rough = .42; bumps = mix(1., grain.b, .12);
} else if (kind == 2.) {
  paintColor = mix(vec3(.62, .47, .28), vec3(1., .96, .86), smoothstep(0., .45, vPaint.x));
  rough = .22; bumps = 1.;
} else {
  float b = clamp(vPaint.x + (grain.g - .5) * .09, 0., 1.);
  paintColor = mix(cBack, cFlank, smoothstep(.05, .5, b));
  paintColor = mix(paintColor, cBelly, smoothstep(.55, .92, b));
  float p = vPaint.y + (grain.g - .5) * .16, w = max(fwidth(vPaint.y) * .8, .03);
  stripe = smoothstep(.5 - w, .5 + w, p) * step(.02, vPaint.y);
  paintColor = mix(paintColor, cPattern, stripe * .92);
  paintColor = mix(paintColor, cAccent, smoothstep(.2, .8, vPaint.z + (grain.g - .5) * .3));
  paintColor *= (.82 + .36 * grain.g) * mix(.62, 1.06, smoothstep(.0, .7, bumps));
  float inside = smoothstep(.42, .58, vMatter.y);
  soft = 1. - inside;
  paintColor = mix(paintColor, vec3(.55, .1, .11) * (.35 + .75 * ao), inside);
  wet = inside; rough = mix(.62, .28, inside);
  // Light shines through a wing.
  if (kind == 4.) { soft = .25; glow += paintColor * .22; }
}
if (finish != 0 && wet < .5 && kind != 2.) {
  float l = dot(paintColor, vec3(.3, .55, .15));
  if (finish == 1) {
    paintColor = mix(vec3(.55, .13, .0), vec3(1., .56, .05), clamp(l * 1.5 + .3 - stripe * .6, 0., 1.)) * mix(.45, 1., bumps);
    metal = .8; rough = .2 + .25 * (1. - bumps); glow += paintColor * .2 + star(vBind, 24.) * vec3(1., .85, .4);
  } else if (finish == 2) {
    vec4 flow = scaleAt(vBind * .9 - vec3(0., clock * .22, 0.), around3);
    float heat = smoothstep(.3, 1., flow.r * .55 + belly * .5 + .12 * sin(clock * 2. + vBind.x * 5.));
    float crack = 1. - smoothstep(.02, .42, bumps);
    paintColor = mix(vec3(.05, .012, .01), vec3(.4, .03, .004), heat) * mix(.6, 1., bumps);
    glow += mix(vec3(1.1, .09, .0), vec3(1.7, .55, .03), heat) * (crack * (.45 + heat * 1.1) + stripe * (.4 + heat * .6));
  } else if (finish == 3) {
    paintColor = mix(vec3(.004, .07, .3), vec3(.4, .8, 1.), clamp(l * .85 + stripe * .5, 0., 1.)) * mix(.6, 1.05, bumps);
    rough = .1; glow += vec3(.0, .1, .2) * (1. - bumps * .5) + star(vBind, 26.) * vec3(.8, .95, 1.);
  } else if (finish == 4) {
    // Thin zigzag sparks that run over a night-blue skin.
    float zig = abs(fract(vBind.y * 2.6 + clock * .7) - .5) + .5 * abs(fract(vBind.y * 7.1 - vBind.z * 4.) - .5);
    float line = abs(fract(vBind.x * 1.7 + zig * .8 - clock * .23) - .5);
    float bolt = smoothstep(.045, .0, line), halo = smoothstep(.22, .0, line);
    paintColor = mix(vec3(.012, .016, .07), vec3(1., .66, .02), clamp(stripe + smoothstep(.55, .9, belly), 0., 1.)) * mix(.55, 1., bumps);
    glow += vec3(1., .6, .05) * stripe * .3 + vec3(.12, .4, 1.) * halo * .55 + vec3(.75, .95, 1.) * bolt * 1.2; rough = .35;
  } else if (finish == 5) {
    vec4 cloud = scaleAt(vBind * .35 + clock * .01, around3);
    float mist = .5 + .5 * sin(vBind.x * 2.1 + sin(vBind.y * 3.3 + clock * .3) * 1.4 + cloud.r * .5);
    paintColor = mix(vec3(.008, .004, .045), mix(vec3(.3, .008, .36), vec3(.004, .12, .42), mist), smoothstep(.15, .95, l + mist * .3 - .1)) * mix(.55, 1., bumps);
    glow += paintColor * .4 + (star(vBind, 15.) + star(vBind + 3.1, 31.)) * vec3(1., .95, .85) + stripe * vec3(.02, .3, 1.) * .55; rough = .35;
  } else if (finish == 6) {
    paintColor = pow(hue(vBind.x * .32 + vBind.y * .25 + clock * .05 + stripe * .12), vec3(1.6)) * mix(.35, .8, bumps) * (.5 + .5 * l) + .012;
    glow += paintColor * .22 + star(vBind, 22.) * .8; rough = .25; metal = .25;
  } else {
    paintColor = mix(vec3(.018, .012, .035), vec3(.13, .06, .2), clamp(l * 1.4, 0., 1.)) * mix(.55, 1.1, bumps);
    glow += vec3(.62, .02, .16) * stripe * (.55 + .25 * sin(clock * 3. + vBind.x * 4.)); rough = .5;
  }
}
if (kind == 3.) {
  paintColor = mix(paintColor * ao, eye, lid); glow = mix(glow * ao, shining, lid);
  rough = mix(rough, .06, lid); metal *= 1. - lid; ao = 1.;
}
diffuseColor.rgb = paintColor;
`
const BUMP = /* glsl */ `
if (kind == 0. || kind == 1. || kind == 4.) {
  float depth = (kind == 1. ? .0025 : .0085) * vMatter.z * mix(1., .15, wet);
  vec3 dx = dFdx(vBind), dy = dFdy(vBind);
  float h0 = kind == 1. ? grain.b : tall(grain, fine);
  float hx = tall(scaleAt((vBind + dx) * size, around3), kind == 1. ? 1. : fine) - h0, hy = tall(scaleAt((vBind + dy) * size, around3), kind == 1. ? 1. : fine) - h0;
  vec3 vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition), r1 = cross(vy, normal), r2 = cross(normal, vx);
  float det = dot(vx, r1);
  // Far away a scale is smaller than a pixel: let the bumps fade.
  float near = 1. - smoothstep(.02, .09, max(length(dx), length(dy)) * size);
  vec3 g = sign(det) * (hx * r1 + hy * r2) * depth * near;
  normal = normalize(abs(det) * normal - g);
}
`
const GLOW = /* glsl */ `
{
  float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
  vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
  vec3 rim = finish == 2 ? vec3(1., .35, .05) : finish == 3 || finish == 4 ? vec3(.4, .75, 1.) : finish == 5 ? vec3(.6, .3, 1.) : finish == 7 ? vec3(.8, .1, .45) : vec3(1., .86, .62);
  // White for a moment when it is hit.
  totalEmissiveRadiance += vec3(1., .8, .9) * flash;
  totalEmissiveRadiance += glow + rim * edge * (.32 + .5 * clamp(dot(normal, up), 0., 1.)) * ao * soft;
}
`
const SHADE = /* glsl */ `
reflectedLight.indirectDiffuse *= ao * ao;
reflectedLight.indirectSpecular *= ao;
reflectedLight.directDiffuse *= mix(.45, 1., ao);
reflectedLight.directSpecular *= ao;
`

export interface Skin extends MeshStandardMaterial { live: Record<'clock' | 'blink' | 'flash', { value: number }> }

/** The larger `scale`, the finer the scales. */
export function makeSkin(palette: Palette, finish: Finish = 'plain', scale = 1): Skin {
  const material = new MeshStandardMaterial() as Skin, color = (c: string) => ({ value: new Color(c) })
  material.live = { clock: { value: 0 }, blink: { value: 0 }, flash: { value: 0 } }
  const uniforms = {
    ...material.live, scales: { value: scales() }, finish: { value: FINISHES.indexOf(finish) }, size: { value: 1.9 * scale },
    cBack: color(palette.back), cFlank: color(palette.flank), cBelly: color(palette.belly), cPattern: color(palette.pattern), cAccent: color(palette.accent), cHorn: color(palette.horn), cIris: color(palette.iris),
  }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 paint;\nattribute vec4 matter;${HEAD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint;\nvMatter = vec4(matter.x, matter.yzw / vec3(255., 127.5, 255.));\nvBind = position;\nvBindN = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${HEAD}${PIECES}`)
      .replace('#include <color_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', BUMP)
      .replace('#include <emissivemap_fragment>', GLOW)
      .replace('#include <aomap_fragment>', SHADE)
  }
  return material
}
