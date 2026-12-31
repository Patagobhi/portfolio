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
    id: 'modi-surf',
    title: 'Modi Surf',
    kind: 'Surfing game',
    description: 'A surfing-themed game project.',
    contribution: '',
    technologies: [],
    screenshots: [],
    video: '',
    github: '',
    play: '',
    color: '#3fe0e6',
  },
];
