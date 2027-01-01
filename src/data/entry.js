// The opening shot. The still behind the portal and the live camera share this pose, so one dissolves into the other.
export const ENTRY = { fov: 46, camera: [0.6, 4.4, 18.6], target: [0.3, 3.3, 0], drop: [0.35, 9, 6.4] };

/** The still is 16:9 and fills the screen like a photograph, so a wider screen shows less of its height. The live camera starts with that same view. */
export const entryFov = (aspect) => (aspect > 16 / 9 ? (Math.atan((Math.tan((ENTRY.fov * Math.PI) / 360) * 16) / 9 / aspect) * 360) / Math.PI : ENTRY.fov);

// How the objects on the entry screen answer the pointer.
export const HOVER = {
  distance: 3,   // pixels: how close the pointer must be to the visible object itself. 0 = exactly on it. Raise it to make hovering easier.
  release: 5,    // extra pixels before it lets go again, so an edge never flickers
  scale: 0.06,   // how much it grows (0.06 = 6%)
  tilt: 0.26,    // how far it leans toward the pointer, in radians
  light: 0.14,   // the soft light on the object under the pointer
};
