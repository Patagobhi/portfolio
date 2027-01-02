// The Sunset Wheel's measurements, shared by the model and the ride. Metres, in the wheel's own space; it turns about z.
export const WHEEL = {
  n: 10, R: 7.6, rim: 0.74, // cabins, radius, half the distance between the two rims
  hub: 10.47, deck: 0.62,   // axle height and boarding deck height
  paint: ['#d2483f', '#e8a23c', '#2a93a0', '#8a3f86', '#3f9a68'], // the cabins' colours, in turn
  primer: '#b4b4b4',         // what the one cabin in the model wears where each gets its own colour
  floor: -2.25,             // cabin floor below its pivot: level with the deck at the bottom (hub - R + floor = deck)
  seat: -0.1,               // where he sits on the bench, forward of the cabin's middle: his backpack needs the rest
  bar: { x: 0.19, y: 0.6, z: 0.22, r: 0.03 }, // the lap bar above the cabin floor, and where each hand holds it; the Sit clip (tools/blender/12_hero_rig.py) is made for these numbers
  turn: 52,                 // seconds for one full turn
};
