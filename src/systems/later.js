// Rooms nobody can see into from outside. The world opens without them and fetches them while you walk around:
// until they are in, the workshop hides behind its warm windows, and the hall and the tower behind doors that wait.
import { create } from 'zustand';

/** The model files of each late room, in the order they are fetched. */
export const LATER = { studio: 'workshop', hall: 'hall-in', tower: 'tower-in' };
/** coming -> here (unpacked) -> in (part of the scene, not shown yet) -> ready. `lost` when the download failed: the door asks again. */
export const useRooms = create(() => Object.fromEntries(Object.keys(LATER).map((id) => [id, 'coming'])));
export const later = { fetch: () => {}, cached: false }; // how to ask for a room again (set by scenes/assets.js); whether the title screen had time to fetch them all
export const roomReady = (id) => !(id in LATER) || useRooms.getState()[id] === 'ready';
/** Settles once a room has reached a state. */
export const reached = (id, state) => new Promise((done) => { if (useRooms.getState()[id] === state) return done(); const stop = useRooms.subscribe((s) => { if (s[id] === state) { stop(); done(); } }); });
