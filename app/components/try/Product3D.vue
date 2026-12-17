<script setup lang="ts">
// Interactive 3D product (t-shirt, cap, mug, notebook) for the /try page. Client-only (WebGL): render it
// inside <ClientOnly>, and key it by product so switching products builds a fresh scene.
// Units are centimetres: every model is scaled to its real size, so the logo is drawn at its real width.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export type Product3DId = 'tshirt' | 'cap' | 'mug' | 'book'

const props = defineProps<{
  productId: Product3DId
  logoUrl: string | null
  sizeCm: number
  rotation: number
  color: string
  resetKey: number
}>()

const emit = defineEmits<{ unsupported: [] }>()

const { t } = useI18n()

// ---------- per-product setup ----------

interface ProductSetup {
  url: string
  /** Scale: a fixed factor, or fit the bounding box size along an axis to a real size in cm. */
  fit: { scale: number } | { axis: 'x' | 'y' | 'z'; cm: number }
  /** Extra rotation (degrees) applied to the model so its print face looks at +z and it stands upright. */
  orient?: [number, number, number]
  /** Print zone in product-local cm: x from the centre, y from the bottom of the model. */
  zone: { width: number; height: number; centerY: number }
  defaultLogoY: number
  /** 'decal' projects from the front; 'wrap' bends the print around a cylinder (mug). */
  mode: 'decal' | 'wrap'
  decalDepth: number
  /** Which meshes take the chosen colour: all, or those whose name matches. */
  recolor: 'all' | RegExp
  roughness: number
  cloth?: boolean
}

const SETUPS: Record<Product3DId, ProductSetup> = {
  tshirt: {
    url: '/models/tshirt.glb',
    fit: { scale: 100 },
    zone: { width: 30, height: 30, centerY: 44 },
    defaultLogoY: 48,
    mode: 'decal',
    decalDepth: 14,
    recolor: 'all',
    roughness: 0.92,
    cloth: true,
  },
  cap: {
    url: '/models/cap.glb',
    fit: { axis: 'x', cm: 19 },
    zone: { width: 12, height: 6, centerY: 8 },
    defaultLogoY: 8.5,
    mode: 'decal',
    decalDepth: 6,
    recolor: 'all',
    roughness: 0.85,
  },
  mug: {
    url: '/models/mug.glb',
    // The file has the handle pointing at the camera; turn it to the side like a product shot.
    orient: [0, 90, 0],
    fit: { axis: 'y', cm: 9.5 },
    // Arc length in cm; ±7 cm keeps the print's centre clear of the handle.
    zone: { width: 14, height: 7.5, centerY: 4.8 },
    defaultLogoY: 4.8,
    mode: 'wrap',
    decalDepth: 0,
    recolor: 'all',
    roughness: 0.25,
  },
  book: {
    url: '/models/notebook.glb',
    fit: { axis: 'y', cm: 29.7 },
    zone: { width: 20, height: 27, centerY: 14.85 },
    defaultLogoY: 16,
    mode: 'decal',
    decalDepth: 3,
    recolor: /cover/i,
    roughness: 0.9,
  },
}

const setup = SETUPS[props.productId]
const ZONE = setup.zone

const containerRef = ref<HTMLElement | null>(null)
const ready = ref(false)
const draggingLogo = ref(false)
const hoveringLogo = ref(false)
const loadFailed = ref(false)
const windOn = ref(false)

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let controls: OrbitControls
let productGroup: THREE.Group
const productMeshes: THREE.Mesh[] = []
let paint: THREE.MeshStandardMaterial
let printMesh: THREE.Mesh | null = null
let printMaterial: THREE.MeshStandardMaterial
// Dashed frame around the logo, so it reads as movable. Never part of the print itself.
let outlineMesh: THREE.Mesh | null = null
let outlineMaterial: THREE.MeshBasicMaterial
let outlineTexture: THREE.CanvasTexture | null = null
let zoneTexture: THREE.CanvasTexture
let logoTexture: THREE.Texture | null = null
let logoImage: HTMLImageElement | null = null
let logoAspect = 1
let resizeObserver: ResizeObserver | null = null
const disposables: { dispose: () => void }[] = []

// Model size after fitting, in cm.
const dims = { width: 1, height: 1, depth: 1 }
// Mug body: cylinder radius and axis position (x, z) for the wrap print.
const wrap = { radius: 4, cx: 0, cz: 0, handleSign: 1 as 1 | -1 }
// Angle (rad) kept clear on each side of the handle.
const HANDLE_GAP = 0.5

// Logo centre in product-local cm (for 'wrap', x is the arc length from the front).
const logoPos = { x: 0, y: setup.defaultLogoY }
const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()

// ---------- cloth motion (t-shirt only) ----------
// The shirt is a static mesh, so the motion is faked in the vertex shader: travelling ripples (breeze / wind),
// a hem that lags behind when the shirt is spun (twist) and flares out with spin speed (flare). The amount of
// movement grows from the shoulders (none) to the hem (full), and the sleeves flutter too. The logo decal uses
// the same function in world space, so it stays glued to the fabric.

const windUniforms = {
  uTime: { value: 0 },
  uWind: { value: 0 },
  uTwist: { value: 0 },
  uFlare: { value: 0 },
  uTop: { value: 35 },
  uHeight: { value: 70 },
}

const WIND_GLSL = /* glsl */ `
uniform float uTime;
uniform float uWind;
uniform float uTwist;
uniform float uFlare;
uniform float uTop;
uniform float uHeight;
uniform float uInvScale;

float clothWeight(vec3 wp) {
  float h = clamp((uTop - wp.y) / uHeight, 0.0, 1.0);
  float sleeve = smoothstep(17.0, 30.0, abs(wp.x)) * 0.6;
  return max(h * h, sleeve);
}

// Ripple phases; shared by the offset and its slope (for lighting).
vec3 ripplePhase(vec3 wp) {
  return vec3(
    wp.y * 0.22 + wp.x * 0.12 - uTime * 2.6,
    wp.x * 0.31 - wp.y * 0.09 + uTime * 1.7,
    (wp.x + wp.y) * 0.5 + uTime * 3.9
  );
}

vec3 windOffset(vec3 p) {
  vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
  float h = clamp((uTop - wp.y) / uHeight, 0.0, 1.0);
  float body = h * h;
  float w = clothWeight(wp);

  vec3 d = vec3(0.0);
  vec3 ph = ripplePhase(wp);
  d.z += uWind * w * (sin(ph.x) * 1.4 + sin(ph.y) * 0.8 + sin(ph.z) * 0.35);
  // Sideways sway of the hem and sleeves, so the silhouette moves too.
  d.x += uWind * w * (sin(uTime * 1.3 + wp.y * 0.08) * 1.6 + sin(ph.y) * 0.5);

  float a = uTwist * body;
  d.x += -wp.z * a;
  d.z += wp.x * a;

  vec2 radial = wp.xz;
  d.xz += radial / (length(radial) + 0.001) * uFlare * body * 3.0;

  return d * uInvScale;
}

// Tilts the normal by the ripple slope so the moving folds catch the light.
vec3 windNormal(vec3 p, vec3 n) {
  vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
  float k = uWind * clothWeight(wp);
  vec3 ph = ripplePhase(wp);
  vec3 c = cos(ph) * vec3(1.4, 0.8, 0.35);
  float dfdx = k * (c.x * 0.12 + c.y * 0.31 + c.z * 0.5);
  float dfdy = k * (c.x * 0.22 - c.y * 0.09 + c.z * 0.5);
  return normalize(n + vec3(-dfdx, -dfdy, 0.0) * sign(n.z + 0.0001));
}
`

/** Adds the cloth motion to a material. invScale converts world cm back to the mesh's local units. */
const applyClothMotion = (mat: THREE.Material, invScale: number) => {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, windUniforms, { uInvScale: { value: invScale } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND_GLSL}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = windNormal(position, objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += windOffset(transformed);')
  }
  mat.customProgramCacheKey = () => `cloth-${invScale}`
}

const motion = { twist: 0, twistVel: 0, flare: 0, wind: 0, prevAzimuth: 0 }

const stepMotion = (dt: number, time: number) => {
  // Spin speed of the view, in rad/s (wrapped so ±π crossings don't spike).
  const az = controls.getAzimuthalAngle()
  let dAz = az - motion.prevAzimuth
  if (dAz > Math.PI) dAz -= Math.PI * 2
  if (dAz < -Math.PI) dAz += Math.PI * 2
  motion.prevAzimuth = az
  const omega = THREE.MathUtils.clamp(dAz / dt, -8, 8)

  // Damped spring: the hem trails the spin, then swings back and settles.
  motion.twistVel += (-40 * motion.twist - 5 * motion.twistVel + omega * 2) * dt
  motion.twist = THREE.MathUtils.clamp(motion.twist + motion.twistVel * dt, -0.35, 0.35)
  motion.flare += (Math.min(Math.abs(omega) * 0.35, 1.2) - motion.flare) * Math.min(1, dt * 4)

  const target = (windOn.value ? 1 : 0.12) * (draggingLogo.value ? 0.2 : 1)
  motion.wind += (target - motion.wind) * Math.min(1, dt * 2)
  const gust = windOn.value ? 0.75 + 0.25 * Math.sin(time * 0.7) + 0.1 * Math.sin(time * 2.3) : 1

  windUniforms.uTime.value = time
  windUniforms.uWind.value = motion.wind * gust
  windUniforms.uTwist.value = motion.twist
  windUniforms.uFlare.value = motion.flare
}

// ---------- model ----------

/** Loads the model, scales it to real size, puts its base at y = 0 and centres it on x/z. */
const loadModel = async () => {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(setup.url)

  // Wrap so our scale/rotation sit outside whatever transforms the file carries.
  const model = new THREE.Group()
  model.add(gltf.scene)
  if (setup.orient) model.rotation.set(...(setup.orient.map(THREE.MathUtils.degToRad) as [number, number, number]))
  model.updateMatrixWorld(true)

  let box = new THREE.Box3().setFromObject(model)
  if ('scale' in setup.fit) {
    model.scale.setScalar(setup.fit.scale)
  } else {
    const size = box.getSize(new THREE.Vector3())
    model.scale.setScalar(setup.fit.cm / size[setup.fit.axis])
  }
  model.updateMatrixWorld(true)
  box = new THREE.Box3().setFromObject(model)
  model.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)
  model.updateMatrixWorld(true)
  const size = box.getSize(new THREE.Vector3())
  dims.width = size.x
  dims.height = size.y
  dims.depth = size.z

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    productMeshes.push(mesh)
    disposables.push(mesh.geometry)
    const old = mesh.material as THREE.Material | THREE.Material[]
    const recolor = setup.recolor === 'all' || setup.recolor.test(mesh.name)
    if (recolor) {
      ;(Array.isArray(old) ? old : [old]).forEach(m => m.dispose())
      mesh.material = paint
    } else {
      ;(Array.isArray(old) ? old : [old]).forEach(m => disposables.push(m))
    }
  })

  productGroup.add(model)
  productGroup.position.y = -dims.height / 2
  productGroup.updateMatrixWorld(true)

  if (setup.cloth) {
    windUniforms.uTop.value = dims.height / 2
    windUniforms.uHeight.value = dims.height
  }
  if (setup.mode === 'wrap') measureMugBody()
}

/** Finds the mug body cylinder: radius from the side without the handle, axis from the front/back extent. */
const measureMugBody = () => {
  // Body depth (z) is the plain diameter; the handle only widens x.
  wrap.radius = dims.depth / 2
  wrap.cz = 0
  // Find which x side the handle is on by probing the left and right edges at mid-height.
  const y = dims.height / 2 + productGroup.position.y
  const probe = (dir: 1 | -1) => {
    raycaster.set(new THREE.Vector3(dir * 100, y, 0), new THREE.Vector3(-dir, 0, 0))
    const hit = raycaster.intersectObjects(productMeshes, false)[0]
    return hit ? Math.abs(hit.point.x) : 0
  }
  const handleOnRight = probe(1) > probe(-1)
  const halfW = dims.width / 2
  wrap.cx = handleOnRight ? -halfW + wrap.radius : halfW - wrap.radius
  wrap.handleSign = handleOnRight ? 1 : -1
}

// ---------- textures ----------

const makeZoneTexture = (label: string) => {
  const w = 480
  const h = Math.max(120, Math.round(w * (ZONE.height / ZONE.width)))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgba(232,93,38,0.08)'
  ctx.strokeStyle = 'rgba(232,93,38,0.85)'
  ctx.lineWidth = 6
  ctx.setLineDash([22, 14])
  ctx.beginPath()
  ctx.roundRect(6, 6, w - 12, h - 12, 24)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#E85D26'
  ctx.font = '600 30px "Space Mono", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label.toUpperCase(), w / 2, h / 2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const makeShadowTexture = () => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(0,0,0,0.32)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(canvas)
}

/** The logo drawn rotated onto a canvas sized to its rotated bounds (used by the wrap print). */
let rotatedTexture: THREE.CanvasTexture | null = null
const makeRotatedLogo = (img: HTMLImageElement, deg: number) => {
  const rad = THREE.MathUtils.degToRad(deg)
  const w = 512
  const h = w * logoAspect
  const cos = Math.abs(Math.cos(rad))
  const sin = Math.abs(Math.sin(rad))
  const bw = w * cos + h * sin
  const bh = w * sin + h * cos
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(bw)
  canvas.height = Math.ceil(bh)
  const ctx = canvas.getContext('2d')!
  ctx.translate(bw / 2, bh / 2)
  ctx.rotate(rad)
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  rotatedTexture?.dispose()
  rotatedTexture = new THREE.CanvasTexture(canvas)
  rotatedTexture.colorSpace = THREE.SRGBColorSpace
  rotatedTexture.anisotropy = renderer?.capabilities.getMaxAnisotropy() ?? 1
  // Size of the rotated print in cm, for a logo sizeCm wide.
  return { tex: rotatedTexture, width: (bw / w) * props.sizeCm, height: (bh / w) * props.sizeCm }
}

// ---------- print (logo / print zone) ----------

/** First product surface hit from the front at product-local (x, y): world point + the mesh it lies on. */
const frontSurfaceHit = (x: number, y: number) => {
  const worldY = y + productGroup.position.y
  raycaster.set(new THREE.Vector3(x, worldY, 500), new THREE.Vector3(0, 0, -1))
  return raycaster.intersectObjects(productMeshes, false)[0] ?? null
}

const buildDecalPrint = (hasLogo: boolean) => {
  const width = hasLogo ? props.sizeCm : ZONE.width
  const height = hasLogo ? props.sizeCm * logoAspect : ZONE.height
  const hit = hasLogo ? frontSurfaceHit(logoPos.x, logoPos.y) : frontSurfaceHit(0, ZONE.centerY)
  if (!hit) return null
  // CSS rotate() is clockwise; a positive Euler z is counter-clockwise when seen from the front.
  const orientation = new THREE.Euler(0, 0, hasLogo ? -THREE.MathUtils.degToRad(props.rotation) : 0)
  printMaterial.map = hasLogo ? logoTexture : zoneTexture
  const mesh = hit.object as THREE.Mesh
  const geo = new DecalGeometry(mesh, hit.point, orientation, new THREE.Vector3(width, height, setup.decalDepth))
  if (!hasLogo) return { geo, outline: null }
  const pad = outlinePad(width, height)
  const outline = {
    geo: new DecalGeometry(mesh, hit.point, orientation, new THREE.Vector3(width + pad * 2, height + pad * 2, setup.decalDepth)),
    width: width + pad * 2,
    height: height + pad * 2,
  }
  return { geo, outline }
}

const outlinePad = (width: number, height: number) => Math.max(0.5, Math.max(width, height) * 0.05)

/** Dashed rounded rectangle on a canvas with the frame's aspect, so dashes keep their length. */
const makeOutlineTexture = (widthCm: number, heightCm: number) => {
  const pxPerCm = 512 / Math.max(widthCm, heightCm)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(8, Math.round(widthCm * pxPerCm))
  canvas.height = Math.max(8, Math.round(heightCm * pxPerCm))
  const ctx = canvas.getContext('2d')!
  const line = 9 // px on the 512 px long side — scales with the logo, so small products get a fine frame
  const inset = line / 2 + 1
  ctx.lineWidth = line
  ctx.lineCap = 'round'
  ctx.setLineDash([26, 18])
  ctx.strokeStyle = '#E85D26'
  ctx.beginPath()
  ctx.roundRect(inset, inset, canvas.width - inset * 2, canvas.height - inset * 2, Math.min(18, canvas.width / 6))
  ctx.stroke()
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = renderer?.capabilities.getMaxAnisotropy() ?? 1
  return tex
}

/** Arc range (cm, measured from the front) the print may cover: all the way round except the handle. */
const wrapArcRange = () => {
  const handle = wrap.handleSign * Math.PI / 2
  return {
    lo: (handle - Math.PI * 2 + HANDLE_GAP) * wrap.radius,
    hi: (handle - HANDLE_GAP) * wrap.radius,
  }
}

/** A band of cylinder just outside the mug body; its UVs span the print, so it wraps at true arc length.
 *  The print is shrunk if needed to fit the body's printable height and the arc clear of the handle. */
const buildWrapPrint = (hasLogo: boolean) => {
  let width = ZONE.width
  let height = ZONE.height
  let centerArc = 0
  let centerY = ZONE.centerY
  if (hasLogo && logoImage) {
    const r = makeRotatedLogo(logoImage, props.rotation)
    width = r.width
    height = r.height
    centerArc = logoPos.x
    centerY = logoPos.y
    printMaterial.map = r.tex
  } else {
    printMaterial.map = zoneTexture
  }

  const margin = dims.height * 0.09 // rim at the top, rounded edge at the bottom
  const maxHeight = dims.height - margin * 2
  const range = wrapArcRange()
  const fit = Math.min(1, maxHeight / height, (range.hi - range.lo) / width)
  width *= fit
  height *= fit
  centerY = THREE.MathUtils.clamp(centerY, margin + height / 2, dims.height - margin - height / 2)
  centerArc = THREE.MathUtils.clamp(centerArc, range.lo + width / 2, range.hi - width / 2)
  if (hasLogo) {
    logoPos.x = centerArc
    logoPos.y = centerY
  }

  const band = (r: number, w: number, h: number) => {
    const thetaLength = w / r
    const thetaStart = centerArc / r - thetaLength / 2
    const g = new THREE.CylinderGeometry(r, r, h, 96, 1, true, thetaStart, thetaLength)
    g.translate(wrap.cx, centerY + productGroup.position.y, wrap.cz)
    return g
  }
  const geo = band(wrap.radius + 0.04, width, height)
  if (!hasLogo) return { geo, outline: null }
  const pad = outlinePad(width, height)
  const outline = { geo: band(wrap.radius + 0.06, width + pad * 2, height + pad * 2), width: width + pad * 2, height: height + pad * 2 }
  return { geo, outline }
}

const rebuildPrint = () => {
  if (!renderer || !productMeshes.length) return
  if (printMesh) {
    scene.remove(printMesh)
    printMesh.geometry.dispose()
    printMesh = null
  }
  if (outlineMesh) {
    scene.remove(outlineMesh)
    outlineMesh.geometry.dispose()
    outlineMesh = null
  }
  const hasLogo = !!logoTexture
  productGroup.updateMatrixWorld(true)
  const built = setup.mode === 'wrap' ? buildWrapPrint(hasLogo) : buildDecalPrint(hasLogo)
  if (!built) return
  printMaterial.needsUpdate = true
  printMesh = new THREE.Mesh(built.geo, printMaterial)
  printMesh.renderOrder = 1
  scene.add(printMesh)

  if (built.outline) {
    outlineTexture?.dispose()
    outlineTexture = makeOutlineTexture(built.outline.width, built.outline.height)
    outlineMaterial.map = outlineTexture
    outlineMaterial.needsUpdate = true
    outlineMesh = new THREE.Mesh(built.outline.geo, outlineMaterial)
    outlineMesh.renderOrder = 2
    outlineMesh.visible = hoveringLogo.value || draggingLogo.value
    scene.add(outlineMesh)
  }
}

// Frame and drag cursor only while the logo is hovered or dragged.
// The cursor goes on the canvas itself: OrbitControls writes `cursor: auto` there, which beats the parent's.
watch([hoveringLogo, draggingLogo], ([hover, drag]) => {
  if (outlineMesh) outlineMesh.visible = hover || drag
  if (renderer) renderer.domElement.style.cursor = drag ? 'grabbing' : hover ? 'grab' : ''
})

let printQueued = false
const queuePrint = () => {
  if (printQueued) return
  printQueued = true
  requestAnimationFrame(() => {
    printQueued = false
    rebuildPrint()
  })
}

const loadLogo = (url: string | null) => {
  if (logoTexture) {
    logoTexture.dispose()
    logoTexture = null
  }
  logoImage = null
  if (!url) {
    queuePrint()
    return
  }
  new THREE.TextureLoader().load(url, (tex) => {
    if (url !== props.logoUrl) {
      tex.dispose()
      return
    }
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = renderer?.capabilities.getMaxAnisotropy() ?? 1
    const img = tex.image as HTMLImageElement
    logoAspect = img.width ? img.height / img.width : 1
    logoImage = img
    logoTexture = tex
    queuePrint()
  })
}

// ---------- pointer: drag the logo, otherwise orbit ----------

const setPointer = (e: PointerEvent) => {
  const rect = renderer!.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
}

const hitsLogo = (e: PointerEvent) => {
  if (!printMesh || !logoTexture) return false
  setPointer(e)
  const targets = outlineMesh ? [printMesh, outlineMesh] : [printMesh]
  return raycaster.intersectObjects(targets, false).length > 0
}

const moveLogoTo = (e: PointerEvent) => {
  setPointer(e)
  const hit = raycaster.intersectObjects(productMeshes, false)[0]
  if (!hit || !hit.face) return
  const halfW = ZONE.width / 2
  const halfH = ZONE.height / 2
  if (setup.mode === 'wrap') {
    // Unwrap the angle around the side opposite the handle, so dragging across the back is continuous.
    const opposite = -wrap.handleSign * Math.PI / 2
    let angle = Math.atan2(hit.point.x - wrap.cx, hit.point.z - wrap.cz)
    while (angle < opposite - Math.PI) angle += Math.PI * 2
    while (angle > opposite + Math.PI) angle -= Math.PI * 2
    logoPos.x = angle * wrap.radius // fitted and clamped in buildWrapPrint
    logoPos.y = hit.point.y - productGroup.position.y
    queuePrint()
    return
  } else {
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
    if (normal.z < 0.25) return // only the front
    logoPos.x = THREE.MathUtils.clamp(hit.point.x, -halfW, halfW)
  }
  logoPos.y = THREE.MathUtils.clamp(hit.point.y - productGroup.position.y, ZONE.centerY - halfH, ZONE.centerY + halfH)
  queuePrint()
}

const onPointerDown = (e: PointerEvent) => {
  if (!hitsLogo(e)) return
  draggingLogo.value = true
  controls.enabled = false
  renderer!.domElement.setPointerCapture(e.pointerId)
}

const onPointerMove = (e: PointerEvent) => {
  if (draggingLogo.value) {
    moveLogoTo(e)
    return
  }
  if (e.pointerType === 'mouse') hoveringLogo.value = hitsLogo(e)
}

const onPointerLeave = () => {
  if (!draggingLogo.value) hoveringLogo.value = false
}

const onPointerUp = (e: PointerEvent) => {
  if (!draggingLogo.value) return
  draggingLogo.value = false
  controls.enabled = true
  renderer?.domElement.releasePointerCapture(e.pointerId)
}

// ---------- view ----------

const cameraHome = new THREE.Vector3(0, 4, 150)

/** Frames the model: distance so its larger side fills ~75% of the view. */
const frameModel = () => {
  const fov = THREE.MathUtils.degToRad(camera.fov)
  const extent = Math.max(dims.height, dims.width / Math.max(camera.aspect, 0.75))
  const dist = (extent / 0.68 / 2) / Math.tan(fov / 2) + dims.depth / 2
  cameraHome.set(0, dims.height * 0.06, dist)
  camera.near = dist / 50
  camera.far = dist * 10
  camera.updateProjectionMatrix()
  controls.minDistance = dist * 0.45
  controls.maxDistance = dist * 1.5
}

const resetView = () => {
  camera.position.copy(cameraHome)
  controls.target.set(0, 0, 0)
  controls.update()
}

const resize = () => {
  const el = containerRef.value
  if (!el || !renderer) return
  const { clientWidth: w, clientHeight: h } = el
  if (!w || !h) return
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}

onMounted(() => {
  const el = containerRef.value!
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  } catch {
    emit('unsupported')
    return
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  renderer.domElement.style.touchAction = 'none'
  el.appendChild(renderer.domElement)

  scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envMap
  scene.environmentIntensity = 0.85
  pmrem.dispose()
  disposables.push(envMap)

  camera = new THREE.PerspectiveCamera(30, 4 / 3, 1, 1000)

  const key = new THREE.DirectionalLight(0xffffff, 1.3)
  key.position.set(-60, 90, 120)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xffffff, 0.5)
  rim.position.set(80, 40, -100)
  scene.add(rim)

  paint = new THREE.MeshStandardMaterial({
    color: new THREE.Color(props.color),
    roughness: setup.roughness,
    side: THREE.DoubleSide,
  })
  zoneTexture = makeZoneTexture(t('try.logo_zone'))
  printMaterial = new THREE.MeshStandardMaterial({
    transparent: true,
    roughness: Math.min(setup.roughness, 0.8),
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  })
  outlineMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    toneMapped: false,
  })
  if (setup.cloth) {
    applyClothMotion(paint, 0.01) // shirt meshes are in metres under a ×100 parent
    applyClothMotion(printMaterial, 1) // decal geometry is already in world cm
    applyClothMotion(outlineMaterial, 1)
  }
  disposables.push(paint, zoneTexture, printMaterial, outlineMaterial)

  productGroup = new THREE.Group()
  scene.add(productGroup)

  const shadowTex = makeShadowTexture()
  const shadowGeo = new THREE.PlaneGeometry(1, 1)
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  const shadow = new THREE.Mesh(shadowGeo, shadowMat)
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  disposables.push(shadowTex, shadowGeo, shadowMat)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.enablePan = false
  controls.minPolarAngle = THREE.MathUtils.degToRad(40)
  controls.maxPolarAngle = THREE.MathUtils.degToRad(115)

  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', onPointerDown, { capture: true })
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('pointerleave', onPointerLeave)

  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(el)
  resize()

  const clock = new THREE.Clock()
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05)
    controls.update()
    if (setup.cloth && ready.value) stepMotion(dt || 0.016, clock.elapsedTime)
    renderer!.render(scene, camera)
  })

  loadModel()
    .then(() => {
      if (!renderer) return // unmounted while loading
      shadow.scale.set(dims.width * 1.3, Math.max(dims.depth, dims.width * 0.4) * 1.3, 1)
      shadow.position.y = -dims.height / 2 - dims.height * 0.02
      frameModel()
      resetView()
      motion.prevAzimuth = controls.getAzimuthalAngle()
      loadLogo(props.logoUrl)
      rebuildPrint()
      ready.value = true
    })
    .catch(() => {
      loadFailed.value = true
      emit('unsupported')
    })
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (!renderer) return
  renderer.setAnimationLoop(null)
  controls.dispose()
  printMesh?.geometry.dispose()
  outlineMesh?.geometry.dispose()
  outlineTexture?.dispose()
  logoTexture?.dispose()
  rotatedTexture?.dispose()
  disposables.forEach(d => d.dispose())
  renderer.dispose()
  renderer.domElement.remove()
  renderer = null
})

watch(() => props.logoUrl, loadLogo)
watch(() => [props.sizeCm, props.rotation], queuePrint)
watch(() => props.color, c => paint?.color.set(c))
watch(() => props.resetKey, () => {
  logoPos.x = 0
  logoPos.y = setup.defaultLogoY
  queuePrint()
  resetView()
})
</script>

<template>
  <div class="absolute inset-0">
    <div
      ref="containerRef"
      class="absolute inset-0"
    />

    <div
      v-if="!ready && !loadFailed"
      class="absolute inset-0 flex items-center justify-center pointer-events-none font-mono text-[11px] text-muted tracking-[0.1em] uppercase"
    >
      {{ t('try.loading_3d') }}
    </div>

    <div
      v-if="ready"
      class="absolute pointer-events-none flex items-center gap-1.5 rounded-full font-sans text-[11px]"
      style="top: 16px; left: 16px; background: rgba(15,15,15,0.75); backdrop-filter: blur(8px); padding: 6px 12px; color: rgba(255,255,255,0.85);"
    >
      <span>⟲</span> {{ t('try.rotate_hint') }}
      <span v-if="logoUrl" class="hidden sm:inline">· ✥ {{ t('try.drag_hint') }}</span>
    </div>

    <div v-if="ready" class="absolute flex flex-col items-end gap-2" style="top: 16px; right: 16px;">
      <button
        type="button"
        class="rounded-full font-sans text-[11px] font-semibold border-none cursor-pointer transition-all duration-200 bg-white/90 text-dark hover:bg-white"
        style="padding: 6px 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);"
        @click="resetView"
      >
        {{ t('try.reset_view') }}
      </button>
      <button
        v-if="setup.cloth"
        type="button"
        class="rounded-full font-sans text-[11px] font-semibold border-none cursor-pointer transition-all duration-200"
        :class="windOn ? 'bg-accent text-white' : 'bg-white/90 text-dark hover:bg-white'"
        style="padding: 6px 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);"
        :aria-pressed="windOn"
        @click="windOn = !windOn"
      >
        💨 {{ t('try.wind') }}
      </button>
    </div>
  </div>
</template>
