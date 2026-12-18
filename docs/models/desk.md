# Model brief: Desk (`desk.glb`)

**Your task:** create the wooden desk the retro computer sits on. Output file: `desk.glb`.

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

A single solid wooden writing desk standing in the middle of the island. It is the focal point: the camera lands just above it to reach the computer. A CRT computer with keyboard, a lantern and a mug will be placed on top of it by code, so the top surface must be clean and flat.

## Origin and placement

- **Origin = centre of the floor footprint, at y = 0** (the bottom of the legs rests on y = 0).
- **The user side (where someone would sit) is +Z**; the back of the desk is -Z.

## Shape requirements

- **Size: 1.5 m wide (X) × 0.75 m deep (Z) × 0.75 m tall (Y).**
- **The top surface must be perfectly flat at exactly y = 0.75**, with nothing on it.
- Top slab about 0.05 m thick, with a slight overhang (~0.04 m) over the legs and a small chamfer on the edges.
- Four sturdy, slightly tapered legs about 0.07 m thick. A simple stretcher bar or apron between the legs is welcome.
- **One drawer** on the user-facing (+Z) side, on the right half (positive X), as geometry only (a slightly inset panel with a small round knob). It does not need to open.
- Chunky, hand-made proportions rather than a modern minimal design.

## Palette

Warm mid-brown wood, desaturated, with a slightly lighter top slab than the legs. The knob can be a muted brass colour.

## Required node names

| Node | Type | Notes |
|---|---|---|
| `desk_top` | mesh | the top slab, material `wood_top` |
| `desk_body` | mesh | legs, apron and drawer, material `wood` (knob may use `brass`) |
| `anchor_computer` | empty | at (0, 0.75, 0) |
| `anchor_lantern` | empty | at (-0.55, 0.75, -0.15) |
| `anchor_mug` | empty | at (0.55, 0.75, 0.1) |

## Budget

**800 – 2,000 triangles.**

## Check before you hand it over

- Top surface is exactly y = 0.75 and flat.
- All three anchors sit exactly on the top surface.
- Bounding box is 1.54 × 0.75 × 0.79 m (including overhang).
