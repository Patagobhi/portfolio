// One entry per arcade machine, in machine order (left to right).
//   Descriptions, roles and tools marked (portfolio) were carried over from your earlier simants-arcade site.
//   play + playLabel: the Play button. Empty = "coming soon", or the text in `status` if there is one.
//   contribution / technologies: leave empty and the panel says "to be added".
//   screenshots: put files in public/images/projects/ and list them, e.g. ['/images/projects/broadcast-1.webp']
//   video: a YouTube *embed* URL (https://www.youtube.com/embed/ID) or an .mp4 path in public/
export const projects = [
  {
    id: 'broadcast-404',
    title: 'Broadcast 404',
    kind: 'First-person horror',
    description: 'A PS1-inspired first-person horror game set inside a mysterious radio station. A standalone project.',
    contribution: 'Solo developer: gameplay programming, enemy AI, dialogue system, objective system and UI programming.',
    technologies: ['Unity', 'C#', 'Blender', 'FMOD'],
    screenshots: [],
    video: '',
    github: '',
    play: '', status: 'Still in development',
    color: '#ff5a3c',
  },
  {
    // From https://gdgsc.itch.io/orb-of-valor
    id: 'orb-of-valor',
    title: 'Orb of Valor',
    kind: '2.5D action platformer',
    description: 'You play Moe, an archaeologist whose dig wakes a sleeping alien and a strange artifact. The artifact throws you from a land of dinosaurs to a medieval palace and on to a ruined future. Made by college students at the GameDev Guild Students Club.',
    contribution: 'Gameplay programming for Level 3.',
    technologies: ['Unity', 'C#'],
    screenshots: ['/images/projects/orb-of-valor-1.webp'],
    video: '',
    github: '',
    play: 'https://gdgsc.itch.io/orb-of-valor', playLabel: 'Download on itch.io',
    color: '#ffc14d',
  },
  {
    // From https://www.roblox.com/games/134517865046979/Aura-Maxxers
    id: 'aura-maxxers',
    title: 'Aura Maxxers',
    kind: 'Roblox minigame hub',
    description: 'A minigame hub about online safety, positive connections and digital wellbeing. It has three games: Tyred Up (collaboration), Elemental Duels (positive connection) and Anti Scammer (avoiding online scams). You earn Aura Points and help build a better online community. Made for the Games for Change India x Roblox Game Jam at IIT Delhi.',
    contribution: 'Gameplay programming in Elemental Duels.',
    technologies: ['Roblox Studio', 'Lua'],
    screenshots: ['/images/projects/aura-maxxers-2.webp', '/images/projects/aura-maxxers-3.webp'],
    video: '',
    github: '',
    play: 'https://www.roblox.com/games/134517865046979/Aura-Maxxers', playLabel: 'Play on Roblox',
    color: '#e05cff',
  },
  {
    // From https://simantdev.itch.io/clueless
    id: 'clueless',
    title: 'Clueless',
    kind: '2D puzzle game',
    description: 'A top-down, grid-based puzzle game made for the Global Game Jam. You cross small levels by swapping magical masks. Each mask gives you one ability, and you can only wear one at a time. There is no combat and no time limit: think ahead, try things and restart as often as you like.',
    contribution: 'Gameplay programming, in a team of four with Vansh Saha, Sambhav Arora and Harshit Rana.',
    technologies: ['Unity', 'Aseprite'],
    screenshots: [1, 2, 3, 4, 5].map((n) => `/images/projects/clueless-${n}.webp`),
    video: '',
    github: '',
    play: 'https://simantdev.itch.io/clueless', playLabel: 'Play on itch.io',
    color: '#8fdc4a',
  },
  {
    // From https://www.linkedin.com/posts/simant-pandit-634a13312_gamedevelopment-unity-indiegame-activity-7393207568191410176-dlxJ
    id: 'lehenga-me-ak47',
    title: 'Lehenga Me AK47',
    kind: '2D action game for Android',
    description: 'A top-down shooter with four levels and an endless survival mode, where enemies grow stronger and spawn faster the longer you last. Three abilities keep you alive: Shockwave Pulse stuns enemies and pushes them back, Fire Dash leaves a burning trail, and Gravity Mine pulls them in before it explodes.',
    contribution: 'Design, coding and playtesting.',
    technologies: ['Unity', 'C#'],
    screenshots: [1, 2, 3, 4, 5, 6].map((n) => `/images/projects/lehenga-me-ak47-${n}.webp`),
    video: '',
    github: '',
    play: 'https://drive.google.com/file/d/1m6ZJFhMEZePsuG9MMUeigmkwwo2QLEfp/view?usp=sharing', playLabel: 'Download for Android',
    color: '#3aa0ff',
  },
];
