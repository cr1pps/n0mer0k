# Front-facing vehicle artwork

The active catalog uses one transparent 512 × 512 WebP per model in
`../cars-front-v2/`. The PNGs here are the earlier set, kept for reference.

The filename stem is the model ID. When adding a vehicle, center the complete
silhouette within the middle 70% of the square's height. Leave the plate mount
blank. In `../../lib/carImages.ts` add its matching frontAnchors entry with
the crop center, plate center X and Y, plate width (all in percent of the
square), and rotation in degrees. Check both the thumbnail and the mounted
plate in the vehicle dialog. A missing file uses the legacy sprite and its
own coordinates from `carPlateAnchors.ts`.
