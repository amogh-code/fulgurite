// Works out what a law gives rise to, away from the page so the grains keep moving.
import { describe } from './law.js';
onmessage = e => postMessage({ id: e.data.id, at: describe(e.data.law) });
