// Built from config.js. Edit the URLs there.
import { asset } from '../systems/asset.js';
import { EMAIL, GITHUB_URL, ITCH_IO_URL, LINKEDIN_URL, RESUME_URL, YOUTUBE_URL } from './config.js';

export const links = [
  { id: 'itch', label: 'itch.io', url: ITCH_IO_URL, note: 'Playable builds' },
  { id: 'email', label: 'Email', url: EMAIL && `mailto:${EMAIL}`, note: EMAIL || 'Say hello' },
  { id: 'linkedin', label: 'LinkedIn', url: LINKEDIN_URL, note: 'Work history and messages' },
  { id: 'github', label: 'GitHub', url: GITHUB_URL, note: 'Source code' },
  { id: 'youtube', label: 'YouTube', url: YOUTUBE_URL, note: 'Gameplay videos' },
  { id: 'resume', label: 'Resume', url: asset(RESUME_URL), note: 'PDF' },
];
export const linkById = Object.fromEntries(links.map((l) => [l.id, l]));
