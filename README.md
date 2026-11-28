# Bones

Bones is an interactive 3D human anatomy explorer built with React, Vite, TanStack Router, React Three Fiber, Three.js, Tailwind CSS, and Base UI.

The application combines real anatomical mesh data with schematic educational overlays. Users can orbit and inspect the model, search anatomical structures, select and isolate structures, hide and restore geometry, use X-ray mode, inspect attachments, follow a knee-focused learning tour, and test a schematic knee-flexion movement.

## Quick start

Use pnpm.

```bash
pnpm install
pnpm dev
```

Open the local URL printed by Vite.

Useful checks:

```bash
pnpm build
pnpm lint
```

There is no test runner yet.

## Project layout

```text
src/
├── features/anatomy/       Anatomy explorer UI, scene, data, state, and utilities
├── routes/                 TanStack Router file routes
├── components/ui/          shadcn and Base UI primitives
└── index.css               Tailwind design tokens and global styles

public/assets/anatomy/      Generated GLB meshes, manifests, and attribution
scripts/                    Anatomy asset conversion and compression pipeline
```

## Anatomy models and data attribution

This project uses adapted geometry from two open anatomical reference datasets. The detailed attribution file is also shipped with the application at `public/assets/anatomy/ATTRIBUTION.md`.

### BodyParts3D skeletal geometry

BodyParts3D, copyright The Database Center for Life Science, is licensed under Creative Commons Attribution 4.0 International.

- Dataset: <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html>
- License information: <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html>
- License terms: <https://creativecommons.org/licenses/by/4.0/>
- Source archive: `isa_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0
- Publication: Mitsuhashi et al. (2009), "BodyParts3D: 3D structure database for anatomical concepts", <https://doi.org/10.1093/nar/gkn613>

Adapted materials: coordinates were converted from millimeters and Z-up orientation into the application's normalized Y-up coordinate system. The model was uniformly scaled and centered, exported as glTF binary, grouped into application-level anatomical structures, and compressed with meshopt. Geometry topology and source structure identities are otherwise preserved.

### HuBMAP Human Reference Atlas knee soft tissues

Knee ligament and meniscus meshes are extracted from the HuBMAP Human Reference Atlas united Visible Human Male reference object, `3d-vh-m-united.glb` version 1.10. The reference geometry is licensed under Creative Commons Attribution 4.0 International. The underlying reference anatomy uses Visible Human Male data provided by the United States National Library of Medicine.

- Source library: <https://github.com/hubmapconsortium/ccf-3d-reference-object-library>
- License terms: <https://creativecommons.org/licenses/by/4.0/>
- Visible Human bibliography: Spitzer et al. (1996), <https://doi.org/10.1136/jamia.1996.96236280>; Ackerman (1998), <https://doi.org/10.1109/5.662875>

Adapted materials: left and right ACL, PCL, medial collateral, lateral collateral, patellar ligament, and meniscus meshes were extracted, exported as glTF binary, geometrically registered to the BodyParts3D skeleton, and compressed with meshopt.

## Accuracy and intended use

Bones is an educational prototype. It is not a medical device and is not intended for diagnosis, treatment, surgical planning, or clinical education without expert review.

The skeletal geometry is real BodyParts3D reference geometry. The knee ligaments and menisci are real HuBMAP reference geometry fitted onto the BodyParts3D skeleton with geometric transforms. That cross-dataset registration is not specimen-specific or clinically validated.

Other soft tissues, joint volumes, attachment markers, movement paths, and muscle or ligament behavior remain schematic prototype geometry. Knee flexion uses simplified rotational and deformation approximations, not validated biomechanics.

The upstream BodyParts3D project warns that some anatomical concepts are missing and some structures may contain errors. Treat the application as a technical and educational visualization prototype rather than an authoritative anatomical reference.

## Asset pipeline

The anatomy assets are generated rather than edited by hand:

- `scripts/build_bodyparts3d.py` converts BodyParts3D OBJ geometry into `public/assets/anatomy/bodyparts3d-skeleton.glb` and its manifest.
- `scripts/build_hra_ligaments.py` extracts and registers HuBMAP knee ligament and meniscus geometry into `public/assets/anatomy/hra-knee-ligaments.glb` and its manifest.
- `scripts/compress_glb_meshopt.mjs` applies lossy meshopt geometry compression.

The upstream BodyParts3D archive and HuBMAP source GLB are not committed. The generated web assets and their provenance manifests are committed so the application can run after installation.

Generated compressed GLBs are deployment artifacts. Do not use them as lossless source geometry.

## Runtime rendering notes

The viewer uses demand-based React Three Fiber rendering. It invalidates frames when camera, interaction, movement, or anatomy state changes. Real meshes use BVH-accelerated picking. Knee playback updates Three.js objects imperatively and synchronizes the movement interface at lower frequency.

## License

No application source-code license has been selected yet. The anatomical datasets remain governed by their own licenses and attribution requirements. If you reuse or redistribute the generated anatomy assets, preserve the attribution in `public/assets/anatomy/ATTRIBUTION.md` and review the upstream license terms.
