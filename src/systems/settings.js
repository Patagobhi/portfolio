// Player preferences, remembered between visits. Read them anywhere with settings(); React components use useSettings.
import { create } from 'zustand';

const KEY = 'simant.settings', defaults = { quality: 'auto', fit: null, look: 1, invert: false, calm: null, scooterKey: 'KeyR', blur: true, muted: false, music: 0.7, world: 0.8, lean: false }; // calm: null = follow the device; lean: skip the optional effects; fit: the level Auto learned by measuring this device
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)) ?? {}; return Object.fromEntries(Object.keys(defaults).map((k) => [k, v[k] ?? defaults[k]])); } catch { return { ...defaults }; } };
const media = matchMedia('(prefers-reduced-motion: reduce)');

export const useSettings = create((set, get) => ({
  ...load(),
  change: (next) => { set(next); try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.keys(defaults).map((k) => [k, get()[k]])))); } catch { /* private mode: keep it for this visit */ } mark(); },
}));
export const settings = () => useSettings.getState();
/** True when motion should be kept to a minimum, by device preference or by choice. */
export const calm = () => settings().calm ?? media.matches;
const mark = () => document.documentElement.classList.toggle('calm', calm());
mark(); media.addEventListener('change', mark);

export const keyName = (code) => code.replace(/^(Key|Digit)/, '').replace(/^Arrow/, '').replace(/(Left|Right)$/, '') || code;
