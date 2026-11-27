import { json } from '../_lib.js';
// Informational fallback only. These are not live exchange rates or a financial offer.
export async function onRequestGet() { return json({ rates: { UAH: 1, USD: 41.5, EUR: 45.0 }, live: false, note: 'Indicative fallback values; configure a trusted rate provider before production.' }); }
