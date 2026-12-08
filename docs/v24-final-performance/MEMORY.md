# V24 Memory & Resource Stability Report

V24 audited cached GLB resources, shared materials and textures, WebGL contexts and renderer bindings, event listeners, animation timers, React/R3F lifecycles, and temporary gameplay effects to resolve the remaining detached gameplay DOM tree and bounded-heap findings from V23.

> **Honest Scope Statement**: We do not claim an absolute "zero memory leaks in all possible browser/driver code paths." All stability claims below are strictly backed by measured post-GC heap, DOM node, event listener, and CDP `DOM.getDetachedDomNodes` evidence across 8 Solo exits, graphics preset switches, route transitions, 10 consecutive restarts, and a 30-minute continuous match.

---

## 1. Root Cause & Resolution of the Detached Gameplay DOM Tree

In V23, exiting Solo to the Main Menu left **1 detached `<main class="monopoly-app">` DOM tree (`467` nodes)** reachable after garbage collection (`nodes: 802`, `listeners: 167`). V8 heap snapshot retainer inspection (`DOM.getDetachedDomNodes` + `HeapProfiler.takeHeapSnapshot`) traced the exact retainer chain:

```text
<main class="monopoly-app">
  <- <canvas> <- WebGLRenderer.domElement <- R3F RootState.gl
  <- createLoop closure variable `let state` (in @react-three/fiber@8.16.2)
  <- module-level `invalidate` / `advance` closure
```

### Root Causes Identified
1. **`@react-three/fiber` v8 `createLoop` closure variable `let state`**: R3F assigns `state = root.store.getState()` on every rendered frame and never clears it once `roots` becomes empty on unmount.
2. **Async R3F teardown timing (`unmountComponentAtNode` 500 ms delay)**: R3F's `unmountComponentAtNode` runs `reconciler.updateContainer(null, fiber)` and waits `500 ms` before calling `state.events.disconnect()`, `gl.forceContextLoss()`, `dispose(state)`, and `roots.delete(canvas)`. Late store updates during unmount (e.g., `OrbitControls` clearing `controls`) also allocate a fresh Zustand state snapshot.

### Fix Implemented (`src/components/3d/Scene3D.tsx`, `src/components/environment/cachedGpuResources.ts`)
- Track every R3F store state snapshot produced during the `<Canvas>` lifecycle and through R3F's async unmount pass (`FiberStoreTracker` + late `store.subscribe`).
- Poll until `gl.getContext().isContextLost()` confirms R3F's `500 ms` `unmountComponentAtNode` teardown has finished (with a bounded safety cap), then scrub retired state snapshot properties (`internal` collections, `events.connected`, `gl`, `scene`, `camera`), replace/destroy the retired store, release pooled transient plaques (`clearTransientPlaquePool()`), and invoke `advance(0, false, EMPTY_FIBER_STATE)` when no active game renderer remains.
- Shared CPU GLB caches (`useGLTF`) are preserved across exits while retired GPU bindings are released cleanly via `retainGameRendererResources()`.

### 8-Exit Detached DOM Comparison (V22 vs V23 vs V24)

Run with `V23_EXIT_CYCLES=8 node scripts/v23-detached.mjs <dist> after` (`1920×1080`, `Balanced`, post-GC readings).  
Evidence JSONs: [`evidence/detached-v22.json`](evidence/detached-v22.json), [`evidence/detached-v23.json`](evidence/detached-v23.json), [`evidence/detached-v24.json`](evidence/detached-v24.json).

| Metric (after 8th Solo → Menu exit) | V22 | V23 | V24 | V24 vs V22 | V24 vs V23 |
|---|---:|---:|---:|---:|---:|
| Retained detached `<main class="monopoly-app">` trees | **8** (`8 × 467`) | **1** (`1 × 467`) | **0** (`[]`) | **-100%** | **-100%** |
| Menu DOM Nodes (Exit 1 → Exit 8) | 802 → **5,478** | 802 → **802** | **125 → 125** | **-97.7%** | **-84.4%** |
| Menu Event Listeners (Exit 1 → Exit 8) | 167 → **314** | 167 → **167** | **146 → 146** | **-53.5%** | **-12.6%** |
| Post-GC Menu JS Heap (Exit 1 → Exit 8) | 11.56 → **18.28 MB** | 11.22 → **13.69 MB** | **10.64 → 12.93 MB** | **-29.3%** | **-5.6%** |
| Total GLB Network Requests across 8 entries | 21 | 21 | **21** | Reused | Reused |

*Note on Menu JS Heap plateau*: Across Exits 6, 7, and 8 in V24, post-GC Menu JS heap leveled out at `12.83 MB → 12.87 MB → 12.93 MB` (`+0.05 MB` V8 JIT/IC/cache stabilization), with DOM nodes locked at `125` and event listeners locked at `146` on every single Menu visit.

---

## 2. Preset Switching, 10 Repeated Restarts & Route Transitions (V24)

Evidence JSON: [`evidence/transitions-and-restarts.json`](evidence/transitions-and-restarts.json).

| Step | Post-GC Heap (MB) | DOM Nodes | Event Listeners | Detached Gameplay Trees |
|---|---:|---:|---:|---:|
| Initial Solo (`Balanced`) | 17.67 | 727 | 197 | **0** |
| Switch Preset → `Low` | 18.05 | 921 | 212 | **0** |
| Switch Preset → `High` | 18.14 | 921 | 212 | **0** |
| Switch Preset → `Balanced` | 18.14 | 921 | 212 | **0** |
| After 10 Consecutive Solo Restarts (`630–649 ms` each) | 19.72 | 923 | 212 | **0** |
| Route → `#home` (Main Menu) | 12.26 | 138 | 146 | **0** |
| Route → `#seraphina` (Companion Gallery) | 12.28 | 193 | 197 | **0** |
| Route → `#home` | 12.27 | 140 | 148 | **0** |
| Route → `#online/lobby` (Online Auth/Lobby) | 12.41 | 178 | 150 | **0** |
| Route → `#home` | 12.42 | 165 | 151 | **0** |
| Route → `#solo` (Re-enter Solo) | 20.44 | 800 | 208 | **0** |
| Route → `#home` (Final Return) | 13.00 | 177 | 153 | **0** |

- **Browser page errors**: `0`
- **10 consecutive restart times**: `649, 631, 631, 632, 632, 630, 632, 631, 630, 633 ms` (`0` timeouts).

---

## 3. 30-Minute Continuous Live Gameplay Session (V24)

Run with `V23_SESSION_SECONDS=1800 node scripts/v23-review.mjs session dist after` on `RTX 5060` (`1920×1080`, `Balanced`, headed Chrome; note `v23-review.mjs`'s `session` mode runs with `--disable-direct-composition`).  
Evidence JSON: [`evidence/session-after.json`](evidence/session-after.json).

- **Total elapsed gameplay**: **1,804.8 seconds (30 min 4.8 s)** across **247 consecutive live turns** in one unbroken Solo match (`gameId: 1`).
- **Post-GC JS Heap**:
  - Turn 1: `19.74 MB`
  - Turn 10 (post warm-up): `20.69 MB`
  - Turn 123 (15 minutes): `22.13 MB`
  - Turn 247 (30 minutes): **`22.27 MB`** (maximum across entire 30-minute run: `22.28 MB`; drift over the second 15 minutes was only **`+0.14 MB`**).
- **DOM Nodes**: `810` at Turn 1 → **`736`** at Turn 247 (`min: 736, max: 811` — zero growth).
- **Event Listeners**: `204` at Turn 1 → **`199`** at Turn 247 (`min: 199, max: 204` — zero growth).
- **Sustained Frame Rate Across 30 Minutes**:
  - Overall mean FPS: **`164.71 FPS`** (first 10 turns: `164.01 FPS`, middle 10 turns: `164.68 FPS`, final 10 turns: `163.85 FPS` — no gradual slowdown).
  - Overall mean 1% low FPS: **`128.51 FPS`**
  - Overall mean P50 / P95 / P99 frame times: **`6.10 ms` / `7.03 ms` / `7.50 ms`**.

## 4. Live GPU Resource Reuse Verification

- `scripts/board-v5-regression.mjs` verified identical `metadata.memory` (`geometries`, `textures`) and `metadata.allocationEstimates` across 4 full `Solo → Home → Solo` mount cycles.
- `scripts/v23-review.mjs profile` confirmed dynamic buffer allocation churn during dense property upgrades dropped from `74 / 76` (V22) and `36 / 38` (V23) to **`3 / 3`** in V24 (**-91.7%** vs V23), and sampled live heap allocations dropped from `644 KB` (V22) and `530 KB` (V23) to **`482 KB`** in V24.
