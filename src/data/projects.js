// One entry per arcade machine, in machine order (left to right).
//   Descriptions, roles and tools marked (portfolio) were carried over from your earlier simants-arcade site.
//   play + playLabel: the Play button. Empty = "coming soon".
//   contribution / technologies: leave empty and the panel says "to be added".
//   screenshots: put files in public/images/projects/ and list them, e.g. ['/images/projects/broadcast-1.webp']
//   video: a YouTube *embed* URL (https://www.youtube.com/embed/ID) or an .mp4 path in public/
export const projects = [
  {
    id: 'broadcast-404',
    title: 'Broadcast 404',
    kind: 'First-person horror',
    description: 'A PS1-inspired first-person horror game set inside a mysterious radio station.',
    contribution: 'Solo developer: gameplay programming, enemy AI, dialogue system, objective system and UI programming.',
    technologies: ['Unity', 'C#', 'Blender', 'FMOD'],
    screenshots: [],
    video: '',
    github: '',
    play: '',
    color: '#ff5a3c',
  },
  {
    id: 'orb-of-valor',
    title: 'Orb of Valor',
    kind: '2.5D game',
    description: 'A 2.5D action adventure made as a team project with the GameDev Guild Students Club.',
    contribution: 'Gameplay programming.',
    technologies: ['Unity', 'C#'],
    screenshots: [],
    video: '',
    github: '',
    play: '',
    color: '#ffc14d',
  },
  {
    id: 'aura-maxxers',
    title: 'Aura Maxxers',
    kind: 'Game jam collection',
    description: 'A collection of three mini-games and side quests created during a game jam.',
    contribution: 'Gameplay programming, as part of a game jam team.',
    technologies: ['Roblox Studio', 'Lua'],
    screenshots: ['/images/projects/aura-maxxers-1.webp'],
    video: '',
    github: '',
    play: 'https://www.roblox.com/games/134517865046979/Aura-Maxxers', playLabel: 'Play on Roblox',
    color: '#e05cff',
  },
  {
    // Everything here comes from https://simantdev.itch.io/clueless. Add your own role to "contribution".
    id: 'clueless',
    title: 'Clueless',
    kind: '2D puzzle game',
    description: 'A top-down, grid-based puzzle game made for the Global Game Jam. You cross small levels by swapping magical masks. Each mask gives you one ability, and you can only wear one at a time. There is no combat and no time limit: think ahead, try things and restart as often as you like.',
    contribution: 'Made in a team of four, with MickeyDev, ThatHumanGuy and Yuriold55.',
    technologies: ['Unity', 'Aseprite'],
    screenshots: [1, 2, 3, 4, 5].map((n) => `/images/projects/clueless-${n}.webp`),
    video: '',
    github: '',
    play: 'https://simantdev.itch.io/clueless', playLabel: 'Play on itch.io',
    color: '#8fdc4a',
  },
];
