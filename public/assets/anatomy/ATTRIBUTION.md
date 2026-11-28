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
