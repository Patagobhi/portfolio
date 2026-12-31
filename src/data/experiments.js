// Prototype Laboratory exhibits. `system` is what the exhibit demonstrates.
export const experiments = [
  { id: 'platform', title: 'Moving platform', system: 'Player movement', text: 'Step on. The controller inherits the platform’s velocity, so you ride it without sliding, and keep that momentum when you jump off.' },
  { id: 'switch', title: 'Switch and machine', system: 'Interaction systems', text: 'Pull the lever with E. It fires one event; the gearbox, lamps and lift each listen for it and react on their own.' },
  { id: 'sentry', title: 'Sentry', system: 'Enemy AI', text: 'A three-state machine: patrol, chase, return. The cone on the floor is its real field of view. Walk into it, then break line of sight.' },
  { id: 'balls', title: 'Physics pit', system: 'Physics', text: 'Run through the balls. Gravity, bounce, friction and ball-to-ball impulses are solved by about a hundred lines of code.' },
];
