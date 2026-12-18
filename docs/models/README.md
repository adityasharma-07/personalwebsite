# 3D model briefs

One self-contained brief per model. Give **one file at a time** to the modelling assistant. Each already contains the project context, art direction, technical conventions and deliverables, so nothing else needs to be attached.

| Brief | Output | Priority |
|---|---|---|
| [computer.md](computer.md) | `computer.glb` | **Do first.** The screen quad is the make-or-break part. |
| [island.md](island.md) | `island.glb` | High |
| [desk.md](desk.md) | `desk.glb` | High |
| [tree_pine.md](tree_pine.md) | `tree_pine.glb` | Medium |
| [tree_round.md](tree_round.md) | `tree_round.glb` | Medium |
| [lantern.md](lantern.md) | `lantern.glb` | Nice to have (warm light accent) |
| [chair.md](chair.md) | `chair.glb` | Nice to have |
| [mug.md](mug.md) | `mug.glb` | Nice to have |

## How the pieces are assembled (reference only)

Island origin = centre of its top surface (y = 0). The camera approaches from +Z, slightly above.

| Asset | Position on island | Rotation |
|---|---|---|
| `desk` | `anchor_desk` (0, 0, -0.5) | none |
| `computer` | desk `anchor_computer` | none (screen faces +Z) |
| `lantern` | desk `anchor_lantern` | none |
| `mug` | desk `anchor_mug` | none |
| `chair` | `anchor_chair` (0, 0, 1.2) | 180° about Y (faces the desk) |
| `tree_pine` | `anchor_tree_a` (-3.4, 0, -1.2) | any |
| `tree_round` | `anchor_tree_b` (3.2, 0, -2.2) | any |

## Tips when using these

- Ask for the **computer first** and test its screen by putting a test image on `screen_mat` before commissioning the rest.
- If the modeller invents different node names or axes, have it fix the model rather than fixing the brief.
- Save finished files into `public/models/`.
- Ask it to include its build script, so edits are easy later.
