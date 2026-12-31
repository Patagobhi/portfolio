// The Sunset Wheel's measurements, shared by the model and the ride. Metres, in the wheel's own space; it turns about z.
export const WHEEL = {
  n: 10, R: 7.6, rim: 0.74, // cabins, radius, half the distance between the two rims
  hub: 10.47, deck: 0.62,   // axle height and boarding deck height
  floor: -2.25,             // cabin floor below its pivot: level with the deck at the bottom (hub - R + floor = deck)
  turn: 52,                 // seconds for one full turn
};
