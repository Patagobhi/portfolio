// For browsers that cannot run the 3D world: the same sections and the same panels, picked from one small screen.
import { useStore } from '../systems/store.js';
import { profile } from '../data/profile.js';
import { projects } from '../data/projects.js';
import { achievements } from '../data/achievements.js';
import { locations, REEL_SPOT } from '../data/locations.js';
import { Glyph } from '../components/Icons.jsx';
import Panel from './Panel.jsx';

const first = { plaza: { type: 'about' }, studio: { type: 'skills' }, arcade: { type: 'project', id: projects[0].id }, hall: { type: 'achievement', id: achievements[0].id }, tower: { type: 'contact' }, reel: { type: 'reel' } };
const sections = [...locations.filter((l) => first[l.id]), { ...REEL_SPOT, id: 'reel', icon: 'reel' }];
export default function Browse() {
  const panel = useStore((s) => s.panel), open = useStore((s) => s.openPanel);
  return (
    <main className="browse">
      <h1>{profile.name}</h1><p>{profile.role}</p>
      <div>{sections.map((l) => <button key={l.id} style={{ '--c': l.color }} onClick={() => open(first[l.id])}><i><Glyph name={l.icon} size={26} /></i><b>{l.name}</b></button>)}</div>
      {panel && <Panel backLabel="Close" />}
    </main>
  );
}
