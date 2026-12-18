import { useEffect, useRef, useState } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import Desktop from '../desktop/Desktop'
import { DESK_ITEMS, itemIdFor } from './deskItems'
import { setStageAudio, sfx, unlock } from '../audio'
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
  const [cardId, setCardId] = useState<string | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const closeCardRef = useRef<() => void>(() => {})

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
          if (!itemMeshes.has(id)) itemMeshes.set(id, [])
          if (!itemGlow.has(id)) itemGlow.set(id, [])
          itemMeshes.get(id)!.push(mesh)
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
    let selectedItem: string | null = null
    const lit = new Set<string>()
    const applyGlow = () => {
      const want = new Set([hoveredItem, selectedItem].filter((v): v is string => !!v))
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
    const selectItem = (id: string | null) => {
      if (id) sfx.select()
      else if (selectedItem) sfx.deselect()
      selectedItem = id
      setCardId(id)
      applyGlow()
    }
    closeCardRef.current = () => selectItem(null)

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
      selectItem(null)
      root?.setAttribute('data-stage', String(next))
    }
    const forward = () => setStage(stageRef.current + 1)
    const back = () => setStage(stageRef.current - 1)
    apiRef.current = { back, forward }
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
      if (stageRef.current === 2 || (e.target as HTMLElement).closest('a, button, .desk-card')) return
      if (!settled()) return
      const item = pickItem(e.clientX, e.clientY)
      if (item === 'lantern') {
        if (selectedItem) selectItem(null)
        lampOn = !lampOn
        sfx.lamp(lampOn)
        return
      }
      if (item) {
        selectItem(item === selectedItem ? null : item)
        return
      }
      if (selectedItem) selectItem(null)
      if (advancesFrom(pick(e.clientX, e.clientY))) forward()
    }
    const onMove = (e: PointerEvent) => {
      if (stageRef.current === 2) return
      if ((e.target as HTMLElement).closest('.desk-card')) {
        mount.style.cursor = ''
        return
      }
      const item = pickItem(e.clientX, e.clientY)
      if (item !== hoveredItem) {
        hoveredItem = item
        if (item) sfx.hover()
        applyGlow()
      }
      mount.style.cursor = item || (settled() && advancesFrom(pick(e.clientX, e.clientY))) ? 'pointer' : ''
    }
    const onKey = (e: KeyboardEvent) => {
      if (selectedItem && (e.key === 'Escape' || e.key === 'Backspace')) {
        selectItem(null) // close the card first, then step back on the next press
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

      // keep the caption card pinned above (or below) the selected item
      const card = cardRef.current
      if (card && selectedItem) {
        const meshes = itemMeshes.get(selectedItem)
        if (meshes?.length) {
          box.makeEmpty()
          meshes.forEach((m) => box.expandByObject(m))
          const w = mount.clientWidth
          const h = mount.clientHeight
          // the firefly hovers just above the object (or just below it if there is no room above)
          const top = tmp.set((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(camera)
          const bot = tgt.set((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2).project(camera)
          const px = (top.x * 0.5 + 0.5) * w
          const topY = (-top.y * 0.5 + 0.5) * h
          const botY = (-bot.y * 0.5 + 0.5) * h
          const cw = card.offsetWidth
          const ch = card.offsetHeight
          card.style.left = `${Math.min(w - cw - 8, Math.max(8, px - cw / 2))}px`
          card.style.top = `${topY - ch - 2 > 56 ? topY - ch - 2 : Math.min(h - ch - 8, botY + 6)}px`
          card.style.opacity = '1'
        }
      }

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
        {cardId && DESK_ITEMS[cardId] && (
          <div
            className="desk-card"
            ref={cardRef}
            key={cardId}
            role="button"
            tabIndex={0}
            aria-label={`${DESK_ITEMS[cardId].title} (click to close)`}
            onClick={() => closeCardRef.current()}
          >
            <svg className="desk-firefly" viewBox="0 0 80 72" aria-hidden="true">
              <defs>
                <radialGradient id="ff-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0" stopColor="#fff6b0" stopOpacity="0.95" />
                  <stop offset="0.35" stopColor="#ffd45a" stopOpacity="0.5" />
                  <stop offset="1" stopColor="#ffb02e" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle className="ff-halo" cx="40" cy="46" r="30" fill="url(#ff-glow)" />
              <g className="ff-wings">
                <ellipse className="ff-wing l" cx="29" cy="25" rx="5.5" ry="13" transform="rotate(-24 29 25)" />
                <ellipse className="ff-wing r" cx="51" cy="25" rx="5.5" ry="13" transform="rotate(24 51 25)" />
              </g>
              <path d="M37 17 Q33 8 29 6 M43 17 Q47 8 51 6" stroke="#2a2418" strokeWidth="1" fill="none" strokeLinecap="round" />
              <ellipse cx="40" cy="20" rx="4.2" ry="3.8" fill="#2a2418" />
              <ellipse cx="40" cy="30" rx="6" ry="8" fill="#3a3122" />
              <ellipse cx="40" cy="47" rx="7.5" ry="12" fill="#ffe27a" />
              <ellipse cx="40" cy="49" rx="4.4" ry="7.5" fill="#fffbe0" />
            </svg>
            <div className="desk-firefly-text">
              {DESK_ITEMS[cardId].kicker && <div className="desk-card-kicker">{DESK_ITEMS[cardId].kicker}</div>}
              <h3>{DESK_ITEMS[cardId].title}</h3>
              {DESK_ITEMS[cardId].body && <p>{DESK_ITEMS[cardId].body}</p>}
              {DESK_ITEMS[cardId].link && (
                <a href={DESK_ITEMS[cardId].link!.href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                  {DESK_ITEMS[cardId].link!.label}
                </a>
              )}
            </div>
          </div>
        )}
      </div>
      {mountDesktop &&
        createPortal(
          // Shut Down steps back one level (to the desk) instead of all the way out.
          <Desktop embedded onExit={() => apiRef.current.back()} />,
          screenEl,
        )}
    </>
  )
}
