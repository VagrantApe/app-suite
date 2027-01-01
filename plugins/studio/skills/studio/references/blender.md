# Art from Blender

For tasks whose `Art tool:` is `blender`, the default. `baku.md` is the same loop through Baku.

On a Mac, Blender is at `/Applications/Blender.app/Contents/MacOS/Blender` and is not on PATH; elsewhere use `blender`. These steps were proven with Blender 5.2. It runs in the background, one process per task, so parallel art tasks never share state. Proven path: a scripted mesh exported to FBX imported at 1 m scale with identity rotation.

## The loop

1. Write a script `ArtSource/<Set>/<asset>.py` that builds the asset from an empty scene. The script is the source of truth; rerunning it reproduces the asset.
2. Run it:
   ```
   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python ArtSource/<Set>/<asset>.py -- <abs .blend out> <abs .fbx out>
   ```
   Start the script with `bpy.ops.wm.read_factory_settings(use_empty=True)`, read arguments after `--`, save the `.blend` into `ArtSource/<Set>/`, export into `Assets/Art/<Set>/`, and print the triangle count.
3. Export settings (FBX for anything rigged or animated, and for static meshes too, so one path covers all):
   ```python
   bpy.ops.export_scene.fbx(filepath=out_fbx, use_selection=False, apply_unit_scale=True,
       apply_scale_options="FBX_SCALE_UNITS", axis_forward="-Z", axis_up="Y",
       use_mesh_modifiers=True, bake_space_transform=False, object_types={"MESH", "ARMATURE"})
   ```
4. Import and fix the axis in your Editor, then read back the result:
   ```
   unity command script eval 'UnityEditor.AssetDatabase.Refresh(); var imp = (UnityEditor.ModelImporter)UnityEditor.AssetImporter.GetAtPath("Assets/Art/<Set>/<Asset>.fbx"); imp.bakeAxisConversion = true; imp.SaveAndReimport(); var go = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Art/<Set>/<Asset>.fbx"); var mf = go.GetComponentInChildren<MeshFilter>(); return "tris=" + mf.sharedMesh.triangles.Length/3 + " size=" + mf.sharedMesh.bounds.size + " scale=" + mf.transform.lossyScale;'
   ```
   Done when size is the intended size in metres and scale is `(1, 1, 1)`.
5. Look at it: render a preview from Blender (`bpy.ops.render.render(write_still=True)` with a camera and a sun, Eevee) or place it in a scratch scene and take a rung-4 capture. Open the image. An asset nobody looked at is unverified.

## Conventions

- Metres, +Z up in Blender, origin at the base centre of props and at the feet of characters, transforms applied.
- Names: `PascalCase` objects, materials `<Asset>_<Part>`. One material per visual surface type; prefer vertex colour or one shared palette texture across a set, so the set batches.
- Budgets are in `mobile-gates.md`. Give each asset two LODs when it has more than about 1,000 triangles (`Asset_LOD0`, `Asset_LOD1`, roughly half the triangles each step); Unity builds the LOD group from those names.
- "Apply Transform" in the FBX exporter stays off: it breaks skinning and blend shapes.
- `.blend`, `.fbx` and textures are LFS-tracked by the template; commit the script, the `.blend`, the export and every `.meta`.

## Textures and audio without spend

- Textures: bake from Blender, or draw procedurally in Python (Pillow, NumPy) from a script kept in `ArtSource/`.
- Sound effects: synthesise with NumPy and write WAV from a script kept in `ArtSource/Audio/`. Listen-check by reading the waveform numbers (peak below 0 dBFS, no clipping, expected length).
- Rigs and animation clips: `<unity-skills>/unity-ai/sequences/creature-rig-and-animate.md` has a Blender recipe; its `blender --version` check needs the full path above.
