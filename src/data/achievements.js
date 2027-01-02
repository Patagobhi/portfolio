// Objects in the Achievement Hall. Only supplied facts are stated; add more in `detail`.
// Optional: `photos` [[file, what it shows], …] from public/images/achievements/ (landscape 16:9; add `tall: true` for an upright one), and `link` [address, button text].
export const achievements = [
  { id: 'gamedev-guild', title: 'GameDev Guild Students Club', kind: 'Leadership', summary: 'Chair of GDGSC for the academic year 2026–27, at the University School of Artificial Intelligence, Robotics and Digital Technologies, GGSIPU EDC.', detail: 'I lead a community of students who want to make games. We have conducted events, including our two-day game jam GameForge ’26, and held workshops. I also help students understand game development, from shaping a first idea to finishing a playable build and sharing it with others.' },
  { id: 'gameforge', title: 'GameForge ’26', kind: 'Event', summary: 'Organised GDGSC’s two-day game jam at Elysian 2026, featuring the theme “Loop” and surprise twist “Decay”.',
    detail: 'Led event planning, participant coordination, logistics and on-ground execution, bringing together aspiring game developers to create and showcase innovative games within a limited development window.',
    photos: [
      ['/images/achievements/gameforge-5.webp', 'Six participants with a trophy, medals and certificates'],
      ['/images/achievements/gameforge-1.webp', 'The handmade Game Forge wall, covered in paper confetti'],
      ['/images/achievements/gameforge-3.webp', 'People at one table trying out games on their laptops'],
      ['/images/achievements/gameforge-2.webp', 'A team talking through their game around a laptop'],
      ['/images/achievements/gameforge-4.webp', 'Guests on the stage at Guru Gobind Singh Indraprastha University'],
    ],
    link: ['https://www.linkedin.com/posts/game-dev-guild-students-club_gameforge26-gdgsc-elysian26-activity-7526608578883997696-uwxN', 'See the post'] },
  { id: 'gdai', title: 'GDAI Student Ambassador Program', kind: 'Program', summary: 'Student ambassador, Game Developer Association of India', detail: '', tall: true,
    photos: [['/images/achievements/gdai-certificate.webp', 'Certificate of Selection: Simant Pandit, GDAI Student Ambassador, academic year 2026–27']],
    link: ['/images/achievements/gdai-certificate.webp', 'View certificate'] },
  { id: 'game-jams', title: 'Games for Change India × Roblox', kind: 'Game jam', summary: 'Took part in the Games for Change India × Roblox Game Jam at IIT Delhi and built Aura Maxxers with Team 4 Teen.',
    detail: 'Our first time developing on Roblox: three minigames in one experience, scripted in Lua and taken from idea to polished game within a short timeframe. Made with Sambhav Arora, Vansh Saha, Harshit Rana and Shubham Singh.',
    photos: [
      ['/images/achievements/roblox-jam-1.webp', 'The team of five in front of the Indian Institute of Technology Delhi sign'],
      ['/images/achievements/roblox-jam-2.webp', 'The team building the game on their laptops'],
      ['/images/achievements/roblox-jam-3.webp', 'The team’s certificates and name badges from the jam'],
      ['/images/achievements/roblox-jam-4.webp', 'The stage before the jam, with the Roblox Game Jam banner'],
      ['/images/achievements/roblox-jam-5.webp', 'The world of Aura Maxxers at night, with a temple and cherry trees'],
    ],
    link: ['https://www.linkedin.com/posts/simant-pandit-634a13312_i-had-the-opportunity-to-participate-in-the-ugcPost-7443994518594621440-bvwR/', 'See the post'] },
  { id: 'global-game-jam', title: 'Global Game Jam ’26', kind: 'Award', summary: '2nd Runner-Up at the 48-hour Global Game Jam 2026, hosted at Unitedworld Institute of Design, NCR.',
    detail: 'With Harshit Rana, Vansh Saha and Sambhav Arora, I built Clueless: a 2D top-down puzzle game in Unity on the theme “Mask”, taken from concept to a fully playable build in 48 hours.',
    photos: [
      ['/images/achievements/global-game-jam-1.webp', 'The team of four holding their certificates'],
      ['/images/achievements/global-game-jam-3.webp', 'The team working on their laptops during the jam'],
      ['/images/achievements/global-game-jam-4.webp', 'The courtyard at the opening, under Global Game Jam 26 banners'],
      ['/images/achievements/global-game-jam-5.webp', 'The title screen of Clueless'],
    ],
    link: ['https://www.linkedin.com/posts/simant-pandit-634a13312_globalgamejam2026-gamedevelopment-gamejam-activity-7424541019888857088-2Vcg', 'See the post'] },
];
