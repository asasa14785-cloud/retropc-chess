# RETROPC CHESS

A complete, fully playable 3D chess game built on the **RetroPC Chess** computer-themed
piece set (`retropc_chess.glb`). Every rule of chess is enforced by
[chess.js](https://github.com/jhlywa/chess.js); the board, the pieces and the board
lattice all come from the supplied model.

---

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # emits a single self-contained dist/index.html
npm run preview  # serve the production build
```

Node 18+ is required. There are no build-time asset downloads: the only network
request the finished page makes is the GLB itself.

---

## What is in the box

| Area | Implementation |
| --- | --- |
| Rules | `chess.js` 1.4 — legal moves, castling (both sides), en passant, promotion to Q/R/B/N, check, checkmate, stalemate, threefold repetition, fifty-move rule, insufficient material, FEN + PGN, undo |
| 3D | `three` 0.187 + `@react-three/fiber` 9 + `@react-three/drei` 10 |
| Motion | `gsap` 3 — weighted move tweens, capture dissolve, castling travel, camera transitions |
| Engine | Web Worker speaking a trimmed UCI dialect (`uci` / `isready` / `ucinewgame` / `position` / `go` / `stop`), isolated from the render loop |
| UI | React 19 + Tailwind v4, "workstation control panel" layout |

### Play modes

* **vs Computer** — choose White or Black and a strength: NOVICE (~900), CLUB (~1500),
  MASTER (~1900).
* **Two Players** — hot-seat on one device.
* Optional chess clocks: off, 5+0, 10+0, 15+10.
* Undo (takes back the engine reply and your move in CPU mode), New Game, Flip View,
  Reset Camera, Resign, Main Menu.

### The engine

`src/engine/worker.ts` runs iterative-deepening negamax with alpha-beta pruning,
MVV-LVA + check-extension move ordering, quiescence search and a piece-square-table
evaluation, under a hard wall-clock budget. It returns genuine, searched, legal moves —
never a random legal move. It first tries to adopt a classic `stockfish.js` build via
`importScripts` and falls back to the built-in **RETROPC-1** search if that is
unreachable, so the game always plays real chess.

---

## The model: what was actually measured

`retropc_chess.glb` was downloaded and its container parsed directly (JSON chunk +
accessor min/max over the BIN chunk). The full inventory ships in
`src/chess/inventory.ts` and is shown live in the **SYSTEM INFO** panel.

* glTF 2.0 binary, 82,782,036 bytes (BIN 82,714,896 / JSON 67,112)
* 69 nodes, **33 meshes**, 13 materials, 41 textures / images, 266 accessors
* 152,515 vertices, 213,562 triangles, 0 animations
* Author **dark_igorek** (Sketchfab), CC-BY 4.0, generator `Sketchfab-16.72.0`

Scene graph: `Sketchfab_model > root > GLTF_SceneRootNode > 33 leaf pairs`. Every
piece is a **separately addressed node with its own mesh**, so nothing has to be
split apart — the set is cloned per instance with shared geometry and materials.

| Object | Mesh | Material | Tris | Size (X·Y·Z) |
| --- | --- | --- | --- | --- |
| board | Object_4 | board_mat | 2,110 | 9.095 × 0.259 × 9.095 |
| king (w/b) | Object_6 / Object_5 | king_w_mat / king_b_mat | 9,556 | 0.898 × 1.522 × 0.898 |
| queen (w/b) | Object_28 / Object_27 | queen_w_mat / queen_b_mat | 34,102 | 0.908 × 1.534 × 0.877 |
| rook (w/b ×2) | Object_31/32 / Object_29/30 | rook_*_mat | 11,308 | 0.898 × 1.327 × 0.898 |
| bishop (w/b ×2) | Object_2/3 / Object_0/1 | bishop_*_mat | 6,262 | 0.898 × 1.410 × 0.898 |
| knight (w/b ×2) | Object_9/10 / Object_7/8 | knight_*_mat | 8,336 | 1.054 × 1.357 × 0.898 |
| pawn (w/b ×8) | Object_19–26 / Object_11–18 | pawb_*_mat | 1,282 | 0.624 × 0.659 × 0.624 |

### Board lattice (the coordinate system)

Node transforms are identity — every placement is baked into vertex data. Reading the
board's `POSITION` accessor exposes grooves at x = ±0.032, ±1.032, ±2.032, ±3.032,
±4.032 plus the frame bevels at ±4.513…4.547, which resolves exactly to:

* playing area **8.064** units across, centred on the origin
* **square size 1.008**, square centres at `-3.528 + 1.008 × index`
* board top surface `y = 0.077`, frame 4.032 → 4.547

The board's UV atlas carries the algebraic labels (files A–H, ranks 1–8). Files vary
along the model's Z axis and ranks along X; the mirrored knight meshes
(`knight_b` bbox X −0.525…0.530 vs `knight_w` −0.530…0.525) confirm the playing axis.
Everything is rotated −90° about Y so the scene uses the conventional layout: **a1 at
the near-left, h8 at the far-right**. `squareToWorld` / `worldToSquare` live in
`src/chess/coords.ts` and drive every placement, indicator and drop.

Piece bases sit at their own bounding-box minimum Y, lifted by `PIECE_BASE[kind]`
onto the board surface.

---

## Performance & resilience

* **One** GLB is fetched, once, and cached in module state. No duplicate copies.
* Prototypes are cloned per piece; geometry and materials are shared across clones.
* One 2048² shadow map from the key light; fill and rim lights are shadow-free.
* The environment is generated in-code (`makeEnvironmentTexture`) — nothing else is
  requested at runtime, so the single-file build stands alone.
* **Progressive loading** with a real byte-level progress bar and a 90 s timeout.
* **Graceful fallback**: if the GLB is unreachable the game stays fully playable with
  a procedural RetroPC set (beige ABS cases, phosphor screens, indicator LEDs) and a
  procedural board built on the *same* 1.008-unit lattice. Nothing ever degrades to
  generic Staunton shapes.
* `prefers-reduced-motion` disables every tween, sweep and pulse.

---

## Project layout

```
src/
  App.tsx                 orchestration, match state, clocks, engine scheduling
  chess/coords.ts         squareToWorld / worldToSquare, piece base offsets
  chess/inventory.ts      the forensic GLB inventory + model URL
  game/useChessGame.ts    chess.js authority + piece identity registry + undo
  game/useEngine.ts       UCI worker host
  engine/worker.ts        UCI search worker (Stockfish attempt + RETROPC-1)
  three/assets.ts         GLB loading, prototype extraction, env texture
  three/Scene.tsx         R3F scene, lighting, markers, drag/click, camera rig
  three/RetroPieces.tsx   procedural fallback piece + board set
  ui/Interface.tsx        boot screen, menu, control rail, dialogs, sys-info
```

## Credits

* **RetroPC Chess ♟** — 3D model by
  [dark_igorek on Sketchfab](https://sketchfab.com/3d-models/retropc-chess-31e657b251b546e69e6ae312fc0bf66a),
  used under CC-BY 4.0. Original asset retained untouched at the supplied URL.
* [chess.js](https://github.com/jhlywa/chess.js) — rules engine.
* Architecture references: `AnushAdk04/Chess-3D`, `Tobi-Awonuga/chess-app`,
  `lichess-org/stockfish-web`, `donmccurdy/glTF-Transform`.
