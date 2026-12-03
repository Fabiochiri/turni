// Salvataggio locale, export e import. Nessun accesso a globali all'importazione del modulo.
import { DEFAULT_SETTINGS, SCHEMA_VERSION, TIPI, isoValida, nuoviDati, parseOra } from './calc.js';

export const CHIAVE_DATI = 'turni.dati.v1';
export const CHIAVE_PRE_IMPORT = 'turni.preImport';
const CHIAVE_CORROTTI = 'turni.datiIlleggibili';

const store = () => globalThis.localStorage;

/** Carica i dati salvati; se mancano o sono illeggibili parte da zero (conservando una copia). */
export function carica() {
  let raw = null;
  try { raw = store().getItem(CHIAVE_DATI); } catch { return nuoviDati(); }
  if (!raw) return nuoviDati();
  try {
    const r = validaImport(JSON.parse(raw));
    if (r.ok) return r.dati;
  } catch { /* sotto */ }
  try { store().setItem(CHIAVE_CORROTTI, raw); } catch { /* niente */ }
  return nuoviDati();
}

export function salva(dati) {
  try {
    store().setItem(CHIAVE_DATI, JSON.stringify(dati));
    return true;
  } catch {
    return false;
  }
}

export function salvaPreImport(dati) {
  try { store().setItem(CHIAVE_PRE_IMPORT, JSON.stringify({ salvatoIl: new Date().toISOString(), dati })); } catch { /* niente */ }
}
export function leggiPreImport() {
  try {
    const x = JSON.parse(store().getItem(CHIAVE_PRE_IMPORT));
    if (!x) return null;
    const r = validaImport(x.dati);
    return r.ok ? { salvatoIl: x.salvatoIl, dati: r.dati } : null;
  } catch { return null; }
}
export function cancellaPreImport() {
  try { store().removeItem(CHIAVE_PRE_IMPORT); } catch { /* niente */ }
}

export async function richiediPersistenza() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* niente */ }
  return false;
}

// ───────────────────────── Export ─────────────────────────

export function serializza(dati) {
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, settings: dati.settings, giorni: dati.giorni }, null, 2);
}

export function nomeFileBackup(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `turni-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

/**
 * Esporta usando il foglio di condivisione (iPhone: "Salva su File") oppure scarica il file.
 * @returns {Promise<'condiviso'|'scaricato'|'annullato'>}
 */
export async function esporta(dati) {
  const testo = serializza(dati);
  const nome = nomeFileBackup();
  const file = new File([testo], nome, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: nome });
      return 'condiviso';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'annullato';
      // altri errori: si ripiega sul download
    }
  }
  const url = URL.createObjectURL(new Blob([testo], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'scaricato';
}

// ───────────────────────── Import / validazione ─────────────────────────

const ok = (dati) => ({ ok: true, dati });
const ko = (errore) => ({ ok: false, errore });
const intero = (x, min = 0, max = 100000) => Number.isInteger(x) && x >= min && x <= max;

function validaSettings(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return ko('Impostazioni mancanti');
  const out = { ...DEFAULT_SETTINGS };
  const orario = (k) => {
    if (s[k] === undefined) return null;
    if (parseOra(s[k]) === null) return `Orario non valido in "${k}"`;
    out[k] = s[k];
    return null;
  };
  const num = (k, min, max) => {
    if (s[k] === undefined) return null;
    if (!intero(s[k], min, max)) return `Valore non valido in "${k}"`;
    out[k] = s[k];
    return null;
  };
  const errori = [
    orario('orarioBaseInizio'), orario('orarioBaseFine'),
    num('coSaldoIniziale', 0, 1000), num('coRicaricaAnnua', 0, 366),
    num('fsSaldoIniziale', 0, 1000), num('fsRicaricaAnnua', 0, 366),
    num('ricaricheDalAnno', 1900, 2200), num('limite104Mensile', 0, 31), num('limiteCSAnnuo', 0, 366),
  ].filter(Boolean);
  if (errori.length) return ko(errori[0]);
  if (parseOra(out.orarioBaseFine) <= parseOra(out.orarioBaseInizio)) return ko('Orario base: la fine deve seguire l\'inizio');
  if (s.coSaldoInizialeData !== undefined) {
    if (!isoValida(s.coSaldoInizialeData)) return ko('Data del saldo iniziale non valida');
    out.coSaldoInizialeData = s.coSaldoInizialeData;
  }
  if (s.santoPatrono != null) {
    const p = s.santoPatrono;
    if (typeof p !== 'object' || !intero(p.mese, 1, 12) || !intero(p.giorno, 1, 31)) return ko('Santo Patrono non valido');
    out.santoPatrono = { giorno: p.giorno, mese: p.mese, nome: typeof p.nome === 'string' ? p.nome.slice(0, 60) : '' };
  }
  if (s.nome !== undefined) {
    if (typeof s.nome !== 'string') return ko('Nome non valido');
    out.nome = s.nome.slice(0, 40);
  }
  if (s.ultimoBackup != null) {
    if (typeof s.ultimoBackup !== 'string' || Number.isNaN(Date.parse(s.ultimoBackup))) return ko('Data ultimo backup non valida');
    out.ultimoBackup = s.ultimoBackup;
  }
  return ok(out);
}

/** Valida un oggetto letto da JSON. Non modifica nulla. */
export function validaImport(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return ko('Il file non contiene dati di Turni');
  if (!Number.isInteger(obj.schemaVersion)) return ko('Manca "schemaVersion": non è un backup di Turni');
  if (obj.schemaVersion > SCHEMA_VERSION) return ko('Backup creato da una versione più recente dell\'app: aggiorna l\'app');
  if (obj.schemaVersion < 1) return ko('Versione del backup non valida');
  const s = validaSettings(obj.settings);
  if (!s.ok) return s;
  if (!obj.giorni || typeof obj.giorni !== 'object' || Array.isArray(obj.giorni)) return ko('Sezione "giorni" mancante');
  const giorni = {};
  for (const [k, v] of Object.entries(obj.giorni)) {
    if (!isoValida(k)) return ko(`Data non valida: "${k}"`);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return ko(`Giorno ${k} non valido`);
    const e = {};
    if (v.tipo !== undefined) {
      if (!TIPI.includes(v.tipo)) return ko(`Tipo sconosciuto il ${k}: "${v.tipo}"`);
      e.tipo = v.tipo;
    }
    for (const c of ['inizio', 'fine']) {
      if (v[c] !== undefined) {
        if (parseOra(v[c]) === null) return ko(`Orario non valido il ${k}`);
        e[c] = v[c];
      }
    }
    if (e.inizio && e.fine && parseOra(e.fine) <= parseOra(e.inizio)) return ko(`Il ${k} la fine precede l'inizio`);
    if (v.lavorato !== undefined) {
      if (typeof v.lavorato !== 'boolean') return ko(`Valore "lavorato" non valido il ${k}`);
      if (v.lavorato) e.lavorato = true;
    }
    if (v.nota !== undefined) {
      if (typeof v.nota !== 'string') return ko(`Nota non valida il ${k}`);
      if (v.nota) e.nota = v.nota.slice(0, 2000);
    }
    if (Object.keys(e).length) giorni[k] = e;
  }
  return ok({ schemaVersion: SCHEMA_VERSION, settings: s.dati, giorni });
}

/** Da testo JSON a risultato di validazione. */
export function leggiBackup(testo) {
  let obj;
  try { obj = JSON.parse(testo); } catch { return ko('Il file non è un JSON valido'); }
  return validaImport(obj);
}
