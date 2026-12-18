# Model brief: Retro CRT computer (`computer.glb`) — MOST CRITICAL ASSET

**Your task:** create a chunky late-1990s beige desktop computer: a CRT monitor on a short stand with a separate keyboard, plus a precisely defined screen surface. Output file: `computer.glb`.

A reference photo accompanies this brief (a beige CRT monitor with a recessed glass screen set in a thick bezel, a speaker/vent strip under the screen, a short swivel stand, and a separate beige keyboard in front). Match that look and proportions.

## Project context (same for every model)

I'm building an interactive personal portfolio website. The experience: a dark, minimal starfield in deep space. The viewer scrolls/clicks and the camera flies down to a **single small floating island lost in the void**, at **dusk/night**. On the island are a tree or two and **one wooden desk with a retro CRT computer**. The camera keeps zooming until it lands flush in front of the computer screen, which shows a Windows 98-style desktop (built in HTML/CSS separately) containing my resume.

The 3D scene is rendered in the browser with **Three.js (React Three Fiber)**. All lighting is done in code (a cool moonlight, a warm accent light), so **do not bake lighting, shadows or lights into the model**.

You are producing **one asset of that scene**. Other assets are made separately and assembled in code, so the conventions below must be followed exactly or the pieces won't fit together.

## Art direction

- **Cozy, chunky low-poly.** Flat-shaded or lightly smooth-shaded faces, visible facets, simple silhouettes, slightly exaggerated proportions. Think "tiny diorama" / hand-crafted game prop, not realism.
- **Palette:** muted, slightly desaturated, designed to sit in a dark blue-purple night. Cool shadows, warm accents. No pure white, no pure black.
- **Colour method:** use **a handful of flat-colour PBR materials** (roughness 0.7–1.0, metalness 0) or vertex colours. **No image textures** unless a note below says so. Give materials clear names.
- No outlines, no cartoon-shader tricks, no custom shaders. Standard glTF PBR only.
- Keep the silhouette readable from far away (the camera starts far and ends close).

## Technical conventions (mandatory)

- **Format:** a single binary glTF, `.glb` (glTF 2.0). Do **not** use Draco/meshopt compression (I compress it myself later).
- **Units:** 1 unit = 1 metre.
- **Axes:** **Y is up. The model's front faces +Z.** Right-handed.
- **Origin:** as specified in the model's section below (usually bottom-centre, resting on y = 0).
- **Transforms applied:** scale (1,1,1), rotation (0,0,0) on every mesh. No unapplied transforms, no negative scale.
- **Normals:** outward and consistent. No flipped faces, no duplicate or hidden internal geometry, no zero-area faces.
- **Node names:** use the exact node names listed below. Use `snake_case`. Empties (anchors) are plain glTF nodes with no mesh.
- **Single mesh per named part** (don't fragment into hundreds of nodes). Merge anything that doesn't need to be separate.
- **Triangle budget:** see the model's section. Staying under budget matters more than extra detail.
- **No cameras, no lights, no animations** unless a note below says so.

## Deliverables

1. `<filename>.glb` exactly as named below.
2. A short text report containing: final triangle count, the list of node names (with a note of which are empties), the list of material names, and the bounding-box size in metres.
3. A quick preview render (any angle, plain dark-blue background) so I can sanity-check the look.
4. If you built it with a script or generator (Blender Python, three.js, etc.), include the source so I can tweak it.

If any requirement here conflicts or is impossible, **tell me what you changed and why** instead of silently deviating.

---

## What this asset is

The star of the scene. A Windows 98-era beige CRT computer sitting on the desk. The camera flies down to it and **lands flush in front of the screen**, where I show a live HTML "Windows 98 desktop" with my resume. To do that I map an HTML canvas/DOM overlay onto the screen mesh, so **the `screen` mesh is the single most important part and must be exactly right.** The rest is charm.

## Origin and placement

- **Origin = the point on the desk surface (y = 0) at the middle of the setup's footprint.** Everything rests on y = 0.
- **The user side is +Z.** The monitor and keyboard face +Z. The screen faces **+Z**.
- The whole setup must fit inside a **0.60 m (X) × 0.58 m (Z)** footprint because it sits on a 0.75 m deep desk: monitor body spans roughly z = -0.34 to +0.04, the keyboard roughly z = +0.10 to +0.28.

## Shape requirements

- **Monitor:** a CRT-style shell about **0.40 m wide (X) × 0.36 m tall (Y) × 0.36 m deep (Z)**: a squarish front, rounded corners, a back that tapers to a smaller rear hump. Thick, chunky plastic frame.
  - **Front:** a thick beige bezel, then a **dark recessed inner rim** (black/dark grey rubber frame, as in the photo) around the glass. The glass sits recessed about **0.03 m behind** the front plane of the bezel.
  - **Speaker/vent strip** below the screen: a horizontal band with a subtle grille texture modelled as shallow geometry (a row of thin grooves), like the photo.
  - A small **power LED** and one or two small knobs or buttons at the bottom right of the bezel.
- **Stand:** a short, wide swivel pedestal about 0.05 m tall under the monitor, with the monitor tilted up **no more than 4°** (report the exact angle).
- **Keyboard:** a separate chunky beige keyboard, about **0.46 m wide × 0.17 m deep × 0.03 m tall** at the back and slightly angled (higher at the back). Simplified key blocks (6 rows, gaps between keys, a long space bar, a darker block for the numeric pad and a few accent-colour keys like in the photo). Not 100 detailed keycaps, simple raised blocks.
- Optional: a short curly cable from the keyboard back toward the monitor, only if there is triangle budget left.

## THE SCREEN (critical)

A separate flat **quad** node named **`screen`** with exactly these properties:

1. **Exactly 4 vertices / 2 triangles, a perfectly flat rectangle.** (I round the corners and add a slight bulge in code, so keep it flat.)
2. **Size: 0.28 m wide × 0.21 m tall. Exactly 4:3** (0.28 / 0.21 = 1.3333).
3. **UVs cover the full 0–1 square with no padding, flipping or rotation.** Viewed from the front (from +Z looking at the screen): bottom-left = (0, 0), bottom-right = (1, 0), top-left = (0, 1), top-right = (1, 1).
4. **The face normal points out of the front of the monitor toward +Z** (including the small tilt). Single-sided.
5. It sits recessed inside the dark inner rim, about **0.5 mm in front of the glass-backing surface** behind it so there is no z-fighting. The inner rim fully surrounds it, covering all four edges with no gaps.
6. **Own material named `screen_mat`**: plain very dark blue-black, roughly `#05070d`, roughness 0.2, no texture, no emissive. It must **not share a material with anything else**, and the mesh must not be merged with any other mesh.
7. Centred horizontally on the monitor front.

## Required node names

| Node | Type | Notes |
|---|---|---|
| `monitor_shell` | mesh | main beige housing, material `plastic_beige` |
| `monitor_inner_rim` | mesh | dark rubber frame around the glass, material `rubber_dark` |
| `speaker_grille` | mesh | the vent/grille strip below the screen, material `plastic_beige_dark` |
| `monitor_stand` | mesh | pedestal, material `plastic_beige` |
| `screen` | mesh | **the 0.28 × 0.21 quad above, material `screen_mat`** |
| `keyboard_base` | mesh | keyboard case, material `plastic_beige` |
| `keyboard_keys` | mesh | key blocks, material `keys` (a few accent keys may use `keys_accent`) |
| `power_led` | mesh | tiny LED, material `led_green` (small emissive green) |
| `anchor_screen_center` | empty | **position = centre of the `screen` quad. Rotation set so its local +Z axis points along the screen normal (out toward the viewer).** |

Use the standard glTF rotation (quaternion) for the empty. I use it to aim the camera.

## Palette

Aged beige plastic (`plastic_beige` around `#cfc6ad`, desaturated, slightly warm), a slightly darker beige for the grille and recesses (`#b8ae94`), dark grey-beige keys (`#8d887a`), black-grey rubber rim (`#16171a`). Subtle worn look through colour variation only, no textures. **No real logos or brand names** (leave badge areas blank or use a generic abstract shape).

## Budget

**2,500 – 6,000 triangles** (the screen is 2 of them).

## Report (extra, important)

In your report give me, in metres in the model's local space: the centre of the `screen`, the exact screen normal vector, the monitor tilt angle, the width/height and aspect ratio of the screen quad, and confirm the UV orientation. Also give the bounding box.

## Check before you hand it over

- Everything rests on y = 0 and fits inside 0.60 × 0.58 m.
- Open `computer.glb` in any glTF viewer and apply a test image to `screen_mat`: it must appear upright, not mirrored, filling the whole screen rectangle, with the dark rim framing it.
