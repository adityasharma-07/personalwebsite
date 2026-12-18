# Model brief: Lantern (`lantern.glb`)

**Your task:** create a small oil-style desk lantern with a glowing flame area. Output file: `lantern.glb`.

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

A small lantern that sits on the desk next to the computer. It is the **warm accent in an otherwise cold, dark scene**: I attach a warm point light inside it, so it should look like it is glowing. It also helps the viewer's eye find the desk from far away.

## Origin and placement

- **Origin = centre of the bottom of the base, at y = 0.**

## Shape requirements

- **About 0.22 m tall, 0.10 m wide.**
- Metal base (short cylinder or hexagon), four thin vertical posts or a cage, a **glass chimney in the middle**, a conical cap on top, and a small carrying ring/handle arc on top.
- The glass chimney is faceted (6 or 8 sides). Inside, a simple low-poly **flame/glow shape** is optional.
- No transparency needed: the glass is modelled as a solid emissive warm shape so it reads as glowing without alpha blending.

## Palette

Metal: dark bronze or iron (`#3a3430`, metalness 0.3 at most). Glass/glow: warm amber, material `glow_warm` with **emissive colour about `#ffb25c`, emissive strength around 1.5–2** (use `KHR_materials_emissive_strength` if needed, otherwise a bright base colour with emissive set), roughness 0.4.

## Required node names

| Node | Type | Notes |
|---|---|---|
| `lantern_metal` | mesh | base, posts, cap, handle, material `metal_dark` |
| `lantern_glass` | mesh | the glowing chimney, material `glow_warm` |
| `lantern_light_anchor` | empty | at the centre of the glowing chimney |

## Budget

**300 – 800 triangles.**

## Check before you hand it over

- Base bottom is at y = 0, bounding box roughly 0.1 × 0.24 × 0.1 m.
- The glow part is its own mesh with its own material (I animate its brightness).
