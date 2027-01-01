# Art from Baku

For tasks whose `Art tool:` is `baku`. `blender.md` is the same loop through stock Blender. Baku is headless Blender driven by the `ba` CLI (on PATH); these steps were proven with Blender 5.3. Load the `baku` skill before your first call; it is the reference for every command used here, and `ba describe <command>` gives parameters. Baku runs no Python: scripts are JavaScript with bpy's names (`D` is `bpy.data`, `C` is `bpy.context`), and `bpy.ops` calls take one object of arguments.

Each task uses its own session, named after the task (`ba --session <id>-<set>`, for example `t7-props`), so parallel art tasks never share a scene. Proven path (2026-12-28, Unity 6000.7.0f1): a scripted mesh exported to FBX as below imports at the modelled size in metres with scale `(1, 1, 1)`.

## The loop

1. Write a script `ArtSource/<Set>/<asset>.js` that builds the asset from an empty scene. The script is the source of truth; rerunning it reproduces the asset. Start it like this:
   ```js
   const wt = params.wt;                                  // absolute worktree path
   await ba.session.reset({width: 1024, height: 1024});
   for (const o of Array.from(D.objects)) D.objects.remove(o);
   ```
2. Run it from the worktree. Every path a `ba` command takes is absolute, so build them from `wt`:
   ```
   ba --session <id>-<set> script ArtSource/<Set>/<asset>.js --root $WT --params '{"wt":"'$WT'"}'
   ```
   A failed run exits non-zero and rolls the scene back: fix the script and run it again before doing anything else.
3. Save, then export, at the end of the script. FBX covers static, rigged and animated meshes, so one path covers all. Baku's FBX export has no axis or scale options; setting the scene to centimetre units for that one call is what makes Unity read scale 1:
   ```js
   await ba.session.save({path: `${wt}/ArtSource/<Set>/<Asset>.blend`});
   const units = C.scene.unit_settings;
   units.scale_length = 0.01;
   await ba.asset.export({path: `${wt}/Assets/Art/<Set>/<Asset>.fbx`, objects: ['<Asset>']});
   units.scale_length = 1;                                // after the save, so the .blend stays in metres
   const glb = await ba.export.glb({path: `${wt}/ArtSource/<Set>/<Asset>.glb`, objects: ['<Asset>']});
   return {triangles: glb.triangles, size_yup: glb.bounds_yup.size, min_yup: glb.bounds_yup.min};
   ```
   The GLB is only there to measure: its result gives triangles, size in metres (Y-up) and where the origin sits. Delete it before you commit. Pass `apply_modifiers: false` to `asset.export` for a mesh with shape keys.
4. Import in your Editor, set the two importer options, then read back the result:
   ```
   unity command script eval 'UnityEditor.AssetDatabase.Refresh(); var imp = (UnityEditor.ModelImporter)UnityEditor.AssetImporter.GetAtPath("Assets/Art/<Set>/<Asset>.fbx"); imp.useFileScale = false; imp.bakeAxisConversion = true; imp.SaveAndReimport(); var go = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Art/<Set>/<Asset>.fbx"); var mf = go.GetComponentInChildren<MeshFilter>(); return "tris=" + mf.sharedMesh.triangles.Length/3 + " size=" + mf.sharedMesh.bounds.size + " scale=" + mf.transform.lossyScale;'
   ```
   Done when size is the intended size in metres and scale is `(1, 1, 1)`. Scale 100, or a size 100 times too small, means `scale_length` or `useFileScale` was missed. The model root carries a 90° X rotation, as it did from stock Blender; Blender's front (−Y) faces Unity's −Z.
5. Look at it, from the script or a second one. No camera is needed:
   ```js
   await ba.render.frame({path: `${wt}/<preview>.png`, preset: 'workbench', attach: 'none',
     view: {location: [2.2, -2.8, 1.8], target: [0, 0, 0.5], lens: 50}});
   ```
   `workbench` shows form in grey and needs no lights. To judge colour, add a sun and use `preset: 'eevee_fast'`; keep the sun out of the saved `.blend`. `ba.render.contact_sheet` with `views` puts several angles in one image. Or place the asset in a scratch scene and take a rung-4 capture. Open the image. An asset nobody looked at is unverified.
6. Shut your session down: `ba --session <id>-<set> session.shutdown`. `ba daemon list` then shows none of yours.

## Conventions

- Metres, +Z up in Baku, origin at the base centre of props and at the feet of characters, transforms applied.
- Names: `PascalCase` objects, materials `<Asset>_<Part>`. One material per visual surface type; prefer vertex colour or one shared palette texture across a set, so the set batches.
- Budgets are in `mobile-gates.md`. Give each asset two LODs when it has more than about 1,000 triangles (`Asset_LOD0`, `Asset_LOD1`, roughly half the triangles each step); Unity builds the LOD group from those names.
- `.blend`, `.fbx` and textures are LFS-tracked by the template; commit the script, the `.blend`, the export and every `.meta`.
- The `.blend` Baku saves opens in the Blender app, for the owner to look at. Agents do not run the Blender app.
- A `.py` script written for stock Blender does not run in Baku: rewrite it as `.js` when its asset next changes under Baku.

## Textures and audio without spend

- Textures that come from a model (normal, AO, colour, ID maps) bake in Baku: `ba bake.maps --low <Low> --high <High> --directory <abs dir> --maps '["normal","ao"]'`, and `ba.image.save` writes an image data-block.
- Procedural textures that need no model: draw them in Python (Pillow, NumPy) from a script kept in `ArtSource/`.
- Sound effects: synthesise with NumPy and write WAV from a script kept in `ArtSource/Audio/`. Listen-check by reading the waveform numbers (peak below 0 dBFS, no clipping, expected length).
- Rigs and animation clips: build the armature, weights and actions in the asset's Baku script (`references/animation.md` in the `baku` skill covers actions and keys). The recipe in `<unity-skills>/unity-ai/sequences/creature-rig-and-animate.md` is written in Blender Python and will not run as written; use it for the bone layout and translate the calls.
