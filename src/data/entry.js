// Shared by the entry artwork, the capture mode and the live camera so all three line up.
export const ENTRY = {
  art: true, // plates rendered from the Blender scene: tools/blender/03_render_plates.py
  aspect: 16 / 9,
  focalX: 0.66, // where the figure stands across the 16:9 plate
  fov: 42,
  camera: [0.4, 1.9, 21.5],
  target: [0.4, 5.2, 0],
  figure: [1.42, 0.34, 17.9],
};
