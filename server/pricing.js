import { config } from './config.js';

// Gleiche Logik wie im Frontend: Startzeit und Dauer in halben Stunden.
// start: 0..47 (00:00 … 23:30), dur: 4..24 (2 … 12 Stunden)
export function hm(slots) {
  const m = (((slots % 48) + 48) % 48) * 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function calcPrice(start, dur) {
  const { rate, nightAdd, nightFrom, nightTo, vat } = config.pricing;
  let night = 0;
  for (let i = 0; i < dur; i++) {
    const h = ((start + i) % 48) / 2;
    if (h >= nightFrom || h < nightTo) night += 0.5;
  }
  const hours = dur / 2;
  const net = hours * rate + night * nightAdd;
  return {
    hours,
    nightHours: night,
    net: Math.round(net * 100) / 100,
    gross: Math.round(net * (1 + vat) * 100) / 100,
    startTime: hm(start),
    endTime: hm(start + dur),
    nextDay: start + dur > 48,
  };
}
