# Art and audio without spend

A set is one folder pair: `public/assets/<Set>/` holds what the game loads, `art-source/<Set>/` holds what made it. Sources, in order of preference: code, a CC0 pack, a script for your art tool: stock Blender (*From Blender*) or Baku (*From Baku*), whichever your brief's `Art tool:` line names. A brief without the line means Blender.

## Conventions

- Metres, +Y up, −Z forward in three.js. A 1.8 m figure is the scale reference for every set.
- Origin at the base centre of props and at the feet of characters; transforms applied.
- One palette per set. Prefer vertex colour or one shared palette texture, so the set shares a material and batches.
- Triangle and texture guides are in `budgets.md`.
- Everything is a `.glb` (binary glTF). Textures inside it are WebP; no texture over 1024 px.
- `public/assets/<Set>/LICENSE.md` lists each file not made in this repo: its source URL, author, licence, and the date fetched. CC0 and public domain only; anything else is an `@owner` item.

## From code

Primitive-built models (boxes, cylinders, lathes, extrusions merged with `BufferGeometryUtils.mergeGeometries`) and canvas-drawn textures need no asset file at all and are the right choice for a graybox and for flat, low-poly styles. They live in the feature that uses them.

## From a CC0 pack

Kenney (kenney.nl), Quaternius (quaternius.com), Poly Haven (polyhaven.com), ambientCG (ambientcg.com). Download into `art-source/<Set>/raw/`, convert to `.glb` if needed, optimize (below), record the licence. Read the pack's licence file yourself; a pack's site-wide CC0 claim does not cover every file on every site.

## From Blender

For tasks whose `Art tool:` is `blender`, the default. On a Mac, Blender is at `/Applications/Blender.app/Contents/MacOS/Blender` and is not on PATH; elsewhere use `blender`. These steps were proven with Blender 5.3. It runs in the background, one process per task.

1. Write `art-source/<Set>/<asset>.py` that builds the asset from an empty scene. The script is the source of truth; rerunning it reproduces the asset.
2. Run it:
   ```
   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python art-source/<Set>/<asset>.py -- <abs .blend out> <abs .glb out>
   ```
   Start the script with `bpy.ops.wm.read_factory_settings(use_empty=True)`, read arguments after `--`, save the `.blend` into `art-source/<Set>/`, and print the triangle count.
3. Export:
   ```python
   bpy.ops.export_scene.gltf(filepath=out_glb, export_format="GLB", export_yup=True,
       export_apply=True, export_animations=True)
   ```
   `export_apply=True` applies modifiers and breaks shape keys; turn it off for a mesh that has them. Exporter option names change between Blender versions: when one is refused, print `bpy.ops.export_scene.gltf.get_rna_type().properties.keys()` and use what it lists.
4. Look at it: render a preview from Blender (`bpy.ops.render.render(write_still=True)` with a camera and a sun, Eevee) into `<games>/.results/<Game>/shots/`, and open the image. An asset nobody looked at is unverified.

## From Baku

For tasks whose `Art tool:` is `baku`. Baku is headless Blender driven by the `ba` CLI (on PATH); these steps were proven with Blender 5.3. Load the `baku` skill before your first call; it is the reference for every command used here, and `ba describe <command>` gives parameters. Baku runs no Python: scripts are JavaScript with bpy's names (`D` is `bpy.data`, `C` is `bpy.context`), and `bpy.ops` calls take one object of arguments. Each task uses its own session, named after the task (`ba --session <id>-<set>`).

1. Write `art-source/<Set>/<asset>.js` that builds the asset from an empty scene. The script is the source of truth; rerunning it reproduces the asset. Start it like this:
   ```js
   const wt = params.wt;                                  // absolute worktree path
   await ba.session.reset({width: 1024, height: 1024});
   for (const o of Array.from(D.objects)) D.objects.remove(o);
   ```
2. Run it from the worktree. Every path a `ba` command takes is absolute, so build them from `wt`:
   ```
   ba --session <id>-<set> script art-source/<Set>/<asset>.js --root $WT --params '{"wt":"'$WT'"}'
   ```
   A failed run exits non-zero and rolls the scene back: fix the script and run it again before doing anything else.
3. Save and export at the end of the script, into `art-source/<Set>/`; the optimize step below writes the file the game loads:
   ```js
   await ba.session.save({path: `${wt}/art-source/<Set>/<Asset>.blend`});
   const glb = await ba.export.glb({path: `${wt}/art-source/<Set>/<Asset>.glb`, objects: ['<Asset>']});
   return {triangles: glb.triangles, size_yup: glb.bounds_yup.size, min_yup: glb.bounds_yup.min};
   ```
   The export is Y-up and applies modifiers, and its result gives triangles, size in metres and where the origin sits. For a mesh with shape keys, or an animated one, use `ba.asset.export({path, objects, apply_modifiers: false, export_animations: true})` (`ba describe asset.export`).
4. Look at it, from the script or a second one. No camera is needed:
   ```js
   await ba.render.frame({path: `${params.shots}/<Asset>.png`, preset: 'workbench', attach: 'none',
     view: {location: [2.2, -2.8, 1.8], target: [0, 0, 0.5], lens: 50}});
   ```
   Pass the shots folder, `<games>/.results/<Game>/shots/` written out in full, in `--params` beside `wt`, as `shots`. `workbench` shows form in grey and needs no lights. To judge colour, add a sun and use `preset: 'eevee_fast'`; keep the sun out of the saved `.blend`. `ba.render.contact_sheet` with `views` puts several angles in one image. Open the image. An asset nobody looked at is unverified.
5. Shut your session down: `ba --session <id>-<set> session.shutdown`. `ba daemon list` then shows none of yours.

The `.blend` Baku saves opens in the Blender app, for the owner to look at; agents do not run the Blender app. A `.py` script written for stock Blender does not run in Baku: rewrite it as `.js` when its asset next changes under Baku. Textures that come from a model bake in Baku (`ba bake.maps`, `ba.image.save`).

## Optimize every `.glb`

`gltf-transform` is run with `npx` and is not a project dependency:

```
npx --yes @gltf-transform/cli inspect in.glb
npx --yes @gltf-transform/cli optimize in.glb public/assets/<Set>/<asset>.glb --compress meshopt --texture-compress webp --texture-size 1024
```

Meshopt-compressed files need `MeshoptDecoder` set on the `GLTFLoader` (`three/addons/libs/meshopt_decoder.module.js`); that decoder ships inside three, so nothing loads from a CDN. Details and the Draco and KTX2 alternatives: `<packs>/threejs-skills/skills/threejs-asset-pipeline/SKILL.md`. Report each asset's `inspect` numbers: triangles, size in metres, textures and their sizes, file size.

## Check it in the game's units

Load the exported `.glb` in a throwaway Node script with `@gltf-transform/core`, or read `inspect`'s bounding box: size is the intended size in metres, and the origin is where the conventions put it. A model that is 100× too large was exported in centimetres.

## Audio

- Short effects: synthesize at runtime with the Web Audio API (oscillators, noise buffers, envelopes) in the feature that plays them, or render WAV from a script in `art-source/<Set>/` (Python with NumPy) and convert with `ffmpeg -i in.wav -c:a libvorbis -q:a 4 out.ogg` plus an `.mp3` for Safari.
- Check by reading the numbers: peak below 0 dBFS, no clipping, the expected length.
- Audio starts only after a user gesture: create or resume the `AudioContext` on the first tap or key.
- Music is a CC0 track with its licence recorded, or an `@owner` item.
