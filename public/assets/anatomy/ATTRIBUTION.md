# Anatomy data attribution

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/
- Source geometry: `isa_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0
- Publication: Mitsuhashi et al. (2009), BodyParts3D: 3D structure database for anatomical concepts. https://doi.org/10.1093/nar/gkn613

Adaptations: coordinates converted from millimeters/Z-up into the viewer's normalized Y-up coordinate system, uniformly scaled and centered for the application viewport, exported as glTF binary, and grouped into application-level anatomical structures. Geometry topology and source structure identities are otherwise preserved.

BodyParts3D represents an adult male reference anatomy based on TARO MRI and anatomical illustration refinements. It is not a complete model of every possible human anatomical structure or variation. The upstream project warns that some concepts are missing or may contain errors. This viewer integration is educational prototype software and is not a clinical tool.

## HuBMAP Human Reference Atlas knee soft tissues

Knee ligament and meniscus meshes are extracted from the HuBMAP Human Reference Atlas united Visible Human Male reference object (`3d-vh-m-united.glb`, v1.10), licensed under CC BY 4.0. The underlying reference anatomy was created using Visible Human Male data provided by the National Library of Medicine.

- License: https://creativecommons.org/licenses/by/4.0/
- Source library: https://github.com/hubmapconsortium/ccf-3d-reference-object-library
- Visible Human bibliography: Spitzer et al. (1996), https://doi.org/10.1136/jamia.1996.96236280; Ackerman (1998), https://doi.org/10.1109/5.662875

Adaptations: ACL, PCL, medial collateral, lateral collateral, patellar ligament, and meniscus meshes were extracted, exported as glTF binary, and geometrically registered to the BodyParts3D skeleton with a uniform-scale long-axis transform. This is reference anatomy fitted across datasets, not specimen-specific or clinically validated registration.

## Universiti Malaya lower-extremity MRI soft tissues

Achilles tendon, quadriceps tendon, patellar ligament, anterior cruciate ligament, posterior cruciate ligament, medial collateral ligament, and lateral collateral ligament meshes are derived from the Universiti Malaya lower-extremity MRI segmentation dataset, licensed under CC0 1.0 Universal.

- Dataset: https://doi.org/10.22452/RD/5T6TZ7
- License: https://creativecommons.org/publicdomain/zero/1.0/
- Source files: right-lower-limb binary STL segmentations from the dataset's `Final Model STL files` archive

Although CC0 does not legally require attribution, this provenance is retained so the origin and processing of the anatomy remain auditable.

Adaptations: selected STL structures were extracted, duplicate STL vertices were welded, segmentation stair-stepping was reduced with Taubin smoothing, units and axes were converted into the viewer's normalized coordinate system, geometry was geometrically registered against the BodyParts3D femur/tibia and locally adjusted at the calcaneus for the Achilles tendon, texture coordinates for procedural fiber shading were generated, right-sided anatomy was mirrored to create left-sided geometry, meshes were exported as glTF binary, and meshopt compression was applied. These adaptations are educational visual approximations and are not specimen-specific or clinically validated registrations.

<!-- /um-lower-limb-attribution -->

## BodyParts3D muscles and upper/posterior tendon extractions

Deltoid, pectoralis major, trapezius, serratus anterior, external oblique, erector spinae, sternocleidomastoid, biceps brachii, triceps brachii, forearm flexor/extensor groups, rotator cuff, gluteal, hip adductor, quadriceps, hamstring, gastrocnemius, soleus, and tibialis anterior meshes, together with selected long-head biceps, rotator-cuff, and distal hamstring tendon continuations, are extracted from BodyParts3D 4.0 (`isa_BP3D_4.0_obj_99.zip`), licensed under CC BY 4.0 by The Database Center for Life Science.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/

Adaptations: muscle and myotendinous geometry was transformed with the same normalization as the BodyParts3D skeleton, duplicate source vertices were welded, geometry was split into muscle and tendon portions with exact triangle-plane clipping and closed caps, clipped laterally for rotator-cuff insertions, distally tapered for quadriceps convergence into the Universiti Malaya quadriceps tendon, assigned fiber-aligned texture coordinates for procedural shading, exported as glTF binary, simplified to at most 6,000 triangles per high-resolution mesh, and meshopt-compressed. The quadriceps taper and cross-dataset tendon continuity are educational visual adaptations, not clinically validated anatomy.

<!-- /bodyparts3d-muscle-attribution -->

## BodyParts3D vascular system extractions

Aorta, vena cava, subclavian, axillary, brachial, radial, ulnar, iliac, femoral, and popliteal artery meshes, together with subclavian, brachial, iliac, and femoral vein meshes, are extracted from BodyParts3D 4.0 (`isa_BP3D_4.0_obj_99.zip`), licensed under CC BY 4.0 by The Database Center for Life Science.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/

Adaptations: vascular geometry was transformed with the same normalization as the BodyParts3D skeleton, duplicate source vertices were welded, normals were recomputed, meshes were exported as glTF binary, simplified to at most 4,000 triangles per mesh, and meshopt-compressed. Vessel paths are educational visual representations, not clinically validated anatomy.

<!-- /bodyparts3d-vessel-attribution -->
