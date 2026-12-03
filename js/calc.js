// Tutta la logica di calcolo. Funzioni pure: nessun accesso a DOM o localStorage.
import { nomeFesta } from './holidays.js';

export const SCHEMA_VERSION = 1;
export const TIPI = ['LAVORO', 'RS', 'RR', '104', 'CO', 'FS', 'CS'];
export const ASSENZE = ['104', 'CO', 'FS', 'CS'];
/** Tipi ammessi solo su giorni lavorativi (lun–sab non festivi). */
export const SOLO_LAVORATIVI = ['RR', '104', 'CO', 'FS'];

export const NOMI_TIPO = {
  LAVORO: 'Lavoro',
  RS: 'Riposo',
  RR: 'Riposo di recupero',
  104: 'Permesso L. 104',
  CO: 'Congedo ordinario',
  FS: 'Festività soppressa',
  CS: 'Congedo straordinario',
};

export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio',
  'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
export const GIORNI_BREVI = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'];

export const DEFAULT_SETTINGS = Object.freeze({
  orarioBaseInizio: '08:00',
  orarioBaseFine: '14:00', // è anche la soglia dello straordinario
  coSaldoIniziale: 7,
  coSaldoInizialeData: '2026-12-03',
  coRicaricaAnnua: 32,
  fsSaldoIniziale: 0,
  fsRicaricaAnnua: 4,
  ricaricheDalAnno: 2027,
  limite104Mensile: 3,
  limiteCSAnnuo: 45,
  santoPatrono: null, // { giorno, mese, nome }
  ultimoBackup: null, // ISO datetime
  nome: '', // per il saluto di benvenuto
});

export function nuoviDati() {
  return { schemaVersion: SCHEMA_VERSION, settings: { ...DEFAULT_SETTINGS }, giorni: {} };
}

// ───────────────────────── Date ─────────────────────────

const p2 = (n) => String(n).padStart(2, '0');
export const capitalizza = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function iso(y, m, d) { return `${y}-${p2(m)}-${p2(d)}`; }
export function parseIso(s) {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
}
export function giorniNelMese(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
export function isoValida(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const { y, m, d } = parseIso(s);
  return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= giorniNelMese(y, m);
}
/** 0 = domenica … 6 = sabato */
export function giornoSettimana(s) {
  const { y, m, d } = parseIso(s);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
export function aggiungiGiorni(s, n) {
  const { y, m, d } = parseIso(s);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
export function oggiIso(now = new Date()) {
  return iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
export function formatDataBreve(s) {
  const { y, m, d } = parseIso(s);
  return `${p2(d)}/${p2(m)}/${y}`;
}
/** "Lunedì 7 dicembre 2026" */
export function dataEstesa(s) {
  const { y, m, d } = parseIso(s);
  return `${capitalizza(GIORNI[giornoSettimana(s)])} ${d} ${MESI[m - 1]} ${y}`;
}

// ───────────────────────── Orari e durate ─────────────────────────

/** "HH:MM" -> minuti dalla mezzanotte, oppure null se non valido. */
export function parseOra(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}
export function formatOra(min) { return `${p2(Math.floor(min / 60))}:${p2(min % 60)}`; }

export const ERRORE_MINUTI = 'Minuti tra 00 e 59';

/**
 * Durata in formato ore.minuti (NON decimale): "1.20" = 1h20m.
 * Accetta "1.20", "1,20", "1:20", "1", "0.45", ".45". Stringa vuota = 0.
 * @returns {{ok:true, minuti:number, vuoto?:boolean} | {ok:false, errore:string}}
 */
export function parseDurata(input) {
  const s = String(input ?? '').trim();
  if (s === '') return { ok: true, minuti: 0, vuoto: true };
  if (s.startsWith('-') || s.startsWith('−')) return { ok: false, errore: 'Niente valori negativi' };
  const m = /^(\d{0,3})(?:[.,:](\d+))?$/.exec(s);
  if (!m || (m[1] === '' && m[2] === undefined)) {
    return { ok: false, errore: `Formato ore.minuti (es. 1.20) · ${ERRORE_MINUTI}` };
  }
  const ore = m[1] === '' ? 0 : Number(m[1]);
  if (m[2] === undefined) return { ok: true, minuti: ore * 60 };
  if (m[2].length !== 2) return { ok: false, errore: `${ERRORE_MINUTI} (due cifre, es. 1.05)` };
  const min = Number(m[2]);
  if (min > 59) return { ok: false, errore: ERRORE_MINUTI };
  return { ok: true, minuti: ore * 60 + min };
}

/** 80 -> "1:20"; -30 -> "−0:30"; con segno:true 80 -> "+1:20" */
export function formatDurata(min, { segno = false } = {}) {
  const neg = min < 0;
  const a = Math.abs(min);
  const t = `${Math.floor(a / 60)}:${p2(a % 60)}`;
  if (neg) return `−${t}`;
  return segno && min > 0 ? `+${t}` : t;
}
/** 130 -> "2.10" (formato del campo straordinario); 0 -> "" */
export function formatDurataInput(min) {
  if (!min || min <= 0) return '';
  return `${Math.floor(min / 60)}.${p2(min % 60)}`;
}

/**
 * Straordinario e debito di una giornata lavorata.
 * Straordinario = tempo lavorato dopo la fine dell'orario base (14:00).
 * Debito = parte dell'orario base non coperta (ingresso in ritardo / uscita anticipata).
 * Nei giorni di riposo lavorati non c'è debito.
 */
export function calcolaMinuti(inizio, fine, settings, giornoRiposo = false) {
  const i = parseOra(inizio);
  const f = parseOra(fine);
  const bi = parseOra(settings.orarioBaseInizio);
  const bf = parseOra(settings.orarioBaseFine);
  if ([i, f, bi, bf].some((x) => x === null) || f <= i) return { straord: 0, debito: 0 };
  const straord = Math.max(0, f - Math.max(i, bf));
  if (giornoRiposo) return { straord, debito: 0 };
  const coperto = Math.max(0, Math.min(f, bf) - Math.max(i, bi));
  return { straord, debito: Math.max(0, bf - bi - coperto) };
}

// ───────────────────────── Giornate ─────────────────────────

/** Programmazione base: LAVORO lun–sab, RS domeniche e festività. */
export function giornoBase(dati, s) {
  const dow = giornoSettimana(s);
  const festa = nomeFesta(s, dati.settings.santoPatrono);
  if (festa || dow === 0) return { tipo: 'RS', festa, dow };
  return { tipo: 'LAVORO', festa: null, dow };
}

/** Stato effettivo di un giorno (base + eventuale modifica salvata). */
export function giornoEffettivo(dati, s) {
  const st = dati.settings;
  const base = giornoBase(dati, s);
  const ov = dati.giorni[s] || null;
  let tipo = base.tipo;
  let lavorato = base.tipo === 'LAVORO';
  if (ov && ov.tipo && ov.tipo !== 'LAVORO' && ov.tipo !== 'RS') {
    tipo = ov.tipo;
    lavorato = false;
  } else if (base.tipo === 'RS' && ov && (ov.lavorato || ov.tipo === 'LAVORO')) {
    lavorato = true;
  }
  const recupero = base.tipo === 'RS' && lavorato;
  const g = {
    iso: s, dow: base.dow, baseTipo: base.tipo, festa: base.festa, tipo, lavorato, recupero,
    inizio: null, fine: null, straord: 0, debito: 0, nota: ov?.nota || '', modificato: !!ov,
  };
  if (lavorato) {
    g.inizio = ov?.inizio || st.orarioBaseInizio;
    g.fine = ov?.fine || st.orarioBaseFine;
    Object.assign(g, calcolaMinuti(g.inizio, g.fine, st, recupero));
  }
  return g;
}

/**
 * Riduce una modifica alla forma minima: si salva solo ciò che differisce dalla base.
 * Le assenze perdono orari (assenza e lavoro nello stesso giorno sono vietati).
 */
export function normalizzaGiorno(dati, s, entry) {
  if (!entry) return null;
  const st = dati.settings;
  const base = giornoBase(dati, s);
  const out = {};
  let tipo = entry.tipo;
  let lavoratoRS = !!entry.lavorato;
  if (tipo === 'LAVORO' && base.tipo === 'RS') lavoratoRS = true;
  if (tipo === 'LAVORO' || tipo === 'RS') tipo = undefined;
  if (tipo) {
    out.tipo = tipo;
  } else {
    const lavorato = base.tipo === 'LAVORO' || lavoratoRS;
    if (base.tipo === 'RS' && lavoratoRS) out.lavorato = true;
    if (lavorato) {
      if (entry.inizio && entry.inizio !== st.orarioBaseInizio) out.inizio = entry.inizio;
      if (entry.fine && entry.fine !== st.orarioBaseFine) out.fine = entry.fine;
    }
  }
  if (typeof entry.nota === 'string' && entry.nota.trim()) out.nota = entry.nota;
  return Object.keys(out).length ? out : null;
}

/** Restituisce nuovi dati con il giorno impostato (entry null = ripristina base). */
export function impostaGiorno(dati, s, entry) {
  const giorni = { ...dati.giorni };
  const n = normalizzaGiorno(dati, s, entry);
  if (n) giorni[s] = n; else delete giorni[s];
  return { ...dati, giorni };
}

// ───────────────────────── Statistiche e saldi ─────────────────────────

function annoRif(st) { return Number(st.coSaldoInizialeData.slice(0, 4)); }

export function statistiche(dati) {
  const st = dati.settings;
  const ref = st.coSaldoInizialeData;
  const r = {
    usati: { CO: {}, FS: {} }, primaRif: { CO: [], FS: [] },
    m104: {}, csAnno: {}, rsLavorati: 0, rr: 0, fuoriPosto: [], maxAnno: annoRif(st),
  };
  for (const [d, e] of Object.entries(dati.giorni)) {
    const y = Number(d.slice(0, 4));
    if (y > r.maxAnno) r.maxAnno = y;
    const t = e.tipo;
    if (t === 'CO' || t === 'FS') {
      if (d < ref) r.primaRif[t].push(d);
      else r.usati[t][y] = (r.usati[t][y] || 0) + 1;
    } else if (t === '104') {
      const k = d.slice(0, 7);
      r.m104[k] = (r.m104[k] || 0) + 1;
    } else if (t === 'CS') {
      r.csAnno[y] = (r.csAnno[y] || 0) + 1;
    } else if (t === 'RR') {
      r.rr++;
    }
    const base = giornoBase(dati, d).tipo;
    if (SOLO_LAVORATIVI.includes(t) && base !== 'LAVORO') r.fuoriPosto.push(d);
    if ((!t || t === 'LAVORO' || t === 'RS') && (e.lavorato || t === 'LAVORO') && base === 'RS') r.rsLavorati++;
  }
  return r;
}

/** Saldo CO/FS a fine anno y (con le assenze già pianificate). null se anno precedente al saldo iniziale. */
export function saldoAssenza(dati, tipo, y, stat = statistiche(dati)) {
  const st = dati.settings;
  const y0 = annoRif(st);
  if (y < y0) return null;
  const ric = tipo === 'CO' ? st.coRicaricaAnnua : st.fsRicaricaAnnua;
  let saldo = (tipo === 'CO' ? st.coSaldoIniziale : st.fsSaldoIniziale) - (stat.usati[tipo][y0] || 0);
  for (let a = y0 + 1; a <= y; a++) {
    saldo += (a >= st.ricaricheDalAnno ? ric : 0) - (stat.usati[tipo][a] || 0);
  }
  return saldo;
}
export function usatiAnno(dati, tipo, y, stat = statistiche(dati)) {
  if (tipo === 'CO' || tipo === 'FS') return stat.usati[tipo][y] || 0;
  if (tipo === 'CS') return stat.csAnno[y] || 0;
  return 0;
}
export function conta104(dati, y, m, stat = statistiche(dati)) {
  return stat.m104[`${y}-${p2(m)}`] || 0;
}
export function contaCS(dati, y, stat = statistiche(dati)) { return stat.csAnno[y] || 0; }
export function riposiDaRecuperare(dati, stat = statistiche(dati)) { return stat.rsLavorati - stat.rr; }

/** Contatori del mese visualizzato. */
export function riepilogoMese(dati, y, m) {
  const st = dati.settings;
  const stat = statistiche(dati);
  let straordNetto = 0;
  let straordLordo = 0;
  let debito = 0;
  let giorniLavorati = 0;
  let rs = 0;
  let recuperi = 0;
  const assenze = { RR: 0, 104: 0, CO: 0, FS: 0, CS: 0 };
  const n = giorniNelMese(y, m);
  for (let d = 1; d <= n; d++) {
    const g = giornoEffettivo(dati, iso(y, m, d));
    if (g.lavorato) {
      giorniLavorati++;
      straordNetto += g.straord - g.debito;
      straordLordo += g.straord;
      debito += g.debito;
      if (g.recupero) recuperi++;
    } else if (g.tipo === 'RS') {
      rs++;
    } else if (g.tipo in assenze) {
      assenze[g.tipo]++;
    }
  }
  const co = saldoAssenza(dati, 'CO', y, stat);
  const fs = saldoAssenza(dati, 'FS', y, stat);
  return {
    straordNetto, straordLordo, debito, giorniLavorati, rs, recuperi, assenze,
    co, coUsati: stat.usati.CO[y] || 0,
    fs, fsUsati: stat.usati.FS[y] || 0,
    n104: conta104(dati, y, m, stat), lim104: st.limite104Mensile,
    cs: contaCS(dati, y, stat), limCS: st.limiteCSAnnuo,
    riposi: riposiDaRecuperare(dati, stat),
  };
}

// ───────────────────────── Vincoli ─────────────────────────

/** Tutte le violazioni presenti nei dati: Map chiave -> { tipo, entita, ... } */
export function trovaViolazioni(dati) {
  const st = dati.settings;
  const stat = statistiche(dati);
  const v = new Map();
  const y0 = annoRif(st);
  for (const t of ['CO', 'FS']) {
    for (const d of stat.primaRif[t]) v.set(`RIF:${d}`, { tipo: 'RIF', assenza: t, data: d, entita: 1 });
    let saldo = null;
    for (let y = y0; y <= stat.maxAnno; y++) {
      saldo = saldoAssenza(dati, t, y, stat);
      if (saldo < 0) v.set(`${t}:${y}`, { tipo: t, anno: y, entita: -saldo });
    }
  }
  for (const [k, n] of Object.entries(stat.m104)) {
    if (n > st.limite104Mensile) {
      v.set(`104:${k}`, { tipo: '104', anno: Number(k.slice(0, 4)), mese: Number(k.slice(5, 7)), entita: n - st.limite104Mensile });
    }
  }
  for (const [y, n] of Object.entries(stat.csAnno)) {
    if (n > st.limiteCSAnnuo) v.set(`CS:${y}`, { tipo: 'CS', anno: Number(y), entita: n - st.limiteCSAnnuo });
  }
  for (const d of stat.fuoriPosto) v.set(`POS:${d}`, { tipo: 'POS', data: d, entita: 1 });
  const rip = stat.rsLavorati - stat.rr;
  if (rip < 0) v.set('RR', { tipo: 'RR', entita: -rip });
  return v;
}

/** Prima violazione nuova o peggiorata passando da `prima` a `dopo`, oppure null. */
export function verificaModifica(prima, dopo) {
  const vp = trovaViolazioni(prima);
  const vd = trovaViolazioni(dopo);
  for (const [k, x] of vd) {
    const old = vp.get(k);
    if (!old || x.entita > old.entita) return x;
  }
  return null;
}

/** Testo leggibile di una violazione. ctx: { iso, tipo } della modifica tentata. */
export function messaggioViolazione(v, dati, ctx = {}) {
  const st = dati.settings;
  const annoMod = ctx.iso ? Number(ctx.iso.slice(0, 4)) : null;
  // FS disponibili in un anno (prima di qualsiasi utilizzo) = saldo + già usate
  const nessunaFS = (y) => (saldoAssenza(dati, 'FS', y) ?? 0) + usatiAnno(dati, 'FS', y) <= 0;
  switch (v.tipo) {
    case 'RIF':
      if (v.assenza === 'FS' && nessunaFS(Number(v.data.slice(0, 4)))) return `Nessuna FS disponibile nel ${v.data.slice(0, 4)}`;
      return `${v.assenza} conteggiati solo dal ${formatDataBreve(st.coSaldoInizialeData)} (data saldo iniziale)`;
    case 'CO':
      return v.anno === annoMod ? 'Saldo CO esaurito' : `Saldo CO insufficiente nel ${v.anno} (CO già pianificati)`;
    case 'FS':
      if (nessunaFS(v.anno)) return `Nessuna FS disponibile nel ${v.anno}`;
      return v.anno === annoMod ? 'Saldo FS esaurito' : `Saldo FS insufficiente nel ${v.anno} (FS già pianificate)`;
    case '104':
      return `Limite 104 raggiunto (${st.limite104Mensile}/${st.limite104Mensile} a ${MESI[v.mese - 1]})`;
    case 'CS':
      return `Limite CS raggiunto (${st.limiteCSAnnuo}/${st.limiteCSAnnuo} nel ${v.anno})`;
    case 'POS':
      return 'Solo su giorni lavorativi (non su domeniche o festività)';
    case 'RR':
      if (ctx.tipo === 'RR') return 'Nessun riposo da recuperare';
      return 'Recupero già fruito con un RR: elimina prima un RR';
    default:
      return 'Modifica non consentita';
  }
}

/**
 * Prova a impostare un giorno. Restituisce { ok, dati } oppure { ok:false, motivo }.
 */
export function provaModifica(dati, s, entry, ctx = {}) {
  const dopo = impostaGiorno(dati, s, entry);
  const v = verificaModifica(dati, dopo);
  if (v) return { ok: false, motivo: messaggioViolazione(v, dati, { iso: s, ...ctx }) };
  return { ok: true, dati: dopo };
}

/** Motivo per cui il tipo non può essere scelto per il giorno, oppure null. */
export function motivoBlocco(dati, s, tipo) {
  const g = giornoEffettivo(dati, s);
  if (g.tipo === tipo && !(tipo === 'RS' && g.lavorato)) return null;
  if (SOLO_LAVORATIVI.includes(tipo) && g.baseTipo !== 'LAVORO') {
    return messaggioViolazione({ tipo: 'POS' }, dati);
  }
  const nota = dati.giorni[s]?.nota;
  const r = provaModifica(dati, s, { tipo, nota }, { tipo });
  return r.ok ? null : r.motivo;
}

/**
 * Inserimento di un'assenza su un intervallo [da, a].
 * CO/FS/104 saltano i giorni non lavorativi; CS include tutti i giorni.
 */
export function pianificaIntervallo(dati, da, a, tipo) {
  if (!isoValida(da) || !isoValida(a)) return { ok: false, errore: 'Data non valida' };
  if (a < da) return { ok: false, errore: 'La data finale deve essere uguale o successiva a quella iniziale' };
  const nuovi = [];
  let saltati = 0;
  let dopo = dati;
  let d = da;
  let giri = 0;
  while (d <= a) {
    if (++giri > 732) return { ok: false, errore: 'Intervallo troppo lungo (massimo 2 anni)' };
    const base = giornoBase(dati, d).tipo;
    if (tipo !== 'CS' && base !== 'LAVORO') {
      saltati++;
    } else if (dati.giorni[d]?.tipo !== tipo) {
      nuovi.push(d);
      dopo = impostaGiorno(dopo, d, { tipo, nota: dati.giorni[d]?.nota });
    }
    d = aggiungiGiorni(d, 1);
  }
  if (!nuovi.length) return { ok: false, errore: `Nessun nuovo giorno di ${tipo} da inserire nell'intervallo` };
  const v = verificaModifica(dati, dopo);
  if (v) {
    return { ok: false, errore: `${messaggioViolazione(v, dati, { iso: a, tipo })}: impossibile inserire ${nuovi.length} ${nuovi.length === 1 ? 'giorno' : 'giorni'} di ${tipo}` };
  }
  const plurale = nuovi.length === 1 ? 'Verrà inserito 1 giorno' : `Verranno inseriti ${nuovi.length} giorni`;
  let riepilogo = `${plurale} di ${tipo}.`;
  if (saltati) riepilogo += ` Saltati ${saltati} non lavorativi.`;
  const anni = [...new Set(nuovi.map((x) => Number(x.slice(0, 4))))];
  if (tipo === 'CO' || tipo === 'FS') {
    const s = anni.map((y) => (anni.length > 1 ? `${saldoAssenza(dopo, tipo, y)} (${y})` : `${saldoAssenza(dopo, tipo, y)}`));
    riepilogo += ` Saldo dopo: ${s.join(', ')}`;
  } else if (tipo === 'CS') {
    riepilogo += ` CS dopo: ${anni.map((y) => `${contaCS(dopo, y)}/${dati.settings.limiteCSAnnuo}${anni.length > 1 ? ` (${y})` : ''}`).join(', ')}`;
  } else if (tipo === '104') {
    const mesi = [...new Set(nuovi.map((x) => x.slice(0, 7)))];
    riepilogo += ` 104 dopo: ${mesi.map((k) => `${conta104(dopo, Number(k.slice(0, 4)), Number(k.slice(5, 7)))}/${dati.settings.limite104Mensile} a ${MESI[Number(k.slice(5, 7)) - 1]}`).join(', ')}`;
  }
  return { ok: true, nuovi, saltati, dati: dopo, riepilogo };
}

// ───────────────────────── Home, riepilogo, condivisione ─────────────────────────

/** Saluto in base all'ora (0–23). */
export function saluto(ora) {
  if (ora >= 5 && ora < 13) return 'Buongiorno';
  if (ora >= 13 && ora < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}

/** 135 -> "2 h 15 min"; 45 -> "45 min"; 120 -> "2 h" */
export function durataLeggibile(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Avanzamento del turno di oggi rispetto all'ora attuale (minuti dalla mezzanotte). */
export function statoTurno(g, minutiOra) {
  if (!g || !g.lavorato) return null;
  const i = parseOra(g.inizio);
  const f = parseOra(g.fine);
  if (minutiOra < i) return { fase: 'prima', mancano: i - minutiOra, progresso: 0 };
  if (minutiOra >= f) return { fase: 'finito', mancano: 0, progresso: 1 };
  return { fase: 'in corso', mancano: f - minutiOra, progresso: (minutiOra - i) / (f - i) };
}

/** Giorni tra due date ISO (b − a). */
export function giorniTra(a, b) {
  const pa = parseIso(a);
  const pb = parseIso(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000);
}

/** Primo giorno dopo `da` (escluso) che soddisfa il predicato. */
export function prossimoGiorno(dati, da, pred, max = 400) {
  for (let k = 1; k <= max; k++) {
    const g = giornoEffettivo(dati, aggiungiGiorni(da, k));
    if (pred(g)) return g;
  }
  return null;
}
export const prossimoLibero = (dati, da) => prossimoGiorno(dati, da, (g) => !g.lavorato);
export const prossimaFesta = (dati, da) => prossimoGiorno(dati, da, (g) => !!g.festa);

/** Entry con la fine spostata di `minuti` (azioni rapide). null se non possibile. */
export function entrySpostaFine(dati, s, minuti) {
  const g = giornoEffettivo(dati, s);
  if (!g.lavorato) return null;
  const f = parseOra(g.fine) + minuti;
  if (f >= 24 * 60 || f <= parseOra(g.inizio)) return null;
  return { ...(dati.giorni[s] || {}), inizio: g.inizio, fine: formatOra(f) };
}
/** Entry con la fine impostata a un orario preciso. null se non valida. */
export function entryFineAlle(dati, s, minuti) {
  const g = giornoEffettivo(dati, s);
  if (!g.lavorato || minuti <= parseOra(g.inizio) || minuti >= 24 * 60) return null;
  return { ...(dati.giorni[s] || {}), inizio: g.inizio, fine: formatOra(minuti) };
}

/** Riepilogo annuale: 12 mesi + totali. */
export function riepilogoAnno(dati, y) {
  const mesi = [];
  const tot = { straordNetto: 0, straordLordo: 0, debito: 0, giorniLavorati: 0, rs: 0, recuperi: 0, assenze: { RR: 0, 104: 0, CO: 0, FS: 0, CS: 0 } };
  for (let m = 1; m <= 12; m++) {
    const r = riepilogoMese(dati, y, m);
    mesi.push({ m, ...r });
    for (const k of ['straordNetto', 'straordLordo', 'debito', 'giorniLavorati', 'rs', 'recuperi']) tot[k] += r[k];
    for (const k of Object.keys(tot.assenze)) tot.assenze[k] += r.assenze[k];
  }
  const ultimo = mesi[11];
  return { anno: y, mesi, tot, co: ultimo.co, fs: ultimo.fs, cs: ultimo.cs, limCS: ultimo.limCS, riposi: ultimo.riposi };
}

/** Giorni con nota nell'anno, in ordine. */
export function noteAnno(dati, y) {
  const pref = `${y}-`;
  return Object.entries(dati.giorni)
    .filter(([k, v]) => k.startsWith(pref) && v.nota)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => ({ iso: k, nota: v.nota }));
}

/** Testo semplice del mese da condividere (WhatsApp, mail…). */
export function testoCondivisioneMese(dati, y, m) {
  const r = riepilogoMese(dati, y, m);
  const righe = [`Turni · ${capitalizza(MESI[m - 1])} ${y}`, ''];
  righe.push(`Straordinario netto: ${formatDurata(r.straordNetto, { segno: true })}`);
  righe.push(`Giorni lavorati: ${r.giorniLavorati}`);
  const ass = Object.entries(r.assenze).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`);
  if (ass.length) righe.push(`Assenze: ${ass.join(' · ')}`);
  if (r.recuperi) righe.push(`Riposi lavorati (recupero): ${r.recuperi}`);
  const dettaglio = [];
  const n = giorniNelMese(y, m);
  for (let d = 1; d <= n; d++) {
    const g = giornoEffettivo(dati, iso(y, m, d));
    const dow = capitalizza(GIORNI[g.dow].slice(0, 3));
    let t = null;
    if (g.lavorato && (g.straord || g.debito || g.recupero || g.modificato)) {
      const parti = [];
      if (g.straord) parti.push(formatDurata(g.straord, { segno: true }));
      if (g.debito) parti.push(formatDurata(-g.debito));
      if (g.recupero) parti.push('recupero riposo');
      t = `${g.inizio}–${g.fine}${parti.length ? ` (${parti.join(', ')})` : ''}`;
    } else if (!g.lavorato && g.tipo !== 'RS') {
      t = `${g.tipo} · ${NOMI_TIPO[g.tipo]}`;
    }
    if (t) dettaglio.push(`${dow} ${d}: ${t}${g.nota ? ` — ${g.nota}` : ''}`);
  }
  if (dettaglio.length) righe.push('', ...dettaglio);
  return righe.join('\n');
}

/** Riporta un mese alla programmazione base. */
export function resetMese(dati, y, m) {
  const pref = `${y}-${p2(m)}-`;
  const giorni = {};
  const rimossi = {};
  for (const [k, v] of Object.entries(dati.giorni)) {
    if (k.startsWith(pref)) rimossi[k] = v; else giorni[k] = v;
  }
  return { dati: { ...dati, giorni }, rimossi };
}
