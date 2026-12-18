# Model brief: Floating island (`island.glb`)

**Your task:** create the floating island the whole scene sits on. Output file: `island.glb`.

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

A small, chunky, irregular rock island floating in empty space. It is the hero silhouette of the scene: the camera first sees it from far away as a tiny shape in the starfield, then flies down to its grassy top. Everything else (desk, computer, chair, trees, lantern, mug) is placed on the top surface by code.

## Origin and placement

- **Origin (0,0,0) = the centre of the top surface.** The top surface in the middle of the island is at **y = 0**.
- Front of the island faces +Z (the camera approaches from +Z, slightly above).

## Shape requirements

- **Top (grass):** irregular, roughly round blob about **9–10 m across**. Gently undulating (stay within **y ∈ [-0.15, +0.2]**) but with a **perfectly flat area of at least 5 m diameter centred on the origin at exactly y = 0**. Things will be stacked on this, so no bumps, grass tufts or flowers inside the central 2.5 m radius.
- **Grass layer:** about 0.25 m thick with a slightly overhanging lip, so it reads as a turf cap sitting on soil.
- **Soil band** just under the grass, then **rock** below.
- **Underside:** a rugged inverted cone / stalactite shape tapering to a rough point about **5–6 m below** the top (lowest point around y = -5.5). Faceted, asymmetrical, a bit chipped. A few thin hanging roots are welcome if triangles allow.
- **Floating debris:** 3–5 small separate floating rocks (0.2–0.7 m) drifting around and slightly below the island, not touching it, all within ~7 m of the origin.
- The island should look good from **below and from far away** as well as from above, since the camera approaches from a distance.

## Palette

Grass: deep muted green with a slight teal cast (it will be lit by moonlight). Soil: dark warm brown. Rock: cool grey-violet with slightly lighter chipped facets. Keep contrast gentle.

## Required node names

| Node | Type | Notes |
|---|---|---|
| `island_grass` | mesh | grass cap, material `grass` |
| `island_soil` | mesh | soil band, material `soil` (may be merged with rock if it simplifies, then tell me) |
| `island_rock` | mesh | rock body, material `rock` |
| `floating_rock_01` … `floating_rock_05` | mesh | small drifting rocks (as many as you make, min 3), material `rock` |
| `anchor_desk` | empty | at (0, 0, -0.5) |
| `anchor_chair` | empty | at (0, 0, 1.2) |
| `anchor_tree_a` | empty | at (-3.4, 0, -1.2), must sit on grass at y ≈ 0 |
| `anchor_tree_b` | empty | at (3.2, 0, -2.2), must sit on grass at y ≈ 0 |

(If the terrain makes any anchor sit at a different height, set the empty's y to the actual grass height there and tell me.)

## Budget

**6,000 – 12,000 triangles total.** Prefer a clean, readable silhouette over detail.

## Check before you hand it over

- Centre of top surface is exactly y = 0 and flat over a 5 m diameter.
- All four anchors are on the grass surface and inside the island's edge.
- No holes between grass, soil and rock layers when viewed from the side.
- Report the bounding box (expected roughly 10 × 6.5 × 10 m).
