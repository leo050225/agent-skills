# Unity Review Checklist

Report only problems found in the project, not the whole list.

## Architecture

- Modules such as Core, Simulation and View have one-way dependencies, enforced by `.asmdef` files.
- Simulation logic does not depend on UI or rendering.
- High-frequency loops are data-oriented; low-frequency UI flow uses events or PureMVC notifications.
- No hidden coupling through singletons, `Find` calls or script execution order.

## CPU and memory

- No per-frame allocations: LINQ, closures, string building, boxing, or new collections in `Update`.
- Components are cached; no `GetComponent`, `Find` or `Camera.main` in hot loops.
- Frequently spawned objects are pooled, and their state is reset on reuse.
- Physics queries use the non-allocating variants with suitable layer masks.
- Many small `Update` methods are replaced by one manager where the count is high.

## Jobs and Burst

- Native containers are disposed on every path, including `OnDestroy` and early exits.
- Allocator lifetimes match use, and read-only data is marked `[ReadOnly]`.
- Jobs are scheduled early and completed late, not completed right after scheduling.
- Burst-compiled code avoids managed types and uses `Unity.Mathematics`.
- Batch sizes suit the work per item, and memory layout suits the access pattern.

## Correctness

- Input is read in `Update`; physics is applied in `FixedUpdate`.
- Movement and timers use the right delta time and survive pause and time scale changes.
- Event subscriptions are paired in `OnEnable` and `OnDisable`.
- Unity objects are not checked with `?.` or `??`, which bypass Unity's destroyed-object check.
- Coroutines and async work stop when their owner is destroyed.
- Combat code: animation events, cancel windows, hitboxes and input buffering agree at low frame rates.

## Rendering and UI

- Batching is not broken by needless material instances; `MaterialPropertyBlock` is not used where it defeats the SRP Batcher.
- Overdraw, transparent layers and shadow casters are reasonable for the target.
- Canvases that change often are separate from static ones, and Raycast Target is off where unneeded.
