# WebAssembly.Memory: growth detaches old views

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory
- https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html#memory-management

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `WebAssembly.Memory` is "a resizable ArrayBuffer". `grow()` "increases the size of the memory instance by a specified number of WebAssembly pages (each one is 64KiB in size). **Detaches the previous buffer.**"
- Embind: C++ objects made from JS or returned from C++ "must be explicitly deleted"; `FinalizationRegistry` cleanup is "not guaranteed to be called".

## Measured (`examples/thenable-trap.mjs`)
- A `Uint8Array` on `mem.buffer` was 65,536 bytes before `grow(1)` and **0** after.
- An OpenCV `mat.data` view taken before allocating an 8000×8000 RGBA Mat read **0** bytes afterwards; `mat.data` taken again was fine.
- Writing 300: `Uint8ClampedArray` stores **255**, `Uint8Array` stores **44** (wraps).

## Project rule
Allocate every Mat first, then take views; never keep a view across calls; write pixels with `Uint8ClampedArray`; copy results out before `delete()`.
