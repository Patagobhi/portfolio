// What is drawn when. The graphics card skips every pixel that something nearer has covered already, so the near and solid things come first and the sky comes last.
// Buildings, people and machines are 0. See-through things are always drawn after all of these.
export const ORDER = { plants: 5, grass: 10, ground: 20, isles: 30, range: 40, sky: 50 };
/** Gives every mesh in a model its turn. */
export const turn = (o, n) => { o.traverse((m) => { if (m.isMesh) m.renderOrder = n; }); return o; };
