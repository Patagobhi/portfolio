// One entry per arcade machine, in machine order (left to right).
//   Descriptions, roles and tools marked (portfolio) were carried over from your earlier simants-arcade site.
//   play + playLabel: the main button. Empty = "coming soon", unless there is a `status`, which shows beside it.
//   contribution / technologies: leave empty and the panel says "to be added".
//   screenshots: put files in public/images/projects/ and list them, e.g. ['/images/projects/broadcast-1.webp']
//   video: an .mp4 path in public/, shown first and followed by the screenshots (poster: its picture until it plays), or a YouTube *embed* URL (https://www.youtube.com/embed/ID), shown alone
export const projects = [
  {
    // From its two LinkedIn devlogs: update 1 (activity-7477718543346618368) and update 2 (activity-7480206255999864832, the video)
    id: 'broadcast-404',
    title: 'Broadcast 404',
    kind: 'First-person psychological horror',
    description: 'A PS1-inspired psychological horror game set in KFAM 404, a late-night radio station. It is 11 PM and you are the only one on shift. Read the manager’s note, switch on the console, start the broadcast and answer the phone. Then the transmission dies, and you have to find out why.',
    contribution: 'Solo developer: gameplay programming, enemy AI, dialogue system, objective system and UI programming.',
    technologies: ['Unity', 'C#', 'Blender', 'FMOD'],
    screenshots: [1, 2, 3, 4, 5, 6].map((n) => `/images/projects/broadcast-404-${n}.webp`),
    video: '/video/broadcast-404.mp4', poster: '/images/projects/broadcast-404-video.webp',
    github: '',
    play: 'https://www.linkedin.com/posts/simant-pandit-634a13312_broadcast404-sologamedev-gamedevelopment-activity-7480206255999864832-LAcd', playLabel: 'Read the devlog', status: 'Development in Progress',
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
  {
    // From https://www.linkedin.com/posts/simant-pandit-634a13312_unity-unity3d-gamedevelopment-activity-7459339611845210113-kVo-  (the name is the Unity project's own)
    id: 'playable-piano',
    title: 'Playable Piano',
    kind: 'Game mechanics system',
    description: 'A first-person piano you can really play. You walk up to it, aim the crosshair at a key and press it: the key moves and its note sounds at once. MIDI support and autoplay are planned next.',
    contribution: 'The FPS character controller, crosshair interaction, key animations and real-time audio feedback for every key.',
    technologies: ['Unity', 'C#'],
    screenshots: [1, 2].map((n) => `/images/projects/playable-piano-${n}.webp`),
    video: '/video/playable-piano.mp4', poster: '/images/projects/playable-piano-video.webp',
    github: '',
    play: 'https://www.linkedin.com/posts/simant-pandit-634a13312_unity-unity3d-gamedevelopment-activity-7459339611845210113-kVo-', playLabel: 'See it on LinkedIn',
    color: '#4fe3c1',
  },
];
