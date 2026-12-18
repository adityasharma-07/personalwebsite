import { useEffect, useRef, useState } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import Desktop from '../desktop/Desktop'
import './world.css'

/**
 * Four camera stops, one level at a time:
 *   0 sky (whole island, far away)  ->  1 island  ->  2 desk  ->  3 screen (live desktop)
 */
export type Stage = 0 | 1 | 2 | 3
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

const ISLAND_FOCUS_LOCAL = new THREE.Vector3(0, -0.9, -0.3) // stage 1 looks here
const ISLAND_WIDTH = 12.6 // metres of island (plus margin) to keep in view at stage 1
const ISLAND_DIR = new THREE.Vector3(0.2, 0.5, 1).normalize()

const DESK_FOCUS_OFFSET = new THREE.Vector3(0, 0.72, 0) // from the desk's floor centre
const DESK_WIDTH = 2.6 // metres of desk area to keep in view at stage 2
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
}

export default function World({ rootRef, interactiveRef, ignoreRef, apiRef }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Stage>(0)
  const [screenEl] = useState(() => {
    const d = document.createElement('div')
    d.className = 'screen-el'
    return d
  })
  const [mountDesktop, setMountDesktop] = useState(false)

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
    const warm = new THREE.PointLight(0xffb877, 5, 7, 2)
    const glow = new THREE.PointLight(0x86aaff, 0.5, 2, 2)
    scene.add(warm, glow)

    // ---- the floating group: island + desk + computer + trees ----
    const floater = new THREE.Group()
    scene.add(floater)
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

    const tag = (root3d: THREE.Object3D, part: Part, skip?: THREE.Object3D) =>
      root3d.traverse((o) => {
        if (o.type === 'Mesh' && o !== skip) {
          o.userData.part = part
          pickable.push(o)
        }
      })

    const loader = new GLTFLoader()
    let disposed = false
    Promise.all([
      loader.loadAsync('/models/island.glb'),
      loader.loadAsync('/models/desk.glb'),
      loader.loadAsync('/models/computer.glb'),
      loader.loadAsync('/models/tree_pine.glb'),
    ]).then(([island, desk, computer, pine]) => {
      if (disposed) return
      const deskAt = island.scene.getObjectByName('anchor_desk')!.position.clone()
      const computerAt = desk.scene.getObjectByName('anchor_computer')!.position.clone()
      pine.scene.position.copy(island.scene.getObjectByName('anchor_tree_a')!.position)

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
    })

    // ---- picking: which model is under the pointer? ----
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const pick = (x: number, y: number): Part | null => {
      if (!pickable.length) return null
      const r = gl.domElement.getBoundingClientRect()
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(pickable, false)[0]
      return hit ? (hit.object.userData.part as Part) : null
    }

    // ---- stage control ----
    let cur = 0 // continuous camera position along the stages, 0..3
    const settled = () => Math.abs(stageRef.current - cur) < 0.1
    const landed = () => stageRef.current === 3 && cur > 2.985
    const setStage = (s: number) => {
      const next = Math.max(0, Math.min(3, s)) as Stage
      if (next === stageRef.current) return
      stageRef.current = next
      root?.setAttribute('data-stage', String(next))
    }
    const forward = () => setStage(stageRef.current + 1)
    const back = () => setStage(stageRef.current - 1)
    apiRef.current = { back, forward }
    root?.setAttribute('data-stage', '0')

    // Which model click moves us forward from each stage.
    const advancesFrom = (part: Part | null) => {
      const s = stageRef.current
      if (s === 0) return part !== null
      if (s === 1) return part === 'desk' || part === 'computer'
      if (s === 2) return part === 'computer'
      return false
    }

    // ---- input ----
    let wheelAcc = 0
    const onWheel = (e: WheelEvent) => {
      if (stageRef.current === 3) return // scrolling belongs to the desktop windows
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
      if (stageRef.current === 3 || (e.target as HTMLElement).closest('a, button')) return
      if (settled() && advancesFrom(pick(e.clientX, e.clientY))) forward()
    }
    const onMove = (e: PointerEvent) => {
      if (stageRef.current === 3) return
      mount.style.cursor = settled() && advancesFrom(pick(e.clientX, e.clientY)) ? 'pointer' : ''
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace') {
        if (stageRef.current > 0 && (e.key === 'Escape' || document.activeElement === document.body)) back()
      } else if (
        (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') &&
        document.activeElement === document.body &&
        stageRef.current < 3
      ) {
        e.preventDefault()
        forward()
      } else if (e.key === 'ArrowUp' && stageRef.current > 0 && stageRef.current < 3) {
        back()
      }
    }
    let touchY = 0
    const onTouchStart = (e: TouchEvent) => (touchY = e.touches[0].clientY)
    const onTouchEnd = (e: TouchEvent) => {
      if (stageRef.current === 3 || !settled()) return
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
    const poses = [newPose(), newPose(), newPose(), newPose()]
    const tmp = new THREE.Vector3()
    const screenWorldPos = new THREE.Vector3()
    const screenQuat = new THREE.Quaternion()
    const screenNormal = new THREE.Vector3()
    const tgt = new THREE.Vector3()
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
      const calm = Math.pow(Math.max(0, 1 - cur / 2), 2)
      const intro = loadedAt < 0 ? 0 : 1 - Math.pow(1 - clamp01((t - loadedAt) / 1.6), 3)
      floater.scale.setScalar(0.85 + 0.15 * intro)
      floater.position.y = Math.sin(t * 0.6) * 0.18 * calm
      floater.rotation.y = Math.sin(t * 0.17) * 0.07 * calm
      debris.forEach((d, i) => {
        d.rotation.y += dt * 0.12 * (i % 2 ? 1 : -1)
        d.rotation.x += dt * 0.05
      })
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
        // stage 1: the island's top surface
        poses[1].target.copy(ISLAND_FOCUS_LOCAL).applyMatrix4(floater.matrixWorld)
        poses[1].dist = Math.max(11, fitWidth(ISLAND_WIDTH))
        poses[1].dir.copy(ISLAND_DIR)
        // stage 2: the desk
        deskObj.getWorldPosition(tmp)
        poses[2].target.copy(tmp).add(DESK_FOCUS_OFFSET)
        poses[2].dist = Math.max(2.4, fitWidth(DESK_WIDTH))
        poses[2].dir.copy(DESK_DIR)
        // stage 3: flush in front of the screen, whole 4:3 screen visible
        poses[3].target.copy(screenWorldPos)
        poses[3].dist = Math.max(
          (SCREEN_H * FIT_MARGIN) / 2 / halfTan,
          (SCREEN_W * FIT_MARGIN) / 2 / (halfTan * camera.aspect),
        )
        poses[3].dir.copy(screenNormal)

        const i = Math.min(2, Math.floor(cur))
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
        warm.position.copy(screenWorldPos).add(tmp.set(-0.45, 0.35, 0.3))
        glow.position.copy(screenWorldPos).addScaledVector(screenNormal, 0.25)
      }

      // Boot the desktop once we're on the way to the screen.
      if (!desktopMounted && cur > 2.25) {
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
      gl.dispose()
      mount.removeChild(gl.domElement)
      mount.removeChild(css.domElement)
    }
  }, [rootRef, interactiveRef, ignoreRef, apiRef])

  return (
    <>
      <div ref={mountRef} className="world" />
      {mountDesktop &&
        createPortal(
          // Shut Down steps back one level (to the desk) instead of all the way out.
          <Desktop embedded onExit={() => apiRef.current.back()} />,
          screenEl,
        )}
    </>
  )
}
