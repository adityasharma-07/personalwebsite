# Model brief: Pine tree (`tree_pine.glb`)

**Your task:** create a stylised low-poly pine tree. Output file: `tree_pine.glb`.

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

One of two trees standing on the island (the other is `tree_round`). It is placed at the left-back of the desk and is mostly seen in the background as the camera flies past. It should look good in cool moonlight.

## Origin and placement

- **Origin = centre of the trunk base, at y = 0.** The trunk bottom rests exactly on y = 0 (the code places it on the island grass).
- Rotationally fairly symmetric but with a slightly irregular, hand-made feel; the front faces +Z.

## Shape requirements

- **Total height about 3.6 m.**
- Trunk: about 0.3 m wide at the base, tapering, with a short bare section (~0.6 m) before the foliage starts.
- Foliage: **3 or 4 stacked, faceted cones** getting smaller toward the top, each slightly offset or rotated for a natural look. Widest cone radius about **0.9–1.0 m**. Cones may slightly overlap the next one down.
- Chunky and simple, with visible facets; no individual needles or branches.

## Palette

Trunk: dark warm brown. Foliage: deep blue-green with a cool cast, one slightly lighter shade on the upper cones for gentle variation (use separate materials or vertex colours, 2 greens at most).

## Required node names

| Node | Type | Notes |
|---|---|---|
| `trunk` | mesh | material `bark` |
| `foliage` | mesh | all cones merged into one mesh, material(s) `needles` (and optionally `needles_light`) |

## Budget

**500 – 1,200 triangles.**

## Check before you hand it over

- Bottom of the trunk is exactly at y = 0.
- Bounding box roughly 2 × 3.6 × 2 m.
- No faces hidden inside the trunk or between cones.
