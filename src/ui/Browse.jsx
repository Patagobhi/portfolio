// For browsers that cannot run the 3D world: the same sections and the same panels, picked from one small screen.
import { useStore } from '../systems/store.js';
import { profile } from '../data/profile.js';
import { sections } from '../data/locations.js';
import { Glyph } from '../components/Icons.jsx';
import { Corners } from '../components/Shapes.jsx';
import Panel from './Panel.jsx';

export default function Browse() {
  const panel = useStore((s) => s.panel), open = useStore((s) => s.openPanel);
  return (
    <main className="browse">
      <Corners />
      <h1>{profile.first} <em>{profile.last}</em></h1><p>{profile.role}</p>
      <nav>{sections.map((l) => <button key={l.id} style={{ '--c': l.color }} onClick={() => open(l.panel)}><i><Glyph name={l.icon} size={38} /></i><b>{l.name}</b></button>)}</nav>
      {panel && <Panel backLabel="Close" />}
    </main>
  );
}
