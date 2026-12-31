// Development only: lets browser checks read and drive the live game. main.jsx loads it behind import.meta.env.DEV.
import * as runtime from './runtime.js';
import { useStore } from './store.js';
import * as collision from './collision.js';
import { placeAt, travelTo } from './travel.js';
import { points, lab } from './interactions.js';

window.__sim = { ...runtime, store: useStore, ...collision, placeAt, travelTo, points, lab };
