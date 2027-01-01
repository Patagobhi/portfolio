// The models of the world, in the order they matter.
export const FILES = ['character', 'plaza', 'flora', 'flowers', 'mountains', 'islands', 'studio', 'workshop', 'arcade', 'machines', 'lab', 'hall', 'tower', 'climb', 'wheel', 'reel', 'scooter'];
/** The pictures of the world. Small screens and slow machines get the `-s` ones. */
export const pictures = (small) => { const s = small ? '-s' : ''; return Object.fromEntries(Object.entries({ surfaces: s, leaf: '', 'workshop-light': s, 'workshop-sun': s, flower: s, clouds: s, sea: '', banks: '', ridge: s }).map(([k, v]) => [k, `/textures/${k}${v}.webp`])); };
