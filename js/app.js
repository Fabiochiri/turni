// Interfaccia dell'app Turni.
import * as C from './calc.js';
import * as S from './storage.js';
import { VERSIONE } from './version.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const meseNome = (y, m) => `${C.capitalizza(C.MESI[m - 1])} ${y}`;
const vibra = () => { try { navigator.vibrate?.(10); } catch { /* iOS non supporta */ } };
const minutiAdesso = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fascia = (ora = new Date().getHours()) => (ora >= 5 && ora < 13 ? 'mattina' : ora >= 13 && ora < 18 ? 'pomeriggio' : 'sera');

const ICONA_NOTA = '<svg class="g-nota" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1.5h7.4L13 4.1V14a.5.5 0 0 1-.5.5h-9.5A.5.5 0 0 1 2.5 14V2a.5.5 0 0 1 .5-.5Zm1 1.5v10h7.5V4.7L9.8 3H4Zm1.5 3.5h5v1.2h-5V6.5Zm0 2.5h5v1.2h-5V9Z"/></svg>';
const ICONA_X = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICONA_FOGLIA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 4c-8 0-14 3.5-14 10.5 0 1.3.3 2.4.8 3.4L4 20.6 5.4 22l2.7-2.7c1 .5 2.1.7 3.3.7C18 20 20 12 20 4Zm-8.6 14c-.7 0-1.4-.1-2-.4 1.7-2.3 4.2-4.6 7.3-6.4-3.5 1.2-6.4 3.3-8.4 5.6a5 5 0 0 1-.3-1.8C8 10 12 6.6 17.9 6.1 17.4 12.6 15.2 18 11.4 18Z"/></svg>';
const ICONA_STELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z"/></svg>';
const ICONA_SCUDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4-6.3 6.3Z"/></svg>';
const ICONA_RECUPERO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 4a8 8 0 1 1-7.9 9.2h2.1A6 6 0 1 0 8 7.8L10.2 10H4V3.8l2.6 2.6A8 8 0 0 1 12 4Zm-1 4h2v4.6l3.2 1.9-1 1.7-4.2-2.5V8Z"/></svg>';
const CHEVRON = '<svg class="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="m1 1 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ───────────────────────── Stato ─────────────────────────

let dati = S.carica();
let oggi = C.oggiIso();
let vista = (() => { const t = C.parseIso(oggi); return { y: t.y, m: t.m }; })();
let annoRiepilogo = vista.y;
let vistaAttiva = 'home';
let isoAperto = null;
let foglioAperto = null;

const UI_KEY = 'turni.ui';
const ui = (() => {
  const base = { modo: 'lista', onboarding: false, benvenuto: true, legenda: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(UI_KEY) || '{}') }; } catch { return base; }
})();
const salvaUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch { /* niente */ } };

function salvaDati(nuovi, { aggiornaFoglio = false } = {}) {
  dati = nuovi;
  if (!S.salva(dati)) toast('Impossibile salvare: memoria del browser piena o non disponibile');
  renderVista();
  if (aggiornaFoglio && foglioAperto === $('foglioGiorno') && isoAperto) renderFoglioGiorno();
}

// ───────────────────────── Navigazione tra sezioni ─────────────────────────

function mostraVista(nome) {
  const giaAttiva = vistaAttiva === nome;
  vistaAttiva = nome;
  document.querySelectorAll('.vista').forEach((v) => v.classList.toggle('attiva', v.id === `v-${nome}`));
  document.querySelectorAll('.tabbar button').forEach((b) => {
    const on = b.dataset.vista === nome;
    b.classList.toggle('attivo', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (nome === 'impostazioni') renderImpostazioni();
  else renderVista(nome);
  const scorri = document.querySelector(`#v-${nome} .scorri`);
  if (giaAttiva && scorri) {
    if (nome === 'calendario') vaiAOggi();
    else scorri.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function renderVista(nome = vistaAttiva) {
  if (nome === 'home') renderHome();
  else if (nome === 'calendario') renderMese();
  else if (nome === 'riepilogo') renderRiepilogo();
  else if (nome === 'impostazioni') aggiornaAvvisiImpostazioni();
}

function apriMese(y, m, { scorriOggi = false } = {}) {
  const dir = Math.sign((y - vista.y) * 12 + (m - vista.m));
  vista = { y, m };
  if (vistaAttiva !== 'calendario') mostraVista('calendario');
  else renderMese(dir);
  if (scorriOggi) requestAnimationFrame(() => scorriAOggi());
}

// ───────────────────────── Benvenuto ─────────────────────────

function testoOggiBreve(g) {
  if (g.lavorato) return g.recupero ? `Oggi lavori ${g.inizio}–${g.fine} (recupero riposo)` : `Oggi lavori ${g.inizio}–${g.fine}`;
  if (g.tipo === 'RS') return g.festa ? `Oggi è ${g.festa}: buon riposo` : 'Oggi è il tuo giorno di riposo';
  return `Oggi: ${C.NOMI_TIPO[g.tipo].toLowerCase()}`;
}

function mostraBenvenuto() {
  const el = $('benvenuto');
  const fa = fascia();
  if (!ui.onboarding) {
    el.innerHTML = `<div class="bv-sfondo ${fa}"><i></i><i></i><i></i></div>
      <div class="bv-contenuto onboarding">
        <img class="bv-icona" src="./icons/icon.svg" alt="">
        <h1 class="bv-t1">Benvenuto in Turni</h1>
        <p class="bv-t2">Turni, straordinari e assenze. Sempre in tasca.</p>
        <ul class="bv-punti">
          <li><span class="bv-pallino ambra"></span><span><b>Straordinari</b> calcolati da soli, minuto per minuto</span></li>
          <li><span class="bv-pallino rosso"></span><span><b>Saldi</b> di CO, FS, 104 e CS sempre aggiornati</span></li>
          <li><span class="bv-pallino verde"></span><span><b>Offline e privato</b>: i dati restano sul tuo iPhone</span></li>
        </ul>
        <label class="bv-campo"><span>Come ti chiami?</span>
          <input id="bvNome" type="text" autocomplete="given-name" autocapitalize="words" maxlength="40" placeholder="Il tuo nome" value="${esc(dati.settings.nome)}"></label>
        <button class="btn pieno-blu" id="bvInizia">Inizia</button>
      </div>`;
    el.classList.add('attivo');
    $('bvInizia').onclick = () => {
      const n = $('bvNome').value.trim();
      ui.onboarding = true;
      salvaUi();
      if (n !== dati.settings.nome) salvaDati({ ...dati, settings: { ...dati.settings, nome: n } });
      chiudiBenvenuto();
    };
    return;
  }
  if (!ui.benvenuto) return;
  const nome = (dati.settings.nome || '').trim();
  oggi = C.oggiIso();
  const g = C.giornoEffettivo(dati, oggi);
  el.innerHTML = `<div class="bv-sfondo ${fa}"><i></i><i></i><i></i></div>
    <div class="bv-contenuto">
      <img class="bv-icona" src="./icons/icon.svg" alt="">
      <p class="bv-t0">${C.saluto(new Date().getHours())}</p>
      <h1 class="bv-t1">Bentornato${nome ? `,<br><span>${esc(nome)}</span>` : ''}</h1>
      <p class="bv-t2">${esc(C.dataEstesa(oggi))}</p>
      <p class="bv-t3">${esc(testoOggiBreve(g))}</p>
    </div>`;
  el.classList.add('attivo');
  const t = setTimeout(chiudiBenvenuto, 2300);
  el.onclick = () => { clearTimeout(t); chiudiBenvenuto(); };
}

function chiudiBenvenuto() {
  const el = $('benvenuto');
  el.onclick = null;
  el.classList.add('esce');
  setTimeout(() => { el.classList.remove('attivo', 'esce'); el.innerHTML = ''; }, 650);
}

// ───────────────────────── Home ─────────────────────────

function anello(progresso, centro) {
  const C2 = 2 * Math.PI * 34;
  return `<div class="anello"><svg viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="40" r="34" class="anello-bg"/>
    <circle cx="40" cy="40" r="34" class="anello-fg" stroke-dasharray="${C2.toFixed(1)}" stroke-dashoffset="${(C2 * (1 - progresso)).toFixed(1)}" transform="rotate(-90 40 40)"/>
  </svg><span>${centro}</span></div>`;
}

function cardOggi(g) {
  const min = minutiAdesso();
  let classe;
  let visual;
  let titolo;
  let stato;
  let azioni;
  if (g.lavorato) {
    classe = 'c-lavoro';
    const s = C.statoTurno(g, min);
    const perc = Math.round(s.progresso * 100);
    visual = anello(s.progresso, s.fase === 'finito' ? '<b class="spunta">✓</b>' : `${perc}%`);
    titolo = `${g.inizio}–${g.fine}`;
    stato = s.fase === 'prima' ? `Inizi tra ${C.durataLeggibile(s.mancano)}`
      : s.fase === 'in corso' ? `Fine turno tra <b>${C.durataLeggibile(s.mancano)}</b>` : 'Turno concluso';
    const pills = [];
    if (g.straord) pills.push(`<span class="pill piu">${C.formatDurata(g.straord, { segno: true })}</span>`);
    if (g.debito) pills.push(`<span class="pill meno">${C.formatDurata(-g.debito)}</span>`);
    if (g.recupero) pills.push('<span class="badge">Recupero</span>');
    if (pills.length) stato += `<span class="oggi-pills">${pills.join('')}</span>`;
    azioni = `<button data-piu="15">+15 min</button><button data-piu="30">+30 min</button><button data-piu="60">+1 h</button>
      ${s.fase !== 'prima' ? '<button data-azione="esco">Esco adesso</button>' : ''}<button data-azione="modifica">Modifica</button>`;
  } else if (g.tipo === 'RS' || g.tipo === 'RR') {
    classe = 'c-riposo';
    visual = `<div class="oggi-icona">${ICONA_FOGLIA}</div>`;
    titolo = g.tipo === 'RR' ? 'Riposo di recupero' : g.festa || 'Giorno di riposo';
    stato = g.tipo === 'RR' ? 'Goditi il recupero' : g.festa ? 'Festività · buon riposo' : 'Buon riposo';
    azioni = `${g.tipo === 'RS' ? '<button data-azione="lavorato">Ho lavorato oggi</button>' : ''}<button data-azione="modifica">Modifica</button>`;
  } else {
    classe = 'c-assenza';
    visual = `<div class="oggi-icona">${g.tipo}</div>`;
    titolo = C.NOMI_TIPO[g.tipo];
    stato = 'Giornata di assenza · goditi la giornata';
    azioni = '<button data-azione="modifica">Modifica</button>';
  }
  return `<div class="oggi-card ${classe}">
    <div class="oggi-top">${visual}
      <div class="oggi-testi"><span class="oggi-label">OGGI${g.festa && g.lavorato ? ` · ${esc(g.festa)}` : ''}</span>
        <span class="oggi-titolo">${esc(titolo)}</span><span class="oggi-stato">${stato}</span></div>
    </div>
    ${g.nota ? `<p class="oggi-nota">${ICONA_NOTA}${esc(g.nota)}</p>` : ''}
    <div class="oggi-azioni">${azioni}</div>
  </div>`;
}

function quando(iso) {
  const n = C.giorniTra(oggi, iso);
  return n === 1 ? 'domani' : `tra ${n} giorni`;
}

function renderHome() {
  oggi = C.oggiIso();
  const ora = new Date().getHours();
  const { y, m } = C.parseIso(oggi);
  const g = C.giornoEffettivo(dati, oggi);
  const r = C.riepilogoMese(dati, y, m);
  const nome = (dati.settings.nome || '').trim();
  const dataLunga = C.dataEstesa(oggi).replace(/ \d{4}$/, '');

  const settimana = [];
  for (let k = 1; k <= 7; k++) {
    const x = C.giornoEffettivo(dati, C.aggiungiGiorni(oggi, k));
    const { classe } = descriviGiorno(x);
    const et = x.lavorato ? x.fine : x.tipo;
    settimana.push(`<button class="sett-g ${classe}" data-iso="${x.iso}" aria-label="${esc(C.dataEstesa(x.iso))}">
      <span class="sg-dow">${C.GIORNI_BREVI[x.dow]}</span><span class="sg-num">${C.parseIso(x.iso).d}</span>
      <span class="sg-et">${esc(et)}</span>${x.straord ? '<i class="sg-pt"></i>' : ''}</button>`);
  }

  const libero = C.prossimoLibero(dati, oggi);
  const festa = C.prossimaFesta(dati, oggi);
  const u = dati.settings.ultimoBackup;
  const ggBackup = u ? Math.floor((Date.now() - Date.parse(u)) / 86400000) : null;
  const backupTesto = ggBackup === null ? 'Mai eseguito' : ggBackup === 0 ? 'Oggi' : ggBackup === 1 ? 'Ieri' : `${ggBackup} giorni fa`;
  const backupAvviso = ggBackup === null || ggBackup > 30;

  const tile = (etich, val, cls = '') => `<button class="tile ${cls}" data-vai="mese"><span class="tile-e">${etich}</span><span class="tile-v">${val}</span></button>`;

  $('homeCorpo').innerHTML = `
    <div class="hero ${fascia(ora)}">
      <p class="hero-data">${esc(dataLunga)}</p>
      <h1>${C.saluto(ora)}${nome ? `,<br><span>${esc(nome)}</span>` : ''}</h1>
    </div>
    ${cardOggi(g)}
    <div class="sez-testa"><h2>${esc(meseNome(y, m))}</h2><button data-vai="mese">Calendario ${CHEVRON}</button></div>
    <div class="tiles">
      ${tile('Straordinario', C.formatDurata(r.straordNetto, { segno: true }), r.straordNetto < 0 ? 'neg' : 'ambra')}
      ${tile('Giorni lavorati', r.giorniLavorati)}
      ${tile(`CO residui ${y}`, r.co ?? '—', r.co !== null && r.co <= 0 ? 'neg' : '')}
      ${tile('Da recuperare', r.riposi, r.riposi > 0 ? 'verde' : r.riposi < 0 ? 'neg' : '')}
    </div>
    <div class="sez-testa"><h2>Prossimi giorni</h2></div>
    <div class="settimana">${settimana.join('')}</div>
    <div class="elenco">
      ${libero ? `<button class="el-riga" data-iso="${libero.iso}"><span class="el-ico verde">${ICONA_FOGLIA}</span>
        <span class="el-t"><span>Prossimo giorno libero</span><small>${esc(C.dataEstesa(libero.iso))}</small></span><span class="el-v">${quando(libero.iso)}</span>${CHEVRON}</button>` : ''}
      ${festa ? `<button class="el-riga" data-iso="${festa.iso}"><span class="el-ico ambra">${ICONA_STELLA}</span>
        <span class="el-t"><span>${esc(festa.festa)}</span><small>${esc(C.dataEstesa(festa.iso))}</small></span><span class="el-v">${quando(festa.iso)}</span>${CHEVRON}</button>` : ''}
      <button class="el-riga" data-vai="mese"><span class="el-ico blu">${ICONA_RECUPERO}</span>
        <span class="el-t"><span>Riposi da recuperare</span><small>Domeniche e festività lavorate, meno gli RR</small></span><span class="el-v">${r.riposi}</span>${CHEVRON}</button>
      <button class="el-riga" data-vai="impostazioni"><span class="el-ico ${backupAvviso ? 'rosso' : 'verde'}">${ICONA_SCUDO}</span>
        <span class="el-t"><span>Backup dei dati</span><small>${backupAvviso ? 'Consigliato: esporta il JSON' : 'Dati al sicuro'}</small></span><span class="el-v">${backupTesto}</span>${CHEVRON}</button>
    </div>`;
}

function azioneRapida(entry, messaggio) {
  if (!entry) { toast('Orario non valido per questa azione'); return; }
  const prima = dati;
  const r = C.provaModifica(dati, oggi, entry);
  if (!r.ok) { toast(r.motivo); return; }
  salvaDati(r.dati);
  vibra();
  const g = C.giornoEffettivo(dati, oggi);
  const extra = g.straord ? ` · ${C.formatDurata(g.straord, { segno: true })}` : g.debito ? ` · ${C.formatDurata(-g.debito)}` : '';
  toast(`${messaggio} ${g.fine}${extra}`, { azione: { etichetta: 'Annulla', fn: () => salvaDati(prima) }, durata: 5000 });
}

function collegaHome() {
  $('homeCorpo').addEventListener('click', (e) => {
    const piu = e.target.closest('[data-piu]');
    if (piu) { azioneRapida(C.entrySpostaFine(dati, oggi, Number(piu.dataset.piu)), 'Fine turno alle'); return; }
    const az = e.target.closest('[data-azione]');
    if (az) {
      const a = az.dataset.azione;
      if (a === 'esco') azioneRapida(C.entryFineAlle(dati, oggi, minutiAdesso()), 'Uscita registrata alle');
      else if (a === 'modifica') apriGiorno(oggi);
      else if (a === 'lavorato') {
        if (tentaModifica(oggi, { lavorato: true, nota: dati.giorni[oggi]?.nota }, { tipo: 'RS+' })) toast('Segnato come lavorato: +1 riposo da recuperare');
      }
      return;
    }
    const iso = e.target.closest('[data-iso]');
    if (iso) { apriGiorno(iso.dataset.iso); return; }
    const vai = e.target.closest('[data-vai]');
    if (vai) {
      if (vai.dataset.vai === 'mese') { const t = C.parseIso(oggi); apriMese(t.y, t.m, { scorriOggi: true }); } else mostraVista(vai.dataset.vai);
    }
  });
}

// ───────────────────────── Calendario ─────────────────────────

function renderMese(direzione = 0) {
  $('titoloMese').textContent = C.capitalizza(C.MESI[vista.m - 1]);
  $('titoloAnno').textContent = vista.y;
  $('modoLista').classList.toggle('attivo', ui.modo === 'lista');
  $('modoGriglia').classList.toggle('attivo', ui.modo === 'griglia');
  $('modoLista').setAttribute('aria-pressed', ui.modo === 'lista');
  $('modoGriglia').setAttribute('aria-pressed', ui.modo === 'griglia');
  renderContatori();
  renderLista(direzione);
}

function card({ etichetta, valore, classe = '', barra = null }) {
  const b = barra === null ? '' : `<div class="barra"><i style="width:${Math.round(Math.min(1, Math.max(0, barra)) * 100)}%"></i></div>`;
  return `<div class="card ${classe}"><span class="etichetta">${etichetta}</span><span class="valore">${valore}</span>${b}</div>`;
}
const statoLimite = (rapporto, pieno) => (pieno ? 'pieno' : rapporto >= 2 / 3 ? 'avviso' : '');

function renderContatori() {
  const r = C.riepilogoMese(dati, vista.y, vista.m);
  const out = [];
  out.push(card({ etichetta: 'Straord. mese', valore: C.formatDurata(r.straordNetto), classe: r.straordNetto < 0 ? 'neg' : 'straord' }));
  out.push(card({ etichetta: 'Giorni lavorati', valore: r.giorniLavorati }));
  out.push(card({ etichetta: 'Riposi RS', valore: r.rs, classe: 'verde' }));
  for (const [t, saldo, usati] of [['CO', r.co, r.coUsati], ['FS', r.fs, r.fsUsati]]) {
    if (saldo === null) {
      out.push(card({ etichetta: `${t} residui ${vista.y}`, valore: '—' }));
    } else {
      const tot = saldo + usati;
      out.push(card({
        etichetta: `${t} residui ${vista.y}`, valore: saldo,
        classe: statoLimite(tot > 0 ? usati / tot : 1, saldo <= 0), barra: tot > 0 ? usati / tot : 1,
      }));
    }
  }
  out.push(card({
    etichetta: `104 · ${C.MESI[vista.m - 1].slice(0, 3)}`, valore: `${r.n104}<small>/${r.lim104}</small>`,
    classe: statoLimite(r.lim104 ? r.n104 / r.lim104 : 1, r.n104 >= r.lim104), barra: r.lim104 ? r.n104 / r.lim104 : 1,
  }));
  out.push(card({
    etichetta: `CS · ${vista.y}`, valore: `${r.cs}<small>/${r.limCS}</small>`,
    classe: statoLimite(r.limCS ? r.cs / r.limCS : 1, r.cs >= r.limCS), barra: r.limCS ? r.cs / r.limCS : 1,
  }));
  out.push(card({ etichetta: 'Da recuperare', valore: r.riposi, classe: r.riposi < 0 ? 'neg' : r.riposi > 0 ? 'verde' : '' }));
  $('contatori').innerHTML = out.join('');
}

function descriviGiorno(g) {
  let testo;
  let sub = '';
  let classe;
  if (g.lavorato) {
    classe = 'lavoro';
    testo = `${g.inizio}–${g.fine}`;
    if (g.recupero) sub = g.festa || 'Domenica';
  } else if (g.tipo === 'RS') {
    classe = 'riposo';
    testo = g.festa ? `RS · ${g.festa}` : 'RS';
    if (!g.festa) sub = 'Riposo';
  } else if (g.tipo === 'RR') {
    classe = 'riposo';
    testo = 'RR';
    sub = C.NOMI_TIPO.RR;
  } else {
    classe = 'assenza';
    testo = g.tipo;
    sub = g.festa ? `${C.NOMI_TIPO[g.tipo]} · ${g.festa}` : C.NOMI_TIPO[g.tipo];
  }
  return { testo, sub, classe };
}

function etichettaAccessibile(g) {
  const { testo, sub } = descriviGiorno(g);
  return [C.dataEstesa(g.iso), testo, sub, g.recupero ? 'recupero riposo' : '',
    g.straord ? `straordinario ${C.formatDurata(g.straord)}` : '', g.debito ? `debito ${C.formatDurata(g.debito)}` : '',
    g.nota ? `nota: ${g.nota}` : ''].filter(Boolean).join(', ');
}

function stripGiorno(g, { separaSettimane = true } = {}) {
  const { d } = C.parseIso(g.iso);
  const { testo, sub, classe } = descriviGiorno(g);
  const pills = [];
  if (g.straord > 0) pills.push(`<span class="pill piu">${C.formatDurata(g.straord, { segno: true })}</span>`);
  if (g.debito > 0) pills.push(`<span class="pill meno">${C.formatDurata(-g.debito)}</span>`);
  const cls = ['giorno', classe];
  if (g.iso === oggi) cls.push('oggi');
  if (separaSettimane && g.dow === 1 && d > 1) cls.push('lun-inizio');
  return `<button class="${cls.join(' ')}" data-iso="${g.iso}" aria-label="${esc(etichettaAccessibile(g))}">
    <span class="g-data"><span class="g-dow">${C.GIORNI_BREVI[g.dow]}</span><span class="g-num">${d}</span></span>
    <span class="g-centro">
      <span class="g-riga1"><span class="g-testo">${esc(testo)}</span>${g.recupero ? '<span class="badge">Recupero</span>' : ''}${g.nota ? ICONA_NOTA : ''}</span>
      ${sub ? `<span class="g-sub">${esc(sub)}</span>` : ''}
    </span>
    <span class="g-dx">${pills.join('')}</span>
  </button>`;
}

function legendaHtml() {
  return `<details class="legenda" id="legenda" ${ui.legenda ? 'open' : ''}><summary>Legenda</summary><div class="legenda-voci">
    <span><i style="background:var(--chiaro)"></i>Lavoro</span>
    <span><i style="background:var(--verde)"></i>RS · RR riposo</span>
    <span><i style="background:var(--rosso)"></i>104 · CO · FS · CS</span>
    <span><i style="background:var(--ambra);border-radius:50%"></i>Straordinario</span>
    <span><i style="background:#FFE1DE;border-radius:50%"></i>Debito</span>
  </div></details>`;
}

function etichettaCella(g) {
  if (g.lavorato) {
    if (g.straord) return { t: C.formatDurata(g.straord, { segno: true }), c: 'piu' };
    if (g.debito) return { t: C.formatDurata(-g.debito), c: 'meno' };
    return { t: g.recupero ? 'Rec.' : '', c: '' };
  }
  if (g.tipo === 'RS') return { t: g.festa ? 'Festa' : 'RS', c: '' };
  return { t: g.tipo, c: '' };
}

function grigliaHtml() {
  const n = C.giorniNelMese(vista.y, vista.m);
  const offset = (C.giornoSettimana(C.iso(vista.y, vista.m, 1)) + 6) % 7;
  const celle = [];
  for (let k = 0; k < offset; k++) celle.push('<span class="cella vuota"></span>');
  const evidenza = [];
  for (let d = 1; d <= n; d++) {
    const g = C.giornoEffettivo(dati, C.iso(vista.y, vista.m, d));
    const { classe } = descriviGiorno(g);
    const e = etichettaCella(g);
    celle.push(`<button class="cella ${classe} ${g.iso === oggi ? 'oggi' : ''}" data-iso="${g.iso}" aria-label="${esc(etichettaAccessibile(g))}">
      <span class="c-num">${d}</span><span class="c-lab ${e.c}">${esc(e.t)}</span>
      ${g.nota ? '<i class="c-nota"></i>' : ''}</button>`);
    if (g.modificato || g.festa) evidenza.push(stripGiorno(g, { separaSettimane: false }));
  }
  return `<div class="griglia">
      <div class="g-intest">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div>
      <div class="g-celle">${celle.join('')}</div>
    </div>
    <div class="sez-testa"><h2>In evidenza</h2></div>
    ${evidenza.length ? evidenza.join('') : '<p class="lista-vuota">Nessuna modifica o festività in questo mese.</p>'}`;
}

function renderLista(direzione = 0) {
  const lista = $('lista');
  let corpo;
  if (ui.modo === 'griglia') {
    corpo = grigliaHtml();
  } else {
    const n = C.giorniNelMese(vista.y, vista.m);
    const righe = [];
    for (let d = 1; d <= n; d++) righe.push(stripGiorno(C.giornoEffettivo(dati, C.iso(vista.y, vista.m, d))));
    corpo = legendaHtml() + righe.join('');
  }
  const scroll = lista.scrollTop;
  lista.innerHTML = `${corpo}
    <button class="btn blu condividi" id="btnCondividiMese">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      Condividi ${esc(meseNome(vista.y, vista.m))}</button>`;
  const leg = $('legenda');
  if (leg) leg.addEventListener('toggle', () => { ui.legenda = leg.open; salvaUi(); });
  if (direzione) {
    lista.scrollTop = 0;
    lista.classList.remove('entra-avanti', 'entra-indietro');
    void lista.offsetWidth;
    lista.classList.add(direzione > 0 ? 'entra-avanti' : 'entra-indietro');
  } else {
    lista.scrollTop = scroll;
  }
}

function scorriAOggi(liscio = false) {
  if (ui.modo === 'griglia') return;
  const lista = $('lista');
  const el = lista.querySelector(`.giorno[data-iso="${oggi}"]`);
  if (!el) return;
  const top = el.offsetTop - lista.offsetTop - 8;
  lista.scrollTo({ top: Math.max(0, top - 60), behavior: liscio ? 'smooth' : 'auto' });
}

function cambiaMese(delta) {
  let { y, m } = vista;
  m += delta;
  if (m < 1) { m = 12; y--; }
  if (m > 12) { m = 1; y++; }
  vista = { y, m };
  renderMese(delta);
}

function vaiAOggi() {
  oggi = C.oggiIso();
  const t = C.parseIso(oggi);
  const dir = Math.sign((t.y - vista.y) * 12 + (t.m - vista.m));
  vista = { y: t.y, m: t.m };
  renderMese(dir);
  requestAnimationFrame(() => scorriAOggi(dir === 0));
}

function cambiaModo(modo) {
  if (ui.modo === modo) return;
  ui.modo = modo;
  salvaUi();
  renderMese();
  $('lista').scrollTop = 0;
  if (modo === 'lista') requestAnimationFrame(() => scorriAOggi());
}

async function condividiMese() {
  const testo = C.testoCondivisioneMese(dati, vista.y, vista.m);
  if (navigator.share) {
    try { await navigator.share({ title: `Turni · ${meseNome(vista.y, vista.m)}`, text: testo }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(testo); toast('Riepilogo copiato negli appunti'); } catch { toast('Condivisione non disponibile'); }
}

// ───────────────────────── Riepilogo annuale ─────────────────────────

function renderRiepilogo() {
  const y = annoRiepilogo;
  const r = C.riepilogoAnno(dati, y);
  const t = r.tot;
  const tOggi = C.parseIso(oggi);
  const note = C.noteAnno(dati, y);
  const coUsati = t.assenze.CO;
  const fsUsate = t.assenze.FS;
  const tile = (etich, val, sub = '', cls = '') => `<div class="tile ${cls}"><span class="tile-e">${etich}</span><span class="tile-v">${val}</span>${sub ? `<span class="tile-s">${sub}</span>` : ''}</div>`;

  const righeMesi = r.mesi.map((x) => {
    const chips = Object.entries(x.assenze).filter(([, v]) => v).map(([k, v]) => `<span class="chip ${k === 'RR' ? 'verde' : 'rosso'}">${k} ${v}</span>`);
    if (x.recuperi) chips.push(`<span class="chip blu">Rec. ${x.recuperi}</span>`);
    const cls = x.straordNetto > 0 ? 'piu' : x.straordNetto < 0 ? 'meno' : 'zero';
    const corrente = y === tOggi.y && x.m === tOggi.m;
    return `<button class="mese-riga ${corrente ? 'corrente' : ''}" data-mese="${x.m}">
      <span class="mr-nome">${C.capitalizza(C.MESI[x.m - 1])}<small>${x.giorniLavorati} gg lavorati</small></span>
      <span class="mr-chips">${chips.join('')}</span>
      <span class="pill ${cls}">${C.formatDurata(x.straordNetto, { segno: true })}</span>${CHEVRON}</button>`;
  }).join('');

  $('riepilogoCorpo').innerHTML = `
    <div class="vista-testa">
      <h1>Riepilogo</h1>
      <div class="anno-switch"><button data-anno="-1" aria-label="Anno precedente">‹</button><strong>${y}</strong><button data-anno="1" aria-label="Anno successivo">›</button></div>
    </div>
    <div class="riep-hero">
      <span class="rh-e">Straordinario netto ${y}</span>
      <span class="rh-v ${t.straordNetto < 0 ? 'neg' : ''}">${C.formatDurata(t.straordNetto, { segno: true })}</span>
      <span class="rh-s">Straordinari ${C.formatDurata(t.straordLordo, { segno: true })} · debiti ${C.formatDurata(-t.debito)}</span>
    </div>
    <div class="tiles">
      ${tile('Giorni lavorati', t.giorniLavorati)}
      ${tile('Riposi lavorati', t.recuperi, `${t.assenze.RR} RR fruiti`, 'verde')}
      ${tile('CO usati', coUsati, r.co === null ? '' : `residui a fine anno: ${r.co}`, r.co !== null && r.co <= 0 ? 'neg' : '')}
      ${tile('FS usate', fsUsate, r.fs === null ? '' : `residue a fine anno: ${r.fs}`)}
      ${tile('Congedo straord.', `${r.cs}<small>/${r.limCS}</small>`, '', r.cs >= r.limCS ? 'neg' : '')}
      ${tile('Permessi 104', t.assenze['104'], 'nell\'anno')}
    </div>
    <div class="sez-testa"><h2>Mesi</h2></div>
    <div class="elenco mesi">${righeMesi}</div>
    <div class="sez-testa"><h2>Note</h2></div>
    ${note.length ? `<div class="elenco">${note.map((n) => `<button class="el-riga" data-iso="${n.iso}">
        <span class="el-t"><span>${esc(n.nota)}</span><small>${esc(C.dataEstesa(n.iso))}</small></span>${CHEVRON}</button>`).join('')}</div>`
    : `<p class="lista-vuota">Nessuna nota nel ${y}. Puoi aggiungerne una a ogni giorno.</p>`}`;
}

function collegaRiepilogo() {
  $('riepilogoCorpo').addEventListener('click', (e) => {
    const a = e.target.closest('[data-anno]');
    if (a) { annoRiepilogo += Number(a.dataset.anno); renderRiepilogo(); return; }
    const m = e.target.closest('[data-mese]');
    if (m) { apriMese(annoRiepilogo, Number(m.dataset.mese)); return; }
    const d = e.target.closest('[data-iso]');
    if (d) apriGiorno(d.dataset.iso);
  });
}

// ───────────────────────── Foglio (bottom sheet) ─────────────────────────

function apriFoglio(el) {
  el.classList.add('aperto');
  $('velo').classList.add('attivo');
  foglioAperto = el;
}
function chiudiFoglio() {
  if (!foglioAperto) return;
  document.activeElement?.blur?.();
  foglioAperto.classList.remove('aperto');
  $('velo').classList.remove('attivo');
  isoAperto = null;
  foglioAperto = null;
}

function abilitaTrascinamento(foglio) {
  let y0 = null;
  let dy = 0;
  let t0 = 0;
  let id = null;
  foglio.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.maniglia-area, .f-testa') || e.target.closest('button, input, select, textarea')) return;
    y0 = e.clientY; dy = 0; t0 = performance.now(); id = e.pointerId;
    foglio.classList.add('trascina');
    try { foglio.setPointerCapture(id); } catch { /* niente */ }
  });
  foglio.addEventListener('pointermove', (e) => {
    if (y0 === null || e.pointerId !== id) return;
    dy = Math.max(0, e.clientY - y0);
    foglio.style.transform = `translateY(${dy}px)`;
  });
  const fine = (e) => {
    if (y0 === null || e.pointerId !== id) return;
    foglio.classList.remove('trascina');
    foglio.style.transform = '';
    const vel = dy / Math.max(1, performance.now() - t0);
    if (dy > 110 || (dy > 30 && vel > 0.5)) chiudiFoglio();
    y0 = null;
  };
  foglio.addEventListener('pointerup', fine);
  foglio.addEventListener('pointercancel', fine);
}

// ───────────────────────── Dettaglio giorno ─────────────────────────

function apriGiorno(iso) {
  isoAperto = iso;
  renderFoglioGiorno();
  $('corpoGiorno').scrollTop = 0;
  apriFoglio($('foglioGiorno'));
}

const ETICHETTE = { LAVORO: 'Lavoro', RS: 'Riposo', RR: 'RR', 104: '104', CO: 'CO', FS: 'FS', CS: 'CS' };
const classeTipo = (t) => (t === 'LAVORO' ? 't-lavoro' : t === 'RS' || t === 'RR' ? 't-riposo' : 't-assenza');

function renderFoglioGiorno() {
  const iso = isoAperto;
  const g = C.giornoEffettivo(dati, iso);
  const st = dati.settings;
  const opzioni = g.baseTipo === 'LAVORO' ? ['LAVORO', 'RR', '104', 'CO', 'FS', 'CS'] : ['RS', 'CS'];
  const attivo = g.baseTipo === 'RS' && g.lavorato ? 'RS' : g.tipo;
  const sotto = [g.festa, g.baseTipo === 'RS' && !g.festa ? 'Domenica · riposo' : '', g.baseTipo === 'LAVORO' ? `Giorno lavorativo · base ${st.orarioBaseInizio}–${st.orarioBaseFine}` : '']
    .filter(Boolean).join(' · ');

  const seg = opzioni.map((t) => {
    const motivo = t === attivo ? null : C.motivoBlocco(dati, iso, t);
    return `<button class="seg ${t === attivo ? `attivo ${classeTipo(t)}` : ''} ${motivo ? 'bloccato' : ''}" data-tipo="${t}"
      ${motivo ? `aria-disabled="true" data-motivo="${esc(motivo)}"` : ''} aria-pressed="${t === attivo}">${ETICHETTE[t]}</button>`;
  }).join('');

  let html = `<div class="f-testa"><div><h2 id="titoloGiorno">${esc(C.dataEstesa(iso))}</h2><p>${esc(sotto)}</p></div>
    <button class="chiudi" data-azione="chiudi" aria-label="Chiudi">${ICONA_X}</button></div>
    <div class="segmenti" role="group" aria-label="Tipo di giornata">${seg}</div>
    <p class="motivo" id="motivo" role="alert"></p>`;

  if (g.baseTipo === 'RS' && g.tipo === 'RS') {
    html += `<div class="gruppo"><div class="riga"><label for="tgLavorato">Ho lavorato (recupero riposo)</label>
      <span class="switch"><input type="checkbox" role="switch" id="tgLavorato" ${g.lavorato ? 'checked' : ''}><span></span></span></div></div>
      <p class="gruppo-nota">${g.lavorato ? `Non è straordinario: vale +1 ai riposi da recuperare. I minuti dopo le ${esc(st.orarioBaseFine)} contano anche come straordinario del mese.` : 'Attivalo se hai lavorato in questo giorno di riposo.'}</p>`;
  }

  if (g.lavorato) {
    html += `<div class="gruppo-titolo">Orario</div>
      <div class="gruppo">
        <div class="riga"><label for="inInizio">Inizio</label><input type="time" id="inInizio" value="${g.inizio}" required></div>
        <div class="riga"><label for="inStraord">Straordinario <span class="suff">(ore.minuti)</span></label>
          <input type="text" id="inStraord" inputmode="decimal" autocomplete="off" placeholder="es. 1.20" value="${C.formatDurataInput(C.parseOra(g.fine) - C.parseOra(st.orarioBaseFine))}"></div>
        <div class="riga"><label for="inFine">Fine giornata</label><input type="time" id="inFine" value="${g.fine}" required></div>
      </div>
      <p class="msg-errore" id="errOrari" role="alert"></p>
      <p class="info-min" id="infoMin"></p>`;
  } else if (C.ASSENZE.includes(g.tipo)) {
    html += `<p class="descr-tipo">${esc(C.NOMI_TIPO[g.tipo])}: giornata intera, senza orario e senza straordinario.</p>
      <div class="gruppo-titolo">Più giorni</div>
      <div class="gruppo"><div class="riga"><label for="inFino">Applica fino al…</label>
        <input type="date" id="inFino" min="${C.aggiungiGiorni(iso, 1)}"></div></div>
      <p class="gruppo-nota">${g.tipo === 'CS' ? 'Il CS include tutti i giorni, anche domeniche e festività.' : 'Domeniche e festività vengono saltate.'}</p>
      <button class="btn blu" id="btnIntervallo">Applica ${esc(g.tipo)} all'intervallo</button>`;
  } else if (g.tipo === 'RR') {
    html += '<p class="descr-tipo">Riposo di recupero: usa uno dei riposi accumulati lavorando di domenica o in festività.</p>';
  }

  html += `<div class="gruppo-titolo">Nota</div>
    <textarea class="nota" id="inNota" rows="3" placeholder="Aggiungi una nota…" maxlength="2000">${esc(g.nota)}</textarea>
    <div style="height:1rem"></div>
    <button class="btn rosso" id="btnRipristina" ${g.modificato ? '' : 'disabled'}>Ripristina giornata base</button>`;

  $('corpoGiorno').innerHTML = html;
  collegaFoglioGiorno(iso, g);
}

function mostraMotivo(testo) {
  const m = $('motivo');
  if (!m || !foglioAperto) { toast(testo); return; }
  m.textContent = testo;
  vibra();
}

function tentaModifica(iso, entry, ctx = {}, opzioni = {}) {
  const r = C.provaModifica(dati, iso, entry, ctx);
  if (!r.ok) { mostraMotivo(r.motivo); return false; }
  salvaDati(r.dati, opzioni);
  return true;
}

function collegaFoglioGiorno(iso, g) {
  const corpo = $('corpoGiorno');
  const nota = () => dati.giorni[iso]?.nota;

  corpo.querySelector('[data-azione="chiudi"]').onclick = chiudiFoglio;

  corpo.querySelectorAll('.seg').forEach((b) => {
    b.onclick = () => {
      const t = b.dataset.tipo;
      if (b.dataset.motivo) { mostraMotivo(`${ETICHETTE[t]}: ${b.dataset.motivo}`); return; }
      if (b.classList.contains('attivo')) return;
      const entry = t === 'LAVORO' || t === 'RS' ? { nota: nota() } : { tipo: t, nota: nota() };
      tentaModifica(iso, entry, { tipo: t }, { aggiornaFoglio: true });
    };
  });

  const tg = $('tgLavorato');
  if (tg) {
    tg.onchange = () => {
      const entry = tg.checked ? { lavorato: true, nota: nota() } : { nota: nota() };
      if (!tentaModifica(iso, entry, { tipo: tg.checked ? 'RS+' : 'RS-' }, { aggiornaFoglio: true })) tg.checked = !tg.checked;
    };
  }

  if (g.lavorato) collegaOrari(iso);

  const btnInt = $('btnIntervallo');
  if (btnInt) {
    btnInt.onclick = async () => {
      const a = $('inFino').value;
      if (!a) { mostraMotivo('Scegli la data finale'); $('inFino').focus(); return; }
      const tipo = C.giornoEffettivo(dati, iso).tipo;
      const r = C.pianificaIntervallo(dati, iso, a, tipo);
      if (!r.ok) { await dialogo({ titolo: 'Impossibile', testo: r.errore, azioni: [{ etichetta: 'OK', valore: true, stile: 'primario' }] }); return; }
      const conf = await dialogo({
        titolo: `${tipo} fino al ${C.formatDataBreve(a)}`, testo: r.riepilogo,
        azioni: [{ etichetta: 'Annulla', valore: false }, { etichetta: 'Conferma', valore: true, stile: 'primario' }],
      });
      if (!conf) return;
      const prima = dati;
      salvaDati(r.dati, { aggiornaFoglio: true });
      toast(`${r.nuovi.length} ${r.nuovi.length === 1 ? 'giorno inserito' : 'giorni inseriti'}`, {
        azione: { etichetta: 'Annulla', fn: () => salvaDati(prima, { aggiornaFoglio: true }) }, durata: 8000,
      });
    };
  }

  let timerNota = null;
  $('inNota').addEventListener('input', (e) => {
    clearTimeout(timerNota);
    const valore = e.target.value;
    timerNota = setTimeout(() => {
      const ov = dati.giorni[iso] || {};
      const r = C.provaModifica(dati, iso, { ...ov, nota: valore });
      if (r.ok) { salvaDati(r.dati); aggiornaRipristina(iso); }
    }, 350);
  });

  $('btnRipristina').onclick = () => {
    clearTimeout(timerNota);
    const prima = dati;
    if (tentaModifica(iso, null, { tipo: 'base' }, { aggiornaFoglio: true })) {
      toast('Giornata ripristinata', { azione: { etichetta: 'Annulla', fn: () => salvaDati(prima, { aggiornaFoglio: true }) } });
    }
  };
}

function aggiornaRipristina(iso) {
  const b = $('btnRipristina');
  if (b) b.disabled = !dati.giorni[iso];
}

function collegaOrari(iso) {
  const inI = $('inInizio');
  const inF = $('inFine');
  const inS = $('inStraord');
  const err = $('errOrari');
  const soglia = () => C.parseOra(dati.settings.orarioBaseFine);
  let timerErr = null;

  const errore = (campo, testo, subito = true) => {
    clearTimeout(timerErr);
    const mostra = () => {
      [inI, inF, inS].forEach((c) => c.classList.toggle('errore-campo', c === campo));
      err.textContent = testo;
    };
    if (subito) mostra(); else timerErr = setTimeout(mostra, 700);
  };
  const pulisci = () => {
    clearTimeout(timerErr);
    [inI, inF, inS].forEach((c) => c.classList.remove('errore-campo'));
    err.textContent = '';
  };

  const aggiornaInfo = () => {
    const g = C.giornoEffettivo(dati, iso);
    const parti = [];
    if (g.straord) parti.push(`Straordinario <b class="piu">${C.formatDurata(g.straord, { segno: true })}</b>`);
    if (g.debito) parti.push(`Debito <b class="meno">${C.formatDurata(-g.debito)}</b> · si sottrae dallo straordinario del mese`);
    if (!parti.length) parti.push(g.recupero ? 'Nessuno straordinario · +1 riposo da recuperare' : 'Orario base · nessuno straordinario');
    else if (g.recupero) parti.push('+1 riposo da recuperare');
    $('infoMin').innerHTML = parti.join('<br>');
  };

  const salvaOrari = () => {
    const ov = dati.giorni[iso] || {};
    const r = C.provaModifica(dati, iso, { ...ov, inizio: inI.value, fine: inF.value });
    if (!r.ok) { errore(null, r.motivo); return; }
    salvaDati(r.dati);
    aggiornaInfo();
    aggiornaRipristina(iso);
  };

  inS.addEventListener('input', () => {
    const r = C.parseDurata(inS.value);
    if (!r.ok) { errore(inS, r.errore, false); return; }
    const f = soglia() + r.minuti;
    if (f >= 24 * 60) { errore(inS, 'Lo straordinario supera la mezzanotte', false); return; }
    const i = C.parseOra(inI.value);
    if (i !== null && f <= i) { errore(inS, 'La fine deve essere dopo l\'inizio', false); return; }
    pulisci();
    inF.value = C.formatOra(f);
    salvaOrari();
  });
  inS.addEventListener('blur', () => {
    const r = C.parseDurata(inS.value);
    if (!r.ok) errore(inS, r.errore, true);
  });

  inF.addEventListener('input', () => {
    const f = C.parseOra(inF.value);
    if (f === null) return;
    const i = C.parseOra(inI.value);
    if (i !== null && f <= i) { errore(inF, 'La fine deve essere dopo l\'inizio'); return; }
    pulisci();
    inS.value = f > soglia() ? C.formatDurataInput(f - soglia()) : '';
    salvaOrari();
  });
  inI.addEventListener('input', () => {
    const i = C.parseOra(inI.value);
    if (i === null) return;
    const f = C.parseOra(inF.value);
    if (f !== null && f <= i) { errore(inI, 'L\'inizio deve precedere la fine'); return; }
    pulisci();
    salvaOrari();
  });
  for (const campo of [inI, inF]) {
    campo.addEventListener('blur', () => {
      if (!campo.value) {
        const g = C.giornoEffettivo(dati, iso);
        campo.value = campo === inI ? g.inizio : g.fine;
        pulisci();
      }
    });
  }
  aggiornaInfo();
}

// ───────────────────────── Impostazioni ─────────────────────────

function rigaNumero(k, etichetta, suff = '') {
  return `<div class="riga"><label for="set-${k}">${etichetta}</label>
    <input type="number" inputmode="numeric" pattern="[0-9]*" min="0" step="1" id="set-${k}" data-k="${k}" value="${dati.settings[k]}">
    ${suff ? `<span class="suff">${suff}</span>` : ''}</div>`;
}

function testoUltimoBackup() {
  const u = dati.settings.ultimoBackup;
  if (!u) return 'Nessun backup esportato finora';
  const d = new Date(u);
  return `Ultimo backup: ${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

function renderImpostazioni() {
  const st = dati.settings;
  const p = st.santoPatrono || { giorno: '', mese: '', nome: '' };
  const pre = S.leggiPreImport();
  const opzGiorni = ['<option value="">—</option>', ...Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${p.giorno === i + 1 ? 'selected' : ''}>${i + 1}</option>`)].join('');
  const opzMesi = ['<option value="">—</option>', ...C.MESI.map((m, i) => `<option value="${i + 1}" ${p.mese === i + 1 ? 'selected' : ''}>${m}</option>`)].join('');

  $('corpoImpostazioni').innerHTML = `
    <div class="vista-testa"><h1>Impostazioni</h1></div>
    <div id="avvisiImpostazioni"></div>

    <div class="gruppo-titolo">Profilo</div>
    <div class="gruppo">
      <div class="riga"><label for="set-nome">Il tuo nome</label><input type="text" id="set-nome" placeholder="per il saluto" maxlength="40" autocapitalize="words" value="${esc(st.nome)}" style="text-align:right"></div>
      <div class="riga"><label for="set-benvenuto">Schermata di benvenuto</label>
        <span class="switch"><input type="checkbox" role="switch" id="set-benvenuto" ${ui.benvenuto ? 'checked' : ''}><span></span></span></div>
    </div>

    <div class="gruppo-titolo">Orario base</div>
    <div class="gruppo">
      <div class="riga"><label for="set-orarioBaseInizio">Inizio</label><input type="time" id="set-orarioBaseInizio" data-k="orarioBaseInizio" value="${st.orarioBaseInizio}"></div>
      <div class="riga"><label for="set-orarioBaseFine">Fine</label><input type="time" id="set-orarioBaseFine" data-k="orarioBaseFine" value="${st.orarioBaseFine}"></div>
    </div>
    <p class="gruppo-nota">Vale per tutti i giorni non modificati. Lo straordinario conta solo dopo l'orario di fine.</p>

    <div class="gruppo-titolo">Congedo ordinario (CO)</div>
    <div class="gruppo">
      ${rigaNumero('coSaldoIniziale', 'Saldo iniziale', 'gg')}
      <div class="riga"><label for="set-coSaldoInizialeData">Alla data</label><input type="date" id="set-coSaldoInizialeData" data-k="coSaldoInizialeData" value="${st.coSaldoInizialeData}"></div>
      ${rigaNumero('coRicaricaAnnua', 'Ricarica annua', 'gg')}
    </div>
    <p class="gruppo-nota">Solo CO e FS inseriti da questa data in poi scalano il saldo.</p>

    <div class="gruppo-titolo">Festività soppresse (FS)</div>
    <div class="gruppo">
      ${rigaNumero('fsSaldoIniziale', 'Saldo iniziale', 'gg')}
      ${rigaNumero('fsRicaricaAnnua', 'Ricarica annua', 'gg')}
      ${rigaNumero('ricaricheDalAnno', 'Ricariche dal 1° gennaio')}
    </div>
    <p class="gruppo-nota">Le ricariche CO e FS si aggiungono ogni 1° gennaio a partire dall'anno indicato. Il residuo si riporta.</p>

    <div class="gruppo-titolo">Limiti</div>
    <div class="gruppo">
      ${rigaNumero('limite104Mensile', 'Permessi 104 al mese', 'gg')}
      ${rigaNumero('limiteCSAnnuo', 'Congedo straord. all\'anno', 'gg')}
    </div>

    <div class="gruppo-titolo">Santo Patrono</div>
    <div class="gruppo">
      <div class="riga"><label for="pat-nome">Nome</label><input type="text" id="pat-nome" placeholder="es. San Gennaro" maxlength="60" value="${esc(p.nome)}" style="text-align:right"></div>
      <div class="riga"><label for="pat-giorno">Giorno</label><select id="pat-giorno">${opzGiorni}</select></div>
      <div class="riga"><label for="pat-mese">Mese</label><select id="pat-mese">${opzMesi}</select></div>
    </div>
    <p class="gruppo-nota">Se impostato, diventa un giorno di riposo (RS) ogni anno.</p>

    <div class="gruppo-titolo">Dati e backup</div>
    <p class="gruppo-nota" style="margin:0 .25rem .625rem">${esc(testoUltimoBackup())}</p>
    <button class="btn blu" id="btnEsporta">Esporta JSON</button>
    <button class="btn blu" id="btnImporta">Importa JSON</button>
    ${pre ? '<button class="btn blu" id="btnPreImport">Ripristina i dati precedenti all\'ultimo import</button>' : ''}
    <div style="height:.75rem"></div>
    <button class="btn rosso" id="btnResetMese">Reset ${esc(meseNome(vista.y, vista.m))}</button>
    <button class="btn rosso" id="btnCancellaTutto">Cancella tutto</button>

    <p class="versione">Turni · versione ${VERSIONE}<br><a href="./tests.html" style="color:var(--testo3)">Test automatici</a></p>`;

  aggiornaAvvisiImpostazioni();
  collegaImpostazioni();
}

function aggiornaAvvisiImpostazioni() {
  const box = $('avvisiImpostazioni');
  if (!box) return;
  const out = [];
  const u = dati.settings.ultimoBackup;
  const giorni = u ? (Date.now() - Date.parse(u)) / 86400000 : Infinity;
  if (giorni > 30) {
    out.push(`<div class="avviso-box">${u ? `Sono passati ${Math.floor(giorni)} giorni dall'ultimo backup.` : 'Non hai ancora fatto un backup.'} Ti consiglio di usare «Esporta JSON» e salvarlo su File / iCloud Drive.</div>`);
  }
  const v = [...C.trovaViolazioni(dati).values()];
  if (v.length) {
    const msg = [...new Set(v.map((x) => {
      if (x.tipo === 'POS') return `${C.formatDataBreve(x.data)}: assenza o RR su un giorno non lavorativo`;
      if (x.tipo === 'RIF') return `${C.formatDataBreve(x.data)}: ${x.assenza} precedente alla data del saldo iniziale`;
      if (x.tipo === 'RR') return 'Riposi da recuperare sotto zero';
      return C.messaggioViolazione(x, dati);
    }))];
    out.push(`<div class="avviso-box rosso">Ci sono dati incoerenti con le impostazioni attuali:<ul>${msg.slice(0, 6).map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div>`);
  }
  box.innerHTML = out.join('');
}

function aggiornaSettings(patch) {
  salvaDati({ ...dati, settings: { ...dati.settings, ...patch } });
}

function collegaImpostazioni() {
  const corpo = $('corpoImpostazioni');

  corpo.querySelectorAll('[data-k]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const k = inp.dataset.k;
      const st = dati.settings;
      const ripristina = (msg) => { inp.value = st[k]; toast(msg); };
      if (inp.type === 'number') {
        const n = Number(inp.value);
        const max = k === 'ricaricheDalAnno' ? 2200 : k === 'limite104Mensile' ? 31 : 1000;
        const min = k === 'ricaricheDalAnno' ? 1900 : 0;
        if (inp.value === '' || !Number.isInteger(n) || n < min || n > max) return ripristina('Valore non valido');
        aggiornaSettings({ [k]: n });
      } else if (inp.type === 'time') {
        const v = C.parseOra(inp.value);
        if (v === null) return ripristina('Orario non valido');
        const ini = k === 'orarioBaseInizio' ? v : C.parseOra(st.orarioBaseInizio);
        const fin = k === 'orarioBaseFine' ? v : C.parseOra(st.orarioBaseFine);
        if (fin <= ini) return ripristina('La fine deve essere dopo l\'inizio');
        aggiornaSettings({ [k]: inp.value });
      } else if (inp.type === 'date') {
        if (!C.isoValida(inp.value)) return ripristina('Data non valida');
        aggiornaSettings({ [k]: inp.value });
      }
    });
  });

  $('set-nome').addEventListener('change', (e) => aggiornaSettings({ nome: e.target.value.trim().slice(0, 40) }));
  $('set-benvenuto').addEventListener('change', (e) => { ui.benvenuto = e.target.checked; salvaUi(); });

  const salvaPatrono = () => {
    const g = Number($('pat-giorno').value);
    const m = Number($('pat-mese').value);
    const nome = $('pat-nome').value.trim();
    if (!g || !m) { aggiornaSettings({ santoPatrono: null }); return; }
    if (g > C.giorniNelMese(2024, m)) { toast(`Il ${g} ${C.MESI[m - 1]} non esiste`); return; }
    aggiornaSettings({ santoPatrono: { giorno: g, mese: m, nome } });
  };
  ['pat-giorno', 'pat-mese', 'pat-nome'].forEach((id) => $(id).addEventListener('change', salvaPatrono));

  $('btnEsporta').onclick = esportaDati;
  $('btnImporta').onclick = () => { $('fileImport').value = ''; $('fileImport').click(); };
  const bp = $('btnPreImport');
  if (bp) bp.onclick = ripristinaPreImport;
  $('btnResetMese').onclick = resetMeseVisualizzato;
  $('btnCancellaTutto').onclick = cancellaTutto;
}

const rinfrescaImpostazioni = () => { if (vistaAttiva === 'impostazioni') renderImpostazioni(); };

async function esportaDati() {
  let esito;
  try { esito = await S.esporta(dati); } catch { toast('Esportazione non riuscita'); return; }
  if (esito === 'annullato') return;
  aggiornaSettings({ ultimoBackup: new Date().toISOString() });
  rinfrescaImpostazioni();
  toast(esito === 'condiviso' ? 'Backup esportato' : 'Backup scaricato');
}

async function importaFile(file) {
  if (!file) return;
  let testo;
  try { testo = await file.text(); } catch { testo = ''; }
  const r = S.leggiBackup(testo);
  if (!r.ok) {
    await dialogo({ titolo: 'File non valido', testo: `${r.errore}. Nessun dato è stato modificato.`, azioni: [{ etichetta: 'OK', valore: true, stile: 'primario' }] });
    return;
  }
  const n = Object.keys(r.dati.giorni).length;
  const ok = await dialogo({
    titolo: 'Importare il backup?',
    testo: `Questo sostituirà tutti i dati attuali (${n} giorni modificati nel file). Una copia dei dati attuali verrà conservata.`,
    azioni: [{ etichetta: 'Annulla', valore: false }, { etichetta: 'Importa', valore: true, stile: 'pericolo' }],
  });
  if (!ok) return;
  const prima = dati;
  S.salvaPreImport(prima);
  salvaDati(r.dati);
  rinfrescaImpostazioni();
  toast('Dati importati', { azione: { etichetta: 'Annulla', fn: () => { salvaDati(prima); rinfrescaImpostazioni(); } }, durata: 10000 });
}

async function ripristinaPreImport() {
  const pre = S.leggiPreImport();
  if (!pre) return;
  const quando2 = new Date(pre.salvatoIl).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' });
  const ok = await dialogo({
    titolo: 'Ripristinare i dati precedenti?',
    testo: `Torneranno i dati com'erano prima dell'import del ${quando2}. I dati attuali verranno sostituiti.`,
    azioni: [{ etichetta: 'Annulla', valore: false }, { etichetta: 'Ripristina', valore: true, stile: 'pericolo' }],
  });
  if (!ok) return;
  S.salvaPreImport(dati);
  salvaDati(pre.dati);
  rinfrescaImpostazioni();
  toast('Dati ripristinati');
}

async function resetMeseVisualizzato() {
  const nome = meseNome(vista.y, vista.m);
  const ok = await dialogo({
    titolo: `Azzerare ${C.MESI[vista.m - 1]} ${vista.y}?`,
    testo: 'Il mese torna alla programmazione base: verranno cancellati modifiche, straordinari, assenze e note di questo mese. I saldi si ricalcolano da soli.',
    azioni: [{ etichetta: 'Annulla', valore: false }, { etichetta: 'Azzera', valore: true, stile: 'pericolo' }],
  });
  if (!ok) return;
  const r = C.resetMese(dati, vista.y, vista.m);
  salvaDati(r.dati);
  toast(`${nome} azzerato`, {
    durata: 10000,
    azione: { etichetta: 'Annulla', fn: () => salvaDati({ ...dati, giorni: { ...dati.giorni, ...r.rimossi } }) },
  });
}

async function cancellaTutto() {
  const ok = await dialogo({
    titolo: 'Cancellare tutto?',
    testo: 'Verranno eliminati tutti i giorni modificati e le impostazioni. Operazione irreversibile: esporta prima un backup. Per confermare scrivi CANCELLA.',
    richiedi: 'CANCELLA',
    azioni: [{ etichetta: 'Annulla', valore: false }, { etichetta: 'Cancella', valore: true, stile: 'pericolo', conferma: true }],
  });
  if (!ok) return;
  S.cancellaPreImport();
  salvaDati(C.nuoviDati());
  rinfrescaImpostazioni();
  toast('Tutti i dati sono stati cancellati');
}

// ───────────────────────── Dialoghi, toast, selettore mese ─────────────────────────

function dialogo({ titolo, testo = '', html = '', azioni, richiedi = null }) {
  return new Promise((resolve) => {
    const el = $('dialogo');
    el.innerHTML = `<div class="d-box"><div class="d-corpo"><h3>${esc(titolo)}</h3>${testo ? `<p>${esc(testo)}</p>` : ''}${html}
      ${richiedi ? `<input id="dInput" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="${esc(richiedi)}">` : ''}</div>
      <div class="d-azioni">${azioni.map((a, i) => `<button data-i="${i}" class="${a.stile || ''}" ${a.conferma && richiedi ? 'disabled' : ''}>${esc(a.etichetta)}</button>`).join('')}</div></div>`;
    el.classList.add('attivo');
    const tasti = (e) => { if (e.key === 'Escape') chiudi(null); };
    const chiudi = (v) => {
      el.classList.remove('attivo');
      el.onclick = null;
      document.removeEventListener('keydown', tasti);
      resolve(v);
    };
    document.addEventListener('keydown', tasti);
    const inp = el.querySelector('#dInput');
    if (inp) {
      const idx = azioni.findIndex((a) => a.conferma);
      const btn = el.querySelector(`button[data-i="${idx}"]`);
      inp.addEventListener('input', () => { btn.disabled = inp.value.trim().toUpperCase() !== richiedi; });
      setTimeout(() => inp.focus(), 50);
    }
    el.onclick = (e) => {
      const b = e.target.closest('button[data-i]');
      if (b && !b.disabled) chiudi(azioni[Number(b.dataset.i)].valore);
      else if (e.target === el) chiudi(null);
    };
  });
}

function apriSelettoreMese() {
  const el = $('dialogo');
  let anno = vista.y;
  const t = C.parseIso(oggi);
  const disegna = () => {
    el.innerHTML = `<div class="d-box"><div class="d-corpo">
      <div class="picker-anno"><button data-anno="-1" aria-label="Anno precedente">‹</button><strong>${anno}</strong><button data-anno="1" aria-label="Anno successivo">›</button></div>
      <div class="picker-mesi">${C.MESI.map((m, i) => `<button data-mese="${i + 1}" class="${anno === vista.y && i + 1 === vista.m ? 'sel' : ''} ${anno === t.y && i + 1 === t.m ? 'ora' : ''}">${m.slice(0, 3)}</button>`).join('')}</div>
      </div><div class="d-azioni"><button data-chiudi>Chiudi</button></div></div>`;
  };
  disegna();
  el.classList.add('attivo');
  el.onclick = (e) => {
    const a = e.target.closest('[data-anno]');
    const m = e.target.closest('[data-mese]');
    if (a) { anno += Number(a.dataset.anno); disegna(); return; }
    if (m) apriMese(anno, Number(m.dataset.mese), { scorriOggi: anno === t.y && Number(m.dataset.mese) === t.m });
    if (m || e.target.closest('[data-chiudi]') || e.target === el) { el.classList.remove('attivo'); el.onclick = null; }
  };
}

let timerToast = null;
function toast(testo, { azione = null, durata = 3000 } = {}) {
  const el = $('toast');
  clearTimeout(timerToast);
  el.innerHTML = `<span>${esc(testo)}</span>${azione ? `<button>${esc(azione.etichetta)}</button>` : ''}`;
  if (azione) {
    el.querySelector('button').onclick = () => {
      el.classList.remove('attivo');
      azione.fn();
    };
  }
  el.classList.add('attivo');
  timerToast = setTimeout(() => el.classList.remove('attivo'), durata);
}

// ───────────────────────── Service worker e aggiornamenti ─────────────────────────

function registraServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  let aggiornamentoRichiesto = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (aggiornamentoRichiesto) location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const mostraBanner = () => {
      $('banner').classList.add('attivo');
      $('btnAggiorna').onclick = () => {
        aggiornamentoRichiesto = true;
        $('btnAggiorna').textContent = '…';
        if (reg.waiting) reg.waiting.postMessage({ tipo: 'SKIP_WAITING' });
        else location.reload();
      };
    };
    if (reg.waiting && navigator.serviceWorker.controller) mostraBanner();
    reg.addEventListener('updatefound', () => {
      const nuovo = reg.installing;
      if (!nuovo) return;
      nuovo.addEventListener('statechange', () => {
        if (nuovo.state === 'installed' && navigator.serviceWorker.controller) mostraBanner();
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => { /* offline o non supportato */ });
}

// ───────────────────────── Avvio ─────────────────────────

function collegaEventi() {
  document.querySelectorAll('.tabbar button').forEach((b) => { b.onclick = () => mostraVista(b.dataset.vista); });
  $('btnPrev').onclick = () => cambiaMese(-1);
  $('btnNext').onclick = () => cambiaMese(1);
  $('btnOggi').onclick = vaiAOggi;
  $('modoLista').onclick = () => cambiaModo('lista');
  $('modoGriglia').onclick = () => cambiaModo('griglia');
  $('titolo').onclick = apriSelettoreMese;
  $('velo').onclick = chiudiFoglio;
  $('fileImport').addEventListener('change', (e) => importaFile(e.target.files?.[0]));

  $('lista').addEventListener('click', (e) => {
    if (e.target.closest('#btnCondividiMese')) { condividiMese(); return; }
    const b = e.target.closest('[data-iso]');
    if (b) apriGiorno(b.dataset.iso);
  });

  // Swipe orizzontale per cambiare mese
  let x0 = null;
  let y0 = 0;
  let t0 = 0;
  $('lista').addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
  }, { passive: true });
  $('lista').addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Date.now() - t0 > 700) return;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) cambiaMese(dx < 0 ? 1 : -1);
  }, { passive: true });

  abilitaTrascinamento($('foglioGiorno'));
  collegaHome();
  collegaRiepilogo();

  document.addEventListener('keydown', (e) => {
    if ($('dialogo').classList.contains('attivo')) return;
    if (e.key === 'Escape') chiudiFoglio();
    if (!foglioAperto && vistaAttiva === 'calendario' && e.target === document.body) {
      if (e.key === 'ArrowLeft') cambiaMese(-1);
      if (e.key === 'ArrowRight') cambiaMese(1);
    }
  });

  // Ritorno in primo piano: aggiorna "oggi" e, dopo una lunga assenza, saluta di nuovo
  let nascostaDa = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { nascostaDa = Date.now(); return; }
    const nuovo = C.oggiIso();
    if (nuovo !== oggi) oggi = nuovo;
    renderVista();
    if (nascostaDa && Date.now() - nascostaDa > 60 * 60 * 1000 && !foglioAperto) mostraBenvenuto();
  });

  // Il conto alla rovescia del turno in Home si aggiorna da solo
  setInterval(() => {
    if (vistaAttiva === 'home' && document.visibilityState === 'visible') renderHome();
  }, 30000);
}

function avvia() {
  collegaEventi();
  mostraVista('home');
  mostraBenvenuto();
  S.richiediPersistenza();
  registraServiceWorker();
}

avvia();
