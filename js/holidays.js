// Festività italiane e calcolo della Pasqua. Funzioni pure, nessun accesso al DOM.

const p2 = (n) => String(n).padStart(2, '0');
const isoDa = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;

/** Festività a data fissa: [mese, giorno, nome, anno da cui vale] */
const FESTE_FISSE = [
  [1, 1, 'Capodanno', 0],
  [1, 6, 'Epifania', 0],
  [4, 25, 'Liberazione', 0],
  [5, 1, 'Festa del Lavoro', 0],
  [6, 2, 'Festa della Repubblica', 0],
  [8, 15, 'Ferragosto', 0],
  [10, 4, 'San Francesco', 2026], // Legge 151/2025: festa nazionale dal 2026
  [11, 1, 'Ognissanti', 0],
  [12, 8, 'Immacolata', 0],
  [12, 25, 'Natale', 0],
  [12, 26, 'Santo Stefano', 0],
];

/**
 * Domenica di Pasqua (calendario gregoriano), algoritmo di Meeus/Jones/Butcher.
 * @returns {{mese:number, giorno:number}}
 */
export function pasqua(y) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mese = Math.floor((h + l - 7 * m + 114) / 31);
  const giorno = ((h + l - 7 * m + 114) % 31) + 1;
  return { mese, giorno };
}

const cache = new Map();

/**
 * Mappa ISO -> nome della festa per l'anno indicato.
 * @param {number} y
 * @param {{giorno:number, mese:number, nome?:string}|null} patrono
 */
export function festivitaAnno(y, patrono = null) {
  const chiave = `${y}|${patrono ? `${patrono.giorno}-${patrono.mese}-${patrono.nome || ''}` : ''}`;
  if (cache.has(chiave)) return cache.get(chiave);

  const mappa = new Map();
  for (const [m, d, nome, dal] of FESTE_FISSE) {
    if (y >= dal) mappa.set(isoDa(y, m, d), nome);
  }
  const p = pasqua(y);
  mappa.set(isoDa(y, p.mese, p.giorno), 'Pasqua');
  const lun = new Date(Date.UTC(y, p.mese - 1, p.giorno + 1));
  mappa.set(isoDa(y, lun.getUTCMonth() + 1, lun.getUTCDate()), 'Pasquetta');

  if (patrono && patrono.giorno && patrono.mese) {
    const k = isoDa(y, patrono.mese, patrono.giorno);
    const ultimo = new Date(Date.UTC(y, patrono.mese, 0)).getUTCDate();
    if (patrono.giorno <= ultimo && !mappa.has(k)) {
      mappa.set(k, (patrono.nome || '').trim() || 'Santo Patrono');
    }
  }

  if (cache.size > 200) cache.clear();
  cache.set(chiave, mappa);
  return mappa;
}

/** Nome della festività per una data ISO (AAAA-MM-GG), oppure null. */
export function nomeFesta(iso, patrono = null) {
  const y = Number(iso.slice(0, 4));
  return festivitaAnno(y, patrono).get(iso) || null;
}
