import { useStore } from '../systems/store.js';
import { SoundBars } from './Icons.jsx';

export default function SoundToggle() {
  const sound = useStore((s) => s.sound);
  const toggle = useStore((s) => s.toggleSound);
  return (
    <button className="corner-link" onClick={toggle} aria-pressed={sound}>
      <SoundBars on={sound} />
      <span>Sound {sound ? 'on' : 'off'}</span>
    </button>
  );
}
