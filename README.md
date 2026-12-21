# Mímir's Well of Memory · XenoField port

Mímir’s original geometry, procedural soundtrack, memory labels, orbit, wheel/pinch and hover remain the authoring/interaction layer. Three r128 is used for scene transforms and ray picking only. All scene drawing in the new index uses native WebGPU. `original-webgl.html` is the fork's unchanged original, with its original external dependencies.

## Run

Open the portable `Mimir-WebGPU.html` from this delivery in a browser with WebGPU enabled, or serve the source with `python -m http.server 8000` and open `http://localhost:8000/`. The new render path does not require a CDN or network after download. Enter with sound or use **Enter silently**. A renderer failure is explicit and offers the original edition; neither failure nor fallback counts as WebGPU.

The well is a floorless polished shaft: a single connected collar of crystalline rock, a translucent moving threshold and distinct bands of memory suspended within a seamless projected sky. The previous floating ring hardware and masonry are not rendered. The original site remains in the fallback.

**Depth selector**: Whole well, Threshold, Archive and Deep core are camera positions, not scene substitutions. Click a visible memory to read it and bring its stratum into view. Drag, scroll, pinch or use the arrow and plus/minus keys on the focused canvas. **Reset orbit and history** returns to the whole well.

**Well optics** sets quality and the look:

- **Dormant** keeps the well quiet against a subdued, always-on sky.
- **Living Aurora** takes its cue from Pretty Plasma’s Plasma aurora: depth tells the cache where the real walls are, with cool screen-composited haze and surface-energy bloom.
- **Eidolon Trail** takes its cue from Temporal crystal: moving emissions accumulate into their own masked feedback history, over thin clouds and subtle refraction.
- **Amber Rift** takes its cue from Ion storm: warm cellular volume drives localized bending and selective glow without whitening the whole image.

Haze, bloom, inner-wall sky and spectral ripples are independently adjustable. Every look includes its own exterior sky and light; Ignite changes only the advanced chamber effects. Spectral ripples toggle the actual FFT dispatches and disconnect spectral density input when off. Changing look, quality, or focus clears the old temporal image.

The three opaque mesh batches share real geometry with SceneAux; transparent water and additive memory glows do not occlude depth. The engine consumes live distance/normals/energy and prior-frame semantic channels. These encode visual material classes (stone, water, memory), not a physical model. The final composite is mapped to the screen with a filmic display pass.

## Build and qualify

```sh
node tests/build-portable.mjs
npm install --no-save playwright
npx playwright install chromium
node tests/smoke.cjs
```

Optional smoke overrides: `CHROME_BIN`, `PLAYWRIGHT_MODULE`, `SOFTWARE_WEBGPU=1`, and screenshot paths `MIMIR_SHOT` / `MIMIR_REVERIE_SHOT`. `SOFTWARE_WEBGPU` is not a hardware-performance test.

## Provenance and scope

Mímir baseline: `eb26d16880bc350a67ee01ccb7ee4c1a0404c99e`, originally forked from JDMPHD/mimir-creative. Pretty Plasma host dependencies (`engine/xenofield.js` and `engine/profiling.js`) come from `techrote/prettyPlasmaWEBGPU@d4f1baf6ba774304ae642b09166fcd4c453b8621`; the former has documented Mímir-only cloud density and composition changes and pins its XenoField ancestry at `e6bdf5e741a69976be81066329cecda4cd6e20f6`. Third-party notices and the Three licence are included. No new licence is asserted for XenoField or Mímir as a whole. Keep the private evaluator separate from a public redistribution decision.

This port uses the relevant XenoField optical stack, not its separate mesh editor, sky editor or plasma process simulation. Physical Windows GPU performance and Firefox qualification require separate device runs.

### Inner-wall sky and wave surface

The inside wall uses an independent cylindrical adaptation of the four-wave concept documented by [PlasmaTerm](https://github.com/techrote/PlasmaTerm/blob/10afd8bbbc1ae8996eb58021ea983af5601d3efa/docs/architecture.md#plasma-field). Whole-number angular harmonics and chord distance are periodic and have no UV cut; stone variation likewise uses continuous inputs. The projection shades only the inner wall and fades into the top and bottom, rather than painting the background. The test-only GPU probe samples signed-zero seam values and nearby slopes at 48 combinations of depth, time and look.

The upper face uses a tessellated water mesh with shoreline-pinned wave displacement, smooth surface normals and a second native HDR pass that refracts the already-drawn well geometry. The XenoField FFT feeds waves and is independently switchable; turning it off keeps the low-cost local ripples. The wall-sky checkbox is independent too. Procedural wave motion is visual, not a fluid solver.

### Background and negative space

An always-on directional procedural sky pass supplies each look’s exterior colour, clouds/bands, stars, ambient colour and key light. Native XenoField volume and cloud passes handle the interior; their advanced output blends only through the opening or across geometry inside the finite shaft silhouette. The lower open shaft still dissolves into the sky. Its simplified scene draws the wall, single crystalline collar, wave disk and 29 original interactive memories. No floor, floating hardware or individual brick meshes are submitted.

### Full Pretty Plasma look bank

The menu imports all 20 looks from the pinned Pretty Plasma visual look list: ten chamber/visual presets and ten XenoField demonstrations. Chamber scale and scene semantics are adapted for the well rather than importing the reactor or inventing a wafer. Rim, wall, lit memories, dust/wisps and surface-field signals drive the original material masks. The per-look order and routing use the shared graph: auxiliary depth and material routing, cached volume/clouds, depth effects and RGB distortion, temporal resolve, feedback, positive/dark bloom, LUT, and output. The original SkySynth shader supplies its own GPU lighting texture before the graph. Optical ignition starts on in VOID HALO, and the current ignition state survives changing an optical look. Off removes the advanced chamber volume, distortion, history and plasma bloom while leaving the exterior and quiet physical scene. This is not plasma physics. The effect panel can override any imported look’s mask target or toggle stages individually; selecting a different look restores its own routes.

**Sampling.** The world uses the donor's stable, unjittered camera projection. Temporal reprojection and feedback still run where the look calls for them, and spatial supersampling is available via Fine. Internal render size is bounded: ABSURD AA keeps its effects and resolve choice, but its extreme MSAA/AF/VRAM settings are not advertised as a one-to-one hardware preset. Automatic orbit is opt-in so a stationary view stays stationary.

**Waves.** The upper surface and cylinder have separate height/depth and speed settings. The wall is radially displaced in native geometry and SceneAux, with periodic harmonics and zero displacement at the lip. Its normals follow the displaced surface; it is not an animated overlay.

### Deep Void Halo

The shaft is 39.5 units deep with an 11.5-unit opening radius, with a closed rock collar (57 irregular angular stations × 8 section points, 912 flat faces). The silhouette and chipped planes are in the geometry; the finish uses smoky inclusions and muted fractures rather than scratch lines. Each chamber preset chooses an authored exterior style independently of its processing graph.

Drag to orbit, scroll or pinch to zoom, and Shift-drag or right-drag to lift the orbit pivot. The depth buttons and reset remain. The orbit can tilt beneath the well and zoom inside it; only a small pole guard and finite near/far stops remain. Five translucent tessellated ribbons travel from the lip into the shaft. They have moving folds and continuous shaded edges; no firefly point generator or exterior star layer is submitted. Interior cloud height follows the shaft independently of its horizontal bounds. The final depth-terminated veil covers the lower space without tinting objects in front. Selected suspended memories have damped motion sampled from a CPU mirror of the periodic wall field, rather than free-running random jitter. Uncoupled objects are retained as a control.

Run `node tests/crystal-geometry.cjs` for manifold, winding and tessellation checks; `node tests/void-halo.cjs /path/to/Mimir-Pretty-Plasma.html` checks the named default, phase controls, live sky/ignition and independent orbit bounds on a browser that exposes WebGPU.

Motion reference: [Xenocean coolant advection](https://github.com/techrote/xenocean/blob/15a65cedb819e86962880b6740a788c667be4659/xenocean-src/core.html#L4099-L4135). The well uses a rotated angular/height gradient in arc-length units, not imported coolant code.

### SkySynth wall controls and overhead plasma

Open **Well optics → SKYSYNTH · PlasmaTerm** for the adapted XenoField parameter rows and keybed, local panel presets, random/undo/reset, four-wave mix and a sine modulator. Frequency X and Diagonal wave are integer turns so the cylindrical wrap remains periodic. **Magnetism** applies to the selected suspended memories; zero returns them toward their resting paths without changing wall paint, camera or preset lighting. LUT drift and HDR radiance change the material appearance, not the wall velocity field.

The presentation pass integrates each visible segment within the capped shaft and clips it at actual opaque depth. The see-through water never counts as a blocker. Rays entering through the intentionally open side stay eligible even when the camera is above the water and sees its upper surface. Thin forked discharge and broad, variably sized veils sample the **same world-space spines** as the shaded ribbon meshes.

`node tests/overhead-skysynth.cjs /path/to/Mimir-SkySynth.html` checks actual WebGPU snapshots from side, oblique and steep views, input synchronization, preset loading, and that the exterior stays stable across ignition states.

`node tests/water-plasma.cjs /path/to/Mimir-Faceted-Well.html` captures the shaft at identical views with only the analytical plasma medium switched off and on, leaving the water, ribbons, and optical look unchanged. The fixtures include a grazing water view, a side cutaway, and a steep overhead aperture.
