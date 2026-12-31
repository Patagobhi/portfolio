import { useStore } from '../systems/store.js';
import { SoundBars } from './Icons.jsx';

export default function SoundToggle({ compact = false }) {
  const sound = useStore((s) => s.sound), toggle = useStore((s) => s.toggleSound), label = `Sound ${sound ? 'on' : 'off'}`;
  return <button className={compact ? 'chip-button' : 'text-button'} onClick={toggle} aria-pressed={sound} aria-label={label} title={compact ? label : undefined}><SoundBars on={sound} />{!compact && <span>{label}</span>}</button>;
}
