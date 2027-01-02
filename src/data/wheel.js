// The Sunset Wheel's measurements, shared by the model and the ride. Metres, in the wheel's own space; it turns about z.
export const WHEEL = {
  n: 10, R: 7.6, rim: 0.74, // cabins, radius, half the distance between the two rims
  hub: 10.47, deck: 0.62,   // axle height and boarding deck height
  paint: ['#d2483f', '#e8a23c', '#2a93a0', '#8a3f86', '#3f9a68'], // the cabins' colours, in turn
  primer: '#b4b4b4',         // what the one cabin in the model wears where each gets its own colour
  floor: -2.25,             // cabin floor below its pivot: level with the deck at the bottom (hub - R + floor = deck)
  turn: 52,                 // seconds for one full turn
};
