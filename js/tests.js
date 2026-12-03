// Test automatici (sezione 11). Eseguibili nel browser (tests.html) e in Node.
import {
  nuoviDati, giornoBase, giornoEffettivo, parseDurata, calcolaMinuti, impostaGiorno, provaModifica,
  motivoBlocco, riepilogoMese, saldoAssenza, conta104, contaCS, riposiDaRecuperare, pianificaIntervallo,
  formatDurataInput, formatDurata, formatOra, parseOra, resetMese, giornoSettimana, DEFAULT_SETTINGS,
  saluto, statoTurno, durataLeggibile, prossimoLibero, prossimaFesta, giorniTra, entrySpostaFine, entryFineAlle,
  riepilogoAnno, noteAnno, testoCondivisioneMese,
} from './calc.js';
import { pasqua } from './holidays.js';
import { serializza, leggiBackup } from './storage.js';

function uguale(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => uguale(a[k], b[k]));
}

/** Applica una serie di modifiche verificando i vincoli; lancia se una è bloccata. */
function applica(dati, lista) {
  let d = dati;
  for (const [iso, entry] of lista) {
    const r = provaModifica(d, iso, entry, { tipo: entry?.tipo });
    if (!r.ok) throw new Error(`${iso} ${entry?.tipo}: ${r.motivo}`);
    d = r.dati;
  }
  return d;
}

export function eseguiTest() {
  const risultati = [];
  let gruppo = '';
  const sezione = (nome) => { gruppo = nome; };
  const test = (nome, fn) => {
    try {
      const r = fn();
      if (r === true) risultati.push({ gruppo, nome, ok: true });
      else risultati.push({ gruppo, nome, ok: false, dettaglio: typeof r === 'string' ? r : `ottenuto: ${JSON.stringify(r)}` });
    } catch (e) {
      risultati.push({ gruppo, nome, ok: false, dettaglio: `eccezione: ${e.message}` });
    }
  };
  const vuoto = () => nuoviDati();

  // ── Festività ──
  sezione('Festività');
  test('Pasqua 2026 = 5 aprile', () => uguale(pasqua(2026), { mese: 4, giorno: 5 }) || pasqua(2026));
  test('Pasqua 2026 e Pasquetta 2026 (6 aprile) sono RS', () => {
    const d = vuoto();
    const a = giornoBase(d, '2026-04-05');
    const b = giornoBase(d, '2026-04-06');
    return (a.tipo === 'RS' && a.festa === 'Pasqua' && b.tipo === 'RS' && b.festa === 'Pasquetta') || [a, b];
  });
  test('Pasqua 2027 = 28 marzo, Pasquetta = 29 marzo', () => {
    const d = vuoto();
    return (uguale(pasqua(2027), { mese: 3, giorno: 28 }) && giornoBase(d, '2027-03-29').festa === 'Pasquetta') || pasqua(2027);
  });
  test('Pasqua in anni noti (2019, 2024, 2025, 2038, 2285)', () => {
    const attese = { 2019: [4, 21], 2024: [3, 31], 2025: [4, 20], 2038: [4, 25], 2285: [3, 22] };
    return Object.entries(attese).every(([y, [m, g]]) => uguale(pasqua(Number(y)), { mese: m, giorno: g })) || 'errore';
  });
  test('Pasquetta a cavallo di mese (Pasqua 31/3/2024 → 1/4/2024)', () => giornoBase(vuoto(), '2024-04-01').festa === 'Pasquetta');
  test('4 ottobre 2025 (sabato) NON festivo → LAVORO', () => {
    const g = giornoBase(vuoto(), '2025-10-04');
    return (g.tipo === 'LAVORO' && g.dow === 6 && !g.festa) || g;
  });
  test('4 ottobre 2027 (lunedì) → RS "San Francesco"', () => {
    const g = giornoBase(vuoto(), '2027-10-04');
    return (g.tipo === 'RS' && g.dow === 1 && g.festa === 'San Francesco') || g;
  });
  test('8 dicembre 2026 (martedì) → RS "Immacolata"', () => {
    const g = giornoBase(vuoto(), '2026-12-08');
    return (g.tipo === 'RS' && g.dow === 2 && g.festa === 'Immacolata') || g;
  });
  test('Domenica qualsiasi → RS; lunedì normale → LAVORO 08:00–14:00', () => {
    const d = vuoto();
    const dom = giornoEffettivo(d, '2026-12-13');
    const lun = giornoEffettivo(d, '2026-12-14');
    return (dom.tipo === 'RS' && lun.tipo === 'LAVORO' && lun.inizio === '08:00' && lun.fine === '14:00') || [dom, lun];
  });
  test('Santo Patrono dalle impostazioni diventa RS con nome', () => {
    const d = vuoto();
    d.settings = { ...d.settings, santoPatrono: { giorno: 19, mese: 9, nome: 'San Gennaro' } };
    const g = giornoBase(d, '2027-09-20');
    const p = giornoBase(d, '2028-09-19');
    return (g.tipo === 'LAVORO' && p.tipo === 'RS' && p.festa === 'San Gennaro') || [g, p];
  });

  // ── Straordinario ──
  sezione('Straordinario');
  test('parseDurata "1.20", "1,20", "1:20" = 80 min', () => ['1.20', '1,20', '1:20'].every((s) => parseDurata(s).minuti === 80) || 'errore');
  test('parseDurata "2" = 120, "0.45" = 45, "0,45" = 45', () => (parseDurata('2').minuti === 120 && parseDurata('0.45').minuti === 45 && parseDurata('0,45').minuti === 45) || 'errore');
  test('parseDurata "1.75", "1:60", "1:90" = errore "Minuti tra 00 e 59"', () => ['1.75', '1:60', '1:90'].every((s) => !parseDurata(s).ok && parseDurata(s).errore.includes('Minuti tra 00 e 59')) || 'errore');
  test('parseDurata "abc", "-1", "-0.30" = errore', () => ['abc', '-1', '-0.30', '1.2.3'].every((s) => !parseDurata(s).ok) || 'errore');
  test('Straordinario 1.20 → fine 15:20; 0,45 → 14:45; 2 → 16:00', () => {
    const fine = (s) => formatOra(parseOra('14:00') + parseDurata(s).minuti);
    return (fine('1.20') === '15:20' && fine('0,45') === '14:45' && fine('2') === '16:00') || 'errore';
  });
  test('Fine 16:10 → campo straordinario "2.10"', () => formatDurataInput(parseOra('16:10') - parseOra('14:00')) === '2.10');
  test('Fine 15:20 → +80; 14:00 → 0; 13:00 → debito 60', () => {
    const s = DEFAULT_SETTINGS;
    const a = calcolaMinuti('08:00', '15:20', s);
    const b = calcolaMinuti('08:00', '14:00', s);
    const c = calcolaMinuti('08:00', '13:00', s);
    return (a.straord === 80 && a.debito === 0 && b.straord === 0 && b.debito === 0 && c.straord === 0 && c.debito === 60) || [a, b, c];
  });
  test('Ingresso 07:00 non conta come straordinario', () => uguale(calcolaMinuti('07:00', '14:00', DEFAULT_SETTINGS), { straord: 0, debito: 0 }));
  test('Mese con +2:00 e −1:00 → netto 1:00', () => {
    let d = applica(vuoto(), [['2027-01-04', { fine: '16:00' }], ['2027-01-05', { fine: '13:00' }]]);
    const r = riepilogoMese(d, 2027, 1);
    return (r.straordNetto === 60 && formatDurata(r.straordNetto) === '1:00') || r.straordNetto;
  });
  test('Netto negativo mostrato come "−0:30"', () => {
    const d = applica(vuoto(), [['2027-01-05', { fine: '13:30' }]]);
    return formatDurata(riepilogoMese(d, 2027, 1).straordNetto) === '−0:30';
  });
  test('Ingresso 09:00 fine 14:00 → debito 60', () => uguale(calcolaMinuti('09:00', '14:00', DEFAULT_SETTINGS), { straord: 0, debito: 60 }));
  test('Ingresso 09:00 fine 15:00 → +60 e −60 = netto 0', () => {
    const d = applica(vuoto(), [['2027-01-04', { inizio: '09:00', fine: '15:00' }]]);
    const g = giornoEffettivo(d, '2027-01-04');
    return (g.straord === 60 && g.debito === 60 && riepilogoMese(d, 2027, 1).straordNetto === 0) || g;
  });
  test('Domenica lavorata 08:00–15:30 → +1 riposi da recuperare e +1:30 nel mese', () => {
    const d = applica(vuoto(), [['2027-01-03', { lavorato: true, fine: '15:30' }]]);
    const r = riepilogoMese(d, 2027, 1);
    return (giornoSettimana('2027-01-03') === 0 && r.riposi === 1 && r.straordNetto === 90) || r;
  });

  // ── Assenze ──
  sezione('Assenze');
  test('104: tre in gennaio OK, quarto bloccato, febbraio di nuovo disponibile', () => {
    const d = applica(vuoto(), [['2027-01-04', { tipo: '104' }], ['2027-01-05', { tipo: '104' }], ['2027-01-07', { tipo: '104' }]]);
    const m = motivoBlocco(d, '2027-01-08', '104');
    const f = motivoBlocco(d, '2027-02-01', '104');
    return (conta104(d, 2027, 1) === 3 && m === 'Limite 104 raggiunto (3/3 a gennaio)' && f === null) || [m, f];
  });
  test('CS dal 1/3 al 10/3/2027 = 10 giorni (domenica inclusa)', () => {
    const r = pianificaIntervallo(vuoto(), '2027-03-01', '2027-03-10', 'CS');
    return (r.ok && r.nuovi.length === 10 && contaCS(r.dati, 2027) === 10 && giornoEffettivo(r.dati, '2027-03-07').tipo === 'CS') || r;
  });
  test('CS: totale anno 45 OK, 46° bloccato', () => {
    const a = pianificaIntervallo(vuoto(), '2027-03-01', '2027-03-10', 'CS');
    const b = pianificaIntervallo(a.dati, '2027-05-01', '2027-06-04', 'CS'); // 35 giorni
    const m = b.ok && motivoBlocco(b.dati, '2027-07-01', 'CS');
    const nuovoAnno = b.ok && motivoBlocco(b.dati, '2028-01-03', 'CS');
    return (b.ok && contaCS(b.dati, 2027) === 45 && m === 'Limite CS raggiunto (45/45 nel 2027)' && nuovoAnno === null) || [b.errore, m];
  });
  test('CS su intervallo oltre il tetto → bloccato con spiegazione', () => {
    const r = pianificaIntervallo(vuoto(), '2027-03-01', '2027-04-30', 'CS');
    return (!r.ok && r.errore.includes('Limite CS')) || r;
  });
  test('CO: saldo 7 al 03/12/2026; 3 CO a dicembre → 4; nel 2027 → 36', () => {
    const d = applica(vuoto(), [['2026-12-09', { tipo: 'CO' }], ['2026-12-10', { tipo: 'CO' }], ['2026-12-11', { tipo: 'CO' }]]);
    return (saldoAssenza(vuoto(), 'CO', 2026) === 7 && saldoAssenza(d, 'CO', 2026) === 4 && saldoAssenza(d, 'CO', 2027) === 36) || [saldoAssenza(d, 'CO', 2026), saldoAssenza(d, 'CO', 2027)];
  });
  test('CO su una domenica → non consentito', () => {
    const m = motivoBlocco(vuoto(), '2026-12-13', 'CO');
    return (typeof m === 'string' && m.includes('giorni lavorativi')) || m;
  });
  test('CO oltre il saldo → "Saldo CO esaurito"', () => {
    const r = pianificaIntervallo(vuoto(), '2026-12-09', '2026-12-16', 'CO'); // 7 lavorativi (13 domenica)
    const m = r.ok && motivoBlocco(r.dati, '2026-12-18', 'CO');
    return (r.ok && r.nuovi.length === 7 && saldoAssenza(r.dati, 'CO', 2026) === 0 && m === 'Saldo CO esaurito') || [r.errore, m];
  });
  test('CO nel 2026 bloccato se rompe un saldo futuro già pianificato', () => {
    // 2027: 7 + 32 = 39 disponibili; pianifico 39 CO nel 2027, poi provo un CO a dicembre 2026
    const r = pianificaIntervallo(vuoto(), '2027-02-01', '2027-03-17', 'CO');
    const m = r.ok && motivoBlocco(r.dati, '2026-12-09', 'CO');
    return (r.ok && r.nuovi.length === 39 && typeof m === 'string' && m.includes('2027')) || [r.errore, r.nuovi?.length, m];
  });
  test('Intervallo CO: domeniche e festivi saltati, riepilogo con saldo', () => {
    const r = pianificaIntervallo(vuoto(), '2026-12-07', '2026-12-13', 'CO'); // 8 Immacolata, 13 domenica
    return (r.ok && r.nuovi.length === 5 && r.saltati === 2 && r.riepilogo.startsWith('Verranno inseriti 5 giorni di CO.') && r.riepilogo.endsWith('Saldo dopo: 2')) || r;
  });
  test('FS nel 2026 → non consentito; nel 2027 → 4 disponibili', () => {
    const d = vuoto();
    const m26 = motivoBlocco(d, '2026-12-10', 'FS');
    const m26b = motivoBlocco(d, '2026-03-10', 'FS');
    const m27 = motivoBlocco(d, '2027-01-04', 'FS');
    return (m26 === 'Nessuna FS disponibile nel 2026' && m26b === 'Nessuna FS disponibile nel 2026' && m27 === null && saldoAssenza(d, 'FS', 2027) === 4) || [m26, m26b, m27];
  });
  test('FS: la 5ª nel 2027 è bloccata', () => {
    const r = pianificaIntervallo(vuoto(), '2027-01-04', '2027-01-08', 'FS');
    const m = r.ok && motivoBlocco(r.dati, '2027-01-09', 'FS');
    return (r.ok && saldoAssenza(r.dati, 'FS', 2027) === 0 && typeof m === 'string') || [r.errore, m];
  });
  test('Assenza + straordinario nello stesso giorno → impossibile', () => {
    const d = impostaGiorno(vuoto(), '2027-01-04', { tipo: 'CO', inizio: '08:00', fine: '16:00' });
    const g = giornoEffettivo(d, '2027-01-04');
    return (g.tipo === 'CO' && !g.lavorato && g.straord === 0 && d.giorni['2027-01-04'].fine === undefined) || g;
  });
  test('Cancellare un\'assenza restituisce il giorno al saldo', () => {
    let d = applica(vuoto(), [['2026-12-09', { tipo: 'CO' }]]);
    d = impostaGiorno(d, '2026-12-09', null);
    return saldoAssenza(d, 'CO', 2026) === 7;
  });

  // ── Recupero riposo ──
  sezione('Recupero riposo');
  test('Domenica lavorata → 1; RR un martedì → 0; RR successivo bloccato', () => {
    let d = applica(vuoto(), [['2027-01-03', { lavorato: true }]]);
    const r1 = riposiDaRecuperare(d);
    d = applica(d, [['2027-01-12', { tipo: 'RR' }]]);
    const r2 = riposiDaRecuperare(d);
    const m = motivoBlocco(d, '2027-01-13', 'RR');
    return (r1 === 1 && r2 === 0 && m === 'Nessun riposo da recuperare') || [r1, r2, m];
  });
  test('RR senza riposi da recuperare → bloccato', () => motivoBlocco(vuoto(), '2027-01-12', 'RR') === 'Nessun riposo da recuperare');
  test('Non si può togliere "Ho lavorato" se il recupero è già stato fruito', () => {
    const d = applica(vuoto(), [['2027-01-03', { lavorato: true }], ['2027-01-12', { tipo: 'RR' }]]);
    const r = provaModifica(d, '2027-01-03', null);
    return (!r.ok && r.motivo.includes('già fruito')) || r;
  });
  test('Festività lavorata (Natale) conta come recupero, non come debito', () => {
    const d = applica(vuoto(), [['2026-12-25', { lavorato: true, inizio: '10:00', fine: '13:00' }]]);
    const g = giornoEffettivo(d, '2026-12-25');
    return (g.recupero && g.debito === 0 && riposiDaRecuperare(d) === 1) || g;
  });

  // ── Export / Import / Reset ──
  sezione('Export, import, reset');
  test('Export → Cancella tutto → Import → dati identici', () => {
    let d = applica(vuoto(), [['2026-12-09', { tipo: 'CO' }], ['2027-01-03', { lavorato: true, fine: '15:30', nota: 'Inventario' }], ['2027-01-04', { fine: '16:10' }]]);
    d.settings = { ...d.settings, santoPatrono: { giorno: 19, mese: 9, nome: 'San Gennaro' }, ultimoBackup: '2026-12-03T10:00:00.000Z', nome: 'Mario' };
    const testo = serializza(d);
    const cancellato = vuoto();
    const r = leggiBackup(testo);
    return (r.ok && uguale(r.dati, d) && !uguale(cancellato, d)) || r;
  });
  test('Import di file non valido → errore e nessun dato', () => {
    const casi = ['non json', '{"ciao":1}', '{"schemaVersion":1,"settings":{},"giorni":{"2026-13-01":{}}}',
      '{"schemaVersion":1,"settings":{},"giorni":{"2026-12-01":{"tipo":"XX"}}}',
      '{"schemaVersion":1,"settings":{"orarioBaseInizio":"25:00"},"giorni":{}}',
      '{"schemaVersion":99,"settings":{},"giorni":{}}'];
    const r = casi.map(leggiBackup);
    return r.every((x) => !x.ok && x.errore) || r;
  });
  test('Reset mese cancella solo il mese indicato', () => {
    const d = applica(vuoto(), [['2026-12-09', { tipo: 'CO' }], ['2027-01-04', { fine: '16:00' }]]);
    const r = resetMese(d, 2026, 12);
    return (!r.dati.giorni['2026-12-09'] && r.dati.giorni['2027-01-04'] && r.rimossi['2026-12-09'] && saldoAssenza(r.dati, 'CO', 2026) === 7) || r;
  });

  // ── Home e riepilogo ──
  sezione('Home e riepilogo');
  test('Saluto: 8 → Buongiorno, 15 → Buon pomeriggio, 21 e 2 → Buonasera', () => (saluto(8) === 'Buongiorno' && saluto(15) === 'Buon pomeriggio' && saluto(21) === 'Buonasera' && saluto(2) === 'Buonasera') || 'errore');
  test('Stato turno 08:00–14:00: alle 11:00 in corso, mancano 3 h, 50%', () => {
    const g = giornoEffettivo(vuoto(), '2026-12-14');
    const s = statoTurno(g, 11 * 60);
    return (s.fase === 'in corso' && s.mancano === 180 && s.progresso === 0.5 && durataLeggibile(s.mancano) === '3 h') || s;
  });
  test('Stato turno: prima dell\'inizio e dopo la fine; nessuno nei riposi', () => {
    const d = vuoto();
    const g = giornoEffettivo(d, '2026-12-14');
    return (statoTurno(g, 7 * 60).fase === 'prima' && statoTurno(g, 15 * 60).fase === 'finito' && statoTurno(giornoEffettivo(d, '2026-12-13'), 600) === null) || 'errore';
  });
  test('Prossimo giorno libero dal 3/12/2026 = domenica 6; prossima festa = Immacolata', () => {
    const d = vuoto();
    const l = prossimoLibero(d, '2026-12-03');
    const f = prossimaFesta(d, '2026-12-03');
    return (l.iso === '2026-12-06' && f.iso === '2026-12-08' && f.festa === 'Immacolata' && giorniTra('2026-12-03', l.iso) === 3) || [l, f];
  });
  test('Azione rapida +30 min su 08:00–14:00 → fine 14:30 (+0:30)', () => {
    const d = vuoto();
    const r = provaModifica(d, '2026-12-14', entrySpostaFine(d, '2026-12-14', 30));
    return (r.ok && giornoEffettivo(r.dati, '2026-12-14').straord === 30) || r;
  });
  test('Azione rapida "Esco adesso" alle 13:15 → debito 0:45', () => {
    const d = vuoto();
    const r = provaModifica(d, '2026-12-14', entryFineAlle(d, '2026-12-14', 13 * 60 + 15));
    return (r.ok && giornoEffettivo(r.dati, '2026-12-14').debito === 45) || r;
  });
  test('Riepilogo anno: somma straordinari e assenze dei mesi', () => {
    let d = applica(vuoto(), [['2027-01-04', { fine: '16:00' }], ['2027-03-01', { fine: '13:00' }], ['2027-02-01', { tipo: 'CO' }], ['2027-02-02', { tipo: '104' }]]);
    const r = riepilogoAnno(d, 2027);
    return (r.tot.straordNetto === 60 && r.tot.assenze.CO === 1 && r.tot.assenze['104'] === 1 && r.mesi[1].assenze.CO === 1 && r.co === 38) || r.tot;
  });
  test('Testo da condividere contiene straordinari e assenze del mese', () => {
    const d = applica(vuoto(), [['2026-12-04', { fine: '15:20', nota: 'Inventario' }], ['2026-12-09', { tipo: 'CO' }]]);
    const t = testoCondivisioneMese(d, 2026, 12);
    return (t.includes('Dicembre 2026') && t.includes('Straordinario netto: +1:20') && t.includes('Ven 4: 08:00–15:20 (+1:20) — Inventario') && t.includes('Mer 9: CO')) || t;
  });
  test('Note dell\'anno in ordine di data', () => {
    const d = applica(vuoto(), [['2027-05-04', { nota: 'B' }], ['2027-01-04', { nota: 'A' }], ['2026-12-04', { nota: 'X' }]]);
    const n = noteAnno(d, 2027);
    return (n.length === 2 && n[0].nota === 'A' && n[1].nota === 'B') || n;
  });

  return risultati;
}
