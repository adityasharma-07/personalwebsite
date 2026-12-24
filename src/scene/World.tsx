import { useEffect, useRef, useState } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import Desktop, { type OpenRequest } from '../desktop/Desktop'
import { DESK_ITEMS, PLACEHOLDER, itemIdFor } from './deskItems'
import { setStageAudio, sfx, unlock } from '../audio'
import { markFound, register } from '../found'
import InfoBadge from './InfoBadge'
import './world.css'

/**
 * Four camera stops, one level at a time:
 *   0 sky (whole island, far away)  ->  1 desk  ->  2 screen (live desktop)
 * (an island-level stop existed in commit 3eb742e if we ever want it back)
 */
export type Stage = 0 | 1 | 2
export type WorldApi = { back: () => void; forward: () => void }

// ---- Tunables ---------------------------------------------------------------
const FOV = 35
const MAX_SPEED = 0.6 // stages per second (one flight is roughly 2 s)
const SMOOTHING = 2.6 // higher = snappier
const SCREEN_W = 0.28 // metres, matches the model's screen quad
const SCREEN_H = 0.21
const DESK_PX = 800 // the desktop is 800x600 CSS px
const FIT_MARGIN = 1.07 // landed view shows the whole screen plus a sliver of bezel

const SKY_DIST = 36 // stage 0: tiny island lost in space
const SKY_DIR = new THREE.Vector3(0, 0.42, 1).normalize()
const ISLAND_LOCAL = new THREE.Vector3(0, -2.4, 0) // what stage 0 looks at


const DESK_FOCUS_OFFSET = new THREE.Vector3(0, 0.72, 0) // from the desk's floor centre
const DESK_WIDTH = 1.95 // metres of desk area to keep in view at the desk
const DESK_DIR = new THREE.Vector3(0.22, 0.42, 1).normalize()
// -----------------------------------------------------------------------------

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOutBack = (p: number) => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

type Part = 'island' | 'desk' | 'computer'
type Pose = { target: THREE.Vector3; dist: number; dir: THREE.Vector3 }
const newPose = (): Pose => ({ target: new THREE.Vector3(), dist: 1, dir: new THREE.Vector3(0, 0, 1) })

type Props = {
  /** element that receives data-stage / data-flying / data-landed for UI changes */
  rootRef: RefObject<HTMLElement | null>
  /** the starfield's constellation is only active while at the sky stage */
  interactiveRef: MutableRefObject<boolean>
  /** lets the starfield ignore presses that land on the 3D models */
  ignoreRef: MutableRefObject<(e: PointerEvent) => boolean>
  /** lets the page UI (Back button) drive the camera */
  apiRef: MutableRefObject<WorldApi>
  /** called once the models have loaded (or failed to), so the loading screen can leave */
  onReady: () => void
}

export default function World({ rootRef, interactiveRef, ignoreRef, apiRef, onReady }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Stage>(0)
  const [screenEl] = useState(() => {
    const d = document.createElement('div')
    d.className = 'screen-el'
    return d
  })
  const [mountDesktop, setMountDesktop] = useState(false)
  // the one "i" point on screen: which thing, whether it's a revisit, and whether it's fading out
  const [tip, setTip] = useState<{ id: string; again: boolean; n: number; leaving?: boolean } | null>(null)
  const openRef = useRef<string | null>(null)
  const showCardRef = useRef<(id: string | null) => void>(() => {})
  const markerRef = useRef<HTMLDivElement>(null)
  const [request, setRequest] = useState<OpenRequest | null>(null)
  const sitDownRef = useRef<() => void>(() => {})
  const holdCardRef = useRef<(hold: boolean) => void>(() => {})

  useEffect(() => {
    const mount = mountRef.current!
    const root = rootRef.current

    // ---- renderers: DOM (CSS3D) underneath, WebGL on top with a transparent screen hole ----
    const css = new CSS3DRenderer()
    css.domElement.className = 'world-css'
    mount.appendChild(css.domElement)

    const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.05
    gl.domElement.className = 'world-gl'
    mount.appendChild(gl.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 400)

    const resize = () => {
      const w = mount.clientWidth
      const h = mount.clientHeight
      gl.setSize(w, h)
      css.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    window.addEventListener('resize', resize)

    // ---- lights: cool moon, dim sky fill, a warm glow by the desk ----
    const moon = new THREE.DirectionalLight(0x9db4ff, 2.1)
    moon.position.set(-8, 12, 9)
    scene.add(moon)
    scene.add(new THREE.HemisphereLight(0x7080c8, 0x2a1f46, 1.1))
    const warm = new THREE.PointLight(0xffb056, 1.6, 3.2, 2)
    const glow = new THREE.PointLight(0x86aaff, 0.5, 2, 2)
    scene.add(warm, glow)

    // ---- the floating group: island + desk + computer + trees ----
    const floater = new THREE.Group()
    scene.add(floater)

    // ---- fireflies: soft glowing dots drifting and blinking over the grass ----
    const FIREFLIES = 18
    const ffHome = new Float32Array(FIREFLIES * 3)
    const ffPhase = new Float32Array(FIREFLIES)
    for (let i = 0; i < FIREFLIES; i++) {
      let x = 0
      let z = 0
      do {
        const a = Math.random() * Math.PI * 2
        const r = Math.sqrt(Math.random()) * 5.2
        x = Math.cos(a) * r
        z = Math.sin(a) * r * 0.8
      } while (Math.hypot(x, z + 0.5) < 1.3) // keep clear of the desk
      ffHome.set([x, 0.25 + Math.random() * 1.3, z], i * 3)
      ffPhase[i] = Math.random()
    }
    const ffGeo = new THREE.BufferGeometry()
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffHome, 3))
    ffGeo.setAttribute('aPhase', new THREE.BufferAttribute(ffPhase, 1))
    const ffMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 1000 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        uniform float uScale;
        varying float vA;
        void main() {
          float ph = aPhase * 6.2831;
          vec3 p = position;
          p.x += sin(uTime * 0.35 + ph) * 0.45 + sin(uTime * 0.9 + ph * 3.0) * 0.08;
          p.y += sin(uTime * 0.5 + ph * 2.0) * 0.18;
          p.z += cos(uTime * 0.3 + ph * 1.7) * 0.45;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float b = 0.5 + 0.5 * sin(uTime * (0.7 + aPhase * 0.8) + ph * 5.0);
          vA = 0.18 + 0.82 * b * b;
          gl_PointSize = clamp(0.13 * uScale / -mv.z, 4.0, 30.0);
        }`,
      fragmentShader: `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          float core = smoothstep(0.16, 0.0, d);
          gl_FragColor = vec4(mix(vec3(1.0, 0.85, 0.42), vec3(1.0, 1.0, 0.85), core), (a * a + core * 0.5) * vA);
        }`,
    })
    const fireflies = new THREE.Points(ffGeo, ffMat)
    fireflies.frustumCulled = false
    floater.add(fireflies)
    const bufSize = new THREE.Vector2()
    const debris: THREE.Object3D[] = []
    const pickable: THREE.Object3D[] = []
    let deskObj: THREE.Object3D | null = null
    let screenAnchor: THREE.Object3D | null = null
    let loadedAt = -1
    const clock = new THREE.Clock()

    // ---- DOM desktop living on the screen ----
    const cssScene = new THREE.Scene()
    const css3d = new CSS3DObject(screenEl)
    css3d.scale.setScalar(SCREEN_W / DESK_PX)

    type Glow = { m: THREE.MeshStandardMaterial; color: THREE.Color; intensity: number }
    // Clickable desk items: every mesh of an item shares one id and gets its own
    // material copies, so highlighting one item never lights up another.
    const lampGlass: Glow[] = [] // the lamp is a switch, so its glass is dimmed by hand, not by hover
    let lampOn = true
    let lampLevel = 1
    const itemMeshes = new Map<string, THREE.Mesh[]>()
    const itemGlow = new Map<string, Glow[]>()
    const tag = (root3d: THREE.Object3D, part: Part, skip?: THREE.Object3D, file?: string) =>
      root3d.traverse((o) => {
        if (o.type === 'Mesh' && o !== skip) {
          const mesh = o as THREE.Mesh
          mesh.userData.part = part
          pickable.push(mesh)
          // multi-material meshes arrive as a named group holding unnamed meshes, so
          // match on the whole chain of names from the mesh up to the model root
          const names: string[] = []
          for (let n: THREE.Object3D | null = mesh; n; n = n === root3d ? null : n.parent) names.push(n.name)
          const id = file ? itemIdFor(file, names) : null
          if (!id) return
          mesh.userData.item = id
          const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => m.clone())
          mesh.material = Array.isArray(mesh.material) ? mats : mats[0]
          register(id)
          if (!itemMeshes.has(id)) itemMeshes.set(id, [])
          itemMeshes.get(id)!.push(mesh)
          if (!itemGlow.has(id)) itemGlow.set(id, [])
          for (const m of mats) {
            const sm = m as THREE.MeshStandardMaterial
            if (!sm.emissive) continue
            if (id === 'lantern') {
              if (names.includes('lantern_glass')) lampGlass.push({ m: sm, color: sm.color.clone(), intensity: sm.emissiveIntensity })
            } else {
              itemGlow.get(id)!.push({ m: sm, color: sm.emissive.clone(), intensity: sm.emissiveIntensity })
            }
          }
        }
      })

    let hoveredItem: string | null = null
    const lit = new Set<string>()
    const applyGlow = () => {
      const want = new Set([hoveredItem].filter((v): v is string => !!v))
      for (const id of [...lit]) {
        if (want.has(id)) continue
        itemGlow.get(id)?.forEach((g) => {
          g.m.emissive.copy(g.color)
          g.m.emissiveIntensity = g.intensity
        })
        lit.delete(id)
      }
      for (const id of want) {
        if (lit.has(id)) continue
        itemGlow.get(id)?.forEach((g) => {
          g.m.emissive.set(0xffc27a)
          g.m.emissiveIntensity = 0.22
        })
        lit.add(id)
      }
    }

    // the "i" point and its card: they appear on a click and tidy themselves away
    let tipTimer = 0
    let tipCount = 0
    const hideCard = () => {
      window.clearTimeout(tipTimer)
      if (openRef.current) sfx.iclose()
      openRef.current = null
      setTip((t) => t && { ...t, leaving: true })
      tipTimer = window.setTimeout(() => setTip(null), 1050) // after the 1s fade-out
    }
    const showCard = (id: string | null, again = false) => {
      if (!id) return hideCard()
      window.clearTimeout(tipTimer)
      openRef.current = id
      setTip({ id, again, n: ++tipCount })
      if (again) sfx.ipoint() // a first find already chimes from markFound
      const words = DESK_ITEMS[id]?.body ?? PLACEHOLDER
      const stay = DESK_ITEMS[id]?.goto ? 12000 : Math.min(12000, 4000 + words.length * 45)
      tipTimer = window.setTimeout(hideCard, stay)
    }
    // the card waits while the pointer is on it
    holdCardRef.current = (hold) => {
      if (!openRef.current) return
      window.clearTimeout(tipTimer)
      if (!hold) tipTimer = window.setTimeout(hideCard, 4000)
    }
    showCardRef.current = showCard

    // ---- the birdie: flicks up off the desk, tumbles, lands and settles back where it started ----
    let birdie: THREE.Object3D | null = null
    const birdieHome = new THREE.Vector3()
    const birdieHomeQ = new THREE.Quaternion()
    const birdieMid = new THREE.Vector3(0.009, 0.03, 0) // its middle, so it spins about itself
    const birdieQ = new THREE.Quaternion()
    const birdieSpin = new THREE.Euler(0, 0, 0, 'YXZ')
    const birdieOff = new THREE.Vector3()
    const BIRDIE_FLIGHT = 1.7
    const BIRDIE_HOP = 0.3
    let birdieT = -1
    let birdieLanded = false
    const flickBirdie = () => {
      if (!birdie || birdieT >= 0) return
      birdieT = 0
      birdieLanded = false
      sfx.flick()
    }
    const tickBirdie = (dt: number) => {
      if (!birdie || birdieT < 0) return
      birdieT += dt
      let lift = 0
      let yaw = 0
      let tumble = 0
      if (birdieT < BIRDIE_FLIGHT) {
        const u = birdieT / BIRDIE_FLIGHT
        lift = 4 * 0.5 * u * (1 - u)
        yaw = Math.PI * 4 * (1 - (1 - u) * (1 - u)) // ends exactly two full turns, slowing as it lands
        tumble = Math.sin(u * Math.PI) * 1.1
      } else {
        if (!birdieLanded) {
          birdieLanded = true
          sfx.tap()
        }
        const v = (birdieT - BIRDIE_FLIGHT) / BIRDIE_HOP
        lift = v < 1 ? 0.035 * Math.sin(v * Math.PI) : 0
        if (v >= 1) birdieT = -1
      }
      birdieSpin.set(tumble, yaw, 0)
      birdieQ.setFromEuler(birdieSpin)
      const q = birdieT < 0 ? birdieHomeQ : birdieQ.premultiply(birdieHomeQ)
      birdie.quaternion.copy(q)
      // keep the birdie's middle fixed while it turns
      birdieOff.copy(birdieMid).applyQuaternion(birdieHomeQ).sub(birdieMid.clone().applyQuaternion(q))
      birdie.position.copy(birdieHome).add(birdieOff)
      birdie.position.y += lift
    }

    // ---- the bonsai: a watering can, three waterings of growth, then pink blossoms ----
    let bonsai: THREE.Object3D | null = null
    const bonsaiParts: THREE.Object3D[] = []
    const BONSAI_PIVOT_Y = 0.045
    let bonsaiS = 1
    let bonsaiTarget = 1
    let waterLevel = 0
    let waterT = -1
    let waterSounds = 0 // 1 = grow chime played, 2 = bloom played
    let bloomT = -1
    let bloomed = false
    const flowers: { g: THREE.Group; base: number }[] = []
    const can = new THREE.Group()
    can.visible = false
    const canTip = new THREE.Vector3(-0.098, 0.049, 0)
    const drops: { m: THREE.Mesh; vy: number; vx: number }[] = []
    let dropCarry = 0
    const waterBonsai = () => {
      if (!bonsai || waterT >= 0) return
      waterT = 0
      waterSounds = 0
      sfx.water()
    }
    const setupBonsai = (root: THREE.Object3D) => {
      bonsai = root
      register('bloom')
      for (const name of ['trunk', 'canopy']) {
        const o = root.getObjectByName(name)
        if (o) bonsaiParts.push(o)
      }
      // watering can (low-poly, teal)
      const tealMat = new THREE.MeshStandardMaterial({ color: 0x5fb3c4, roughness: 0.55, metalness: 0.25, emissive: 0x16424d, emissiveIntensity: 0.3 })
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 14), tealMat)
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.09, 8), tealMat)
      spout.position.set(-0.06, 0.025, 0)
      spout.rotation.z = 1.0
      const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.012, 10), tealMat)
      rose.position.copy(canTip).add(new THREE.Vector3(-0.004, 0.003, 0))
      rose.rotation.z = 1.0
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14, Math.PI), tealMat)
      handle.position.set(0.045, 0, 0)
      handle.rotation.z = -Math.PI / 2
      can.add(body, spout, rose, handle)
      root.add(can)
      // droplets
      const dropGeo = new THREE.SphereGeometry(0.006, 6, 5)
      const dropMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.9 })
      for (let i = 0; i < 40; i++) {
        const m = new THREE.Mesh(dropGeo, dropMat)
        m.scale.set(0.9, 1.5, 0.9)
        m.visible = false
        root.add(m)
        drops.push({ m, vy: 0, vx: 0 })
      }
      // blossoms: a scatter of little pink flowers on the leaves, hidden until it blooms
      const canopy = root.getObjectByName('canopy')
      if (!canopy) return
      const cands: { p: THREE.Vector3; n: THREE.Vector3 }[] = []
      canopy.traverse((o) => {
        if (o.type !== 'Mesh') return
        o.updateMatrix()
        const geo = (o as THREE.Mesh).geometry
        const pos = geo.attributes.position
        const nor = geo.attributes.normal
        for (let i = 0; i < pos.count; i++) {
          const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrix)
          const n = new THREE.Vector3().fromBufferAttribute(nor, i).transformDirection(o.matrix)
          if (p.y > 0.16 && n.y > -0.1) cands.push({ p, n })
        }
      })
      let seed = 7
      const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
      const chosen: { p: THREE.Vector3; n: THREE.Vector3 }[] = []
      for (let tries = 0; tries < 800 && chosen.length < 30 && cands.length; tries++) {
        const c = cands[Math.floor(rnd() * cands.length)]
        if (chosen.every((o) => o.p.distanceTo(c.p) > 0.034)) chosen.push(c)
      }
      const petalGeo = new THREE.SphereGeometry(0.011, 8, 6)
      const centreGeo = new THREE.SphereGeometry(0.006, 8, 6)
      const petalMat = new THREE.MeshStandardMaterial({ color: 0xff9fc4, emissive: 0xff4f94, emissiveIntensity: 0.4, roughness: 0.6 })
      const centreMat = new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffc233, emissiveIntensity: 0.6 })
      const up = new THREE.Vector3(0, 1, 0)
      for (const c of chosen) {
        const g = new THREE.Group()
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2
          const petal = new THREE.Mesh(petalGeo, petalMat)
          petal.position.set(Math.cos(a) * 0.011, 0, Math.sin(a) * 0.011)
          petal.scale.set(1, 0.45, 1)
          g.add(petal)
        }
        const centre = new THREE.Mesh(centreGeo, centreMat)
        centre.position.y = 0.004
        g.add(centre)
        g.position.copy(c.p).addScaledVector(c.n, 0.006)
        g.quaternion.setFromUnitVectors(up, c.n)
        g.rotateY(rnd() * 6.28)
        g.scale.setScalar(0)
        g.visible = false
        canopy.add(g)
        flowers.push({ g, base: 0.85 + rnd() * 0.5 })
      }
    }
    const tipWorld = new THREE.Vector3()
    const tickBonsai = (dt: number) => {
      if (!bonsai) return
      if (waterT >= 0) {
        waterT += dt
        const w = waterT
        const appear = clamp01(w / 0.5)
        const vis = appear * (1 - clamp01((w - 2.0) / 0.5))
        can.visible = vis > 0.001
        can.scale.setScalar(0.6 + 0.4 * vis)
        can.position.set(0.17, 0.4 + (1 - appear) * 0.1, 0)
        can.rotation.z = 0.55 * clamp01((w - 0.3) / 0.4) * (1 - clamp01((w - 1.9) / 0.4))
        if (w > 0.7 && w < 1.8) {
          dropCarry += dt * 38
          while (dropCarry >= 1) {
            dropCarry -= 1
            const d = drops.find((x) => !x.m.visible)
            if (!d) break
            can.updateWorldMatrix(true, false)
            tipWorld.copy(canTip)
            can.localToWorld(tipWorld)
            bonsai.worldToLocal(tipWorld)
            d.m.position.copy(tipWorld)
            d.m.position.x += (Math.random() - 0.5) * 0.012
            d.m.position.z += (Math.random() - 0.5) * 0.02
            d.vy = -0.08
            d.vx = -0.05 - Math.random() * 0.05
            d.m.visible = true
          }
        }
        if (w > 1.1 && bonsaiTarget < 1 + 0.12 * waterLevel) bonsaiTarget = 1 + 0.12 * waterLevel
        if (w > 1.4 && waterSounds < 1) {
          waterSounds = 1
          sfx.grow()
        }
        if (w > 1.9 && waterSounds < 2 && waterLevel >= 3 && !bloomed) {
          waterSounds = 2
          bloomed = true
          bloomT = 0
          sfx.bloom()
          if (markFound('bloom')) showCard('bloom')
          flowers.forEach((f) => f.g.traverse((o) => {
            if (o.type === 'Mesh') {
              o.userData.part = 'desk'
              o.userData.item = 'bonsai'
              pickable.push(o)
            }
          }))
        }
        if (w > 2.5) {
          waterT = -1
          can.visible = false
        }
      }
      for (const d of drops) {
        if (!d.m.visible) continue
        d.vy -= 1.4 * dt
        d.m.position.y += d.vy * dt
        d.m.position.x += d.vx * dt
        if (d.m.position.y < 0.2) d.m.visible = false
      }
      if (waterLevel === 0 && bonsaiS === 1) return
      bonsaiS += (bonsaiTarget - bonsaiS) * (1 - Math.exp(-dt * 3.2))
      if (Math.abs(bonsaiTarget - bonsaiS) < 0.0004) bonsaiS = bonsaiTarget
      for (const o of bonsaiParts) {
        o.scale.setScalar(bonsaiS)
        o.position.set(0, BONSAI_PIVOT_Y * (1 - bonsaiS), 0)
      }
      if (bloomT >= 0) {
        bloomT += dt
        flowers.forEach((f, i) => {
          const u = clamp01((bloomT - i * 0.07) / 0.55)
          f.g.visible = u > 0
          f.g.scale.setScalar(Math.max(0, easeOutBack(u)) * f.base)
        })
        if (bloomT > 6) bloomT = -1
      }
    }

    const loader = new GLTFLoader()
    let disposed = false
    let lampAnchor: THREE.Object3D | null = null
    // Everything that sits on the desk: [model file, desk anchor name, optional]
    const PROPS: [string, string, boolean][] = [
      ['lantern', 'anchor_lantern', false],
      ['bonsai', 'anchor_bonsai', false],
      ['desk_notes', 'anchor_notes', false],
      ['birdie', 'anchor_birdie', false],
      ['mug', 'anchor_mug', false],
      ['ascent', 'anchor_ascent', false],
      ['sticky', 'anchor_sticky', false],
      ['mouse', 'anchor_mouse', false],
      // contains personal photos; the site works without it (it is not published by default)
      ['photos', 'anchor_photos', true],
    ]
    Promise.all([
      loader.loadAsync('/models/island.glb'),
      loader.loadAsync('/models/desk.glb'),
      loader.loadAsync('/models/computer.glb'),
      loader.loadAsync('/models/tree_pine.glb'),
      Promise.all(
        PROPS.map(([file, , optional]) =>
          loader.loadAsync(`/models/${file}.glb`).catch((err) => {
            if (optional) return null
            throw err
          }),
        ),
      ),
    ]).then(([island, desk, computer, pine, props]) => {
      if (disposed) return
      const deskAt = island.scene.getObjectByName('anchor_desk')!.position.clone()
      const computerAt = desk.scene.getObjectByName('anchor_computer')!.position.clone()
      pine.scene.position.copy(island.scene.getObjectByName('anchor_tree_a')!.position)
      props.forEach((gltf, i) => {
        if (!gltf) return
        const at = desk.scene.getObjectByName(PROPS[i][1])!.position
        gltf.scene.position.copy(deskAt).add(at)
        floater.add(gltf.scene)
        tag(gltf.scene, 'desk', undefined, PROPS[i][0])
        if (PROPS[i][0] === 'birdie') {
          birdie = gltf.scene
          birdieHome.copy(birdie.position)
          birdieHomeQ.copy(birdie.quaternion)
        }
        if (PROPS[i][0] === 'bonsai') setupBonsai(gltf.scene)
        if (PROPS[i][0] === 'lantern') lampAnchor = gltf.scene.getObjectByName('lantern_light_anchor')!
      })

      island.scene.traverse((o) => {
        if (o.name.startsWith('floating_rock')) debris.push(o)
      })
      desk.scene.position.copy(deskAt)
      computer.scene.position.copy(deskAt).add(computerAt)

      // Punch a transparent hole where the screen is so the live desktop shows through.
      const screenMesh = computer.scene.getObjectByName('screen') as THREE.Mesh
      screenMesh.material = new THREE.MeshBasicMaterial({
        color: 0x000000,
        opacity: 0,
        transparent: true,
        blending: THREE.NoBlending,
      })

      floater.add(island.scene, desk.scene, computer.scene, pine.scene)
      deskObj = desk.scene
      screenAnchor = computer.scene.getObjectByName('anchor_screen_center')!
      tag(island.scene, 'island')
      tag(pine.scene, 'island')
      tag(desk.scene, 'desk')
      tag(computer.scene, 'computer', screenMesh)
      loadedAt = clock.elapsedTime
      cssScene.add(css3d)
      onReady()
    }).catch((err) => {
      console.error('Could not load the island', err)
      onReady()
    })

    // ---- picking: which model is under the pointer? ----
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const pickHit = (x: number, y: number) => {
      if (!pickable.length) return null
      const r = gl.domElement.getBoundingClientRect()
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      return ray.intersectObjects(pickable, false)[0] ?? null
    }
    const pick = (x: number, y: number): Part | null => {
      const hit = pickHit(x, y)
      return hit ? (hit.object.userData.part as Part) : null
    }
    const pickItem = (x: number, y: number): string | null => {
      if (stageRef.current !== 1 || !settled()) return null
      return (pickHit(x, y)?.object.userData.item as string | undefined) ?? null
    }

    // ---- stage control ----
    let cur = 0 // continuous camera position along the stages, 0..2
    const settled = () => Math.abs(stageRef.current - cur) < 0.1
    const landed = () => stageRef.current === 2 && cur > 1.985
    const setStage = (s: number) => {
      const next = Math.max(0, Math.min(2, s)) as Stage
      if (next === stageRef.current) return
      unlock()
      sfx.whoosh(next > stageRef.current)
      setStageAudio(next)
      stageRef.current = next
      hoveredItem = null
      if (openRef.current) showCard(null)
      root?.setAttribute('data-stage', String(next))
    }
    const forward = () => setStage(stageRef.current + 1)
    const back = () => setStage(stageRef.current - 1)
    apiRef.current = { back, forward }
    sitDownRef.current = () => setStage(2)
    root?.setAttribute('data-stage', '0')

    // Which model click moves us forward from each stage.
    const advancesFrom = (part: Part | null) => {
      const st = stageRef.current
      if (st === 0) return part !== null
      if (st === 1) return part === 'computer'
      return false
    }

    // ---- input ----
    let wheelAcc = 0
    const onWheel = (e: WheelEvent) => {
      if (stageRef.current === 2) return // scrolling belongs to the desktop windows
      if (!settled()) {
        wheelAcc = 0
        return
      }
      wheelAcc += e.deltaY
      if (Math.abs(wheelAcc) > 40) {
        wheelAcc > 0 ? forward() : back()
        wheelAcc = 0
      }
    }
    const onDown = (e: PointerEvent) => {
      if (stageRef.current === 2 || (e.target as HTMLElement).closest('a, button, .i-card')) return
      if (!settled()) return
      const item = pickItem(e.clientX, e.clientY)
      if (openRef.current && !item) showCard(null)
      if (item) {
        const first = markFound(item)
        showCard(item, !first)
        if (item === 'lantern') {
          lampOn = !lampOn
          sfx.lamp(lampOn)
        } else if (item === 'birdie') flickBirdie()
        else if (item === 'bonsai') {
          if (waterT < 0 && waterLevel < 3) waterLevel++
          waterBonsai()
        }
        return
      }
      if (advancesFrom(pick(e.clientX, e.clientY))) forward()
    }
    const onMove = (e: PointerEvent) => {
      if (stageRef.current === 2) return
      const item = pickItem(e.clientX, e.clientY)
      if (item !== hoveredItem) {
        hoveredItem = item
        if (item) sfx.hover()
        applyGlow()
      }
      mount.style.cursor = item || (settled() && advancesFrom(pick(e.clientX, e.clientY))) ? 'pointer' : ''
    }
    const onKey = (e: KeyboardEvent) => {
      if (openRef.current && (e.key === 'Escape' || e.key === 'Backspace')) {
        showCard(null) // close the card first, then step back on the next press
      } else if (e.key === 'Escape' || e.key === 'Backspace') {
        if (stageRef.current > 0 && (e.key === 'Escape' || document.activeElement === document.body)) back()
      } else if (
        (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') &&
        document.activeElement === document.body &&
        stageRef.current < 2
      ) {
        e.preventDefault()
        forward()
      } else if (e.key === 'ArrowUp' && stageRef.current > 0 && stageRef.current < 2) {
        back()
      }
    }
    let touchY = 0
    const onTouchStart = (e: TouchEvent) => (touchY = e.touches[0].clientY)
    const onTouchEnd = (e: TouchEvent) => {
      if (stageRef.current === 2 || !settled()) return
      const dy = touchY - e.changedTouches[0].clientY
      if (dy > 60) forward()
      else if (dy < -60) back()
    }
    ignoreRef.current = (e) => stageRef.current === 0 && pick(e.clientX, e.clientY) !== null
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })

    // ---- frame loop ----
    const poses = [newPose(), newPose(), newPose()]
    const tmp = new THREE.Vector3()
    const screenWorldPos = new THREE.Vector3()
    const screenQuat = new THREE.Quaternion()
    const screenNormal = new THREE.Vector3()
    const tgt = new THREE.Vector3()
    const box = new THREE.Box3()
    const dir = new THREE.Vector3()
    let raf = 0
    let desktopMounted = false
    let wasFlying = false
    let wasLanded = false

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05)
      const t = clock.elapsedTime

      const want = (stageRef.current - cur) * (1 - Math.exp(-dt * SMOOTHING))
      cur += Math.max(-MAX_SPEED * dt, Math.min(MAX_SPEED * dt, want))
      if (Math.abs(stageRef.current - cur) < 0.0006) cur = stageRef.current

      // gentle float that settles as we get close, plus a soft intro scale
      const calm = Math.pow(Math.max(0, 1 - cur), 2)
      const intro = loadedAt < 0 ? 0 : 1 - Math.pow(1 - clamp01((t - loadedAt) / 1.6), 3)
      floater.scale.setScalar(0.85 + 0.15 * intro)
      floater.position.y = Math.sin(t * 0.6) * 0.18 * calm
      floater.rotation.y = Math.sin(t * 0.17) * 0.07 * calm
      debris.forEach((d, i) => {
        d.rotation.y += dt * 0.12 * (i % 2 ? 1 : -1)
        d.rotation.x += dt * 0.05
        d.position.y = Math.sin(t * 0.45 + i * 1.7) * 0.22 // each rock bobs on its own beat
      })
      gl.getDrawingBufferSize(bufSize)
      ffMat.uniforms.uTime.value = t
      ffMat.uniforms.uScale.value = bufSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)))
      floater.updateMatrixWorld(true)

      if (screenAnchor && deskObj) {
        screenAnchor.getWorldPosition(screenWorldPos)
        screenAnchor.getWorldQuaternion(screenQuat)
        screenNormal.set(0, 0, 1).applyQuaternion(screenQuat)

        const halfTan = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
        const fitWidth = (width: number) => width / (2 * halfTan * camera.aspect)

        // stage 0: the whole island, tiny, in the void
        poses[0].target.copy(ISLAND_LOCAL).applyMatrix4(floater.matrixWorld)
        poses[0].dist = SKY_DIST
        poses[0].dir.copy(SKY_DIR)
        // stage 1: the desk
        deskObj.getWorldPosition(tmp)
        poses[1].target.copy(tmp).add(DESK_FOCUS_OFFSET)
        poses[1].dist = Math.max(2.4, fitWidth(DESK_WIDTH))
        poses[1].dir.copy(DESK_DIR)
        // stage 2: flush in front of the screen, whole 4:3 screen visible
        poses[2].target.copy(screenWorldPos)
        poses[2].dist = Math.max(
          (SCREEN_H * FIT_MARGIN) / 2 / halfTan,
          (SCREEN_W * FIT_MARGIN) / 2 / (halfTan * camera.aspect),
        )
        poses[2].dir.copy(screenNormal)

        const i = Math.min(1, Math.floor(cur))
        const e = easeInOut(cur - i)
        const a = poses[i]
        const b = poses[i + 1]
        tgt.lerpVectors(a.target, b.target, e)
        dir.lerpVectors(a.dir, b.dir, e).normalize()
        const dist = Math.exp(THREE.MathUtils.lerp(Math.log(a.dist), Math.log(b.dist), e))
        camera.position.copy(tgt).addScaledVector(dir, dist)
        camera.lookAt(tgt)

        css3d.position.copy(screenWorldPos)
        css3d.quaternion.copy(screenQuat)
        // the warm light lives inside the lamp shade
        lampLevel += ((lampOn ? 1 : 0) - lampLevel) * (1 - Math.exp(-dt * 9))
        if (Math.abs(lampLevel - (lampOn ? 1 : 0)) < 0.002) lampLevel = lampOn ? 1 : 0
        warm.intensity = 1.6 * lampLevel * (1 + 0.035 * Math.sin(t * 7.3) + 0.025 * Math.sin(t * 13.1 + 1.3))
        for (const g of lampGlass) {
          g.m.emissiveIntensity = g.intensity * lampLevel
          g.m.color.copy(g.color).multiplyScalar(0.3 + 0.7 * lampLevel)
        }
        if (lampAnchor) lampAnchor.getWorldPosition(warm.position)
        else warm.position.copy(screenWorldPos).add(tmp.set(-0.45, 0.35, 0.3))
        glow.position.copy(screenWorldPos).addScaledVector(screenNormal, 0.25)
      }

      // the "i" point rides above its object (the birdie takes it along for the flight)
      const marker = markerRef.current
      const shown = marker?.dataset.id
      const meshes = shown ? itemMeshes.get(shown === 'bloom' ? 'bonsai' : shown) : undefined
      if (marker && meshes?.length && stageRef.current === 1) {
        box.makeEmpty()
        meshes.forEach((m) => box.expandByObject(m))
        const top = tmp.set((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(camera)
        const px = (top.x * 0.5 + 0.5) * mount.clientWidth
        const py = (-top.y * 0.5 + 0.5) * mount.clientHeight - 58
        marker.style.transform = `translate(${px}px, ${Math.max(70, py)}px)`
        marker.style.visibility = 'visible'
      } else if (marker) marker.style.visibility = 'hidden'

      tickBirdie(dt)
      tickBonsai(dt)

      // Boot the desktop once we reach the desk, so the screen is alive when you look at it.
      if (!desktopMounted && cur > 0.9) {
        desktopMounted = true
        setMountDesktop(true)
      }

      const isLanded = landed()
      const isFlying = cur > 0.1
      interactiveRef.current = !isFlying
      if (isLanded !== wasLanded) {
        wasLanded = isLanded
        css.domElement.style.pointerEvents = isLanded ? 'auto' : 'none'
        screenEl.style.pointerEvents = isLanded ? 'auto' : 'none'
        mount.style.cursor = ''
        root?.toggleAttribute('data-landed', isLanded)
      }
      if (isFlying !== wasFlying) {
        wasFlying = isFlying
        root?.toggleAttribute('data-flying', isFlying)
      }
      root?.style.setProperty('--fly', clamp01(cur).toFixed(4))

      gl.render(scene, camera)
      css.render(cssScene, camera)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      disposed = true
      window.clearTimeout(tipTimer)
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      ffGeo.dispose()
      ffMat.dispose()
      gl.dispose()
      mount.removeChild(gl.domElement)
      mount.removeChild(css.domElement)
    }
  }, [rootRef, interactiveRef, ignoreRef, apiRef, onReady])

  return (
    <>
      <div ref={mountRef} className="world">
        {tip && DESK_ITEMS[tip.id] && (
          <>
            <div className="i-point" ref={markerRef} data-id={tip.id} key={`p${tip.n}`} aria-hidden="true">
              <div className="i-point-pop" data-leaving={tip.leaving || undefined}>
                <span className="i-bubble" />
                <span className="i-bubble two" />
                <span className="i-bubble three" />
                <InfoBadge check={tip.again} />
              </div>
            </div>
            <div
              className="i-card"
              key={`c${tip.n}`}
              data-leaving={tip.leaving || undefined}
              role="status"
              onClick={() => showCardRef.current(null)}
              onPointerEnter={() => holdCardRef.current(true)}
              onPointerLeave={() => holdCardRef.current(false)}
            >
              <div className="i-card-head">
                <InfoBadge />
                <h3>{DESK_ITEMS[tip.id].title}</h3>
              </div>
              <div className="i-card-body">
                <p>{DESK_ITEMS[tip.id].body ?? PLACEHOLDER}</p>
                {DESK_ITEMS[tip.id].goto && (
                  <button
                    className="i-card-goto"
                    onClick={(e) => {
                      e.stopPropagation()
                      const { app, entry } = DESK_ITEMS[tip.id].goto!
                      setRequest((r) => ({ app, entry, n: (r?.n ?? 0) + 1 }))
                      sitDownRef.current()
                    }}
                  >
                    {DESK_ITEMS[tip.id].goto!.label} →
                  </button>
                )}
                {DESK_ITEMS[tip.id].link && (
                  <a href={DESK_ITEMS[tip.id].link!.href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                    {DESK_ITEMS[tip.id].link!.label}
                  </a>
                )}
              </div>
            </div>
          </>
        )}
      </div>
      {mountDesktop &&
        createPortal(
          // Shut Down steps back one level (to the desk) instead of all the way out.
          <Desktop embedded request={request} onExit={() => apiRef.current.back()} />,
          screenEl,
        )}
    </>
  )
}
