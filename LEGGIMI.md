# Turni: guida rapida

PWA per iPhone per turni, straordinari e assenze. HTML, CSS e JavaScript puri: nessuna installazione, nessun passaggio di build.

Sezioni: **Oggi** (saluto, turno di oggi con avanzamento e azioni rapide, mese in corso, prossimi giorni), **Calendario** (lista o griglia, condividi mese), **Riepilogo** (anno per mesi, note), **Impostazioni**.

## Struttura

| File | Contenuto |
|---|---|
| `index.html`, `css/style.css` | pagina e stile |
| `js/app.js` | interfaccia |
| `js/calc.js` | tutta la logica di calcolo (funzioni pure) |
| `js/holidays.js` | festività e Pasqua |
| `js/storage.js` | salvataggio, export, import |
| `js/version.js` + `sw.js` | versione e service worker (offline) |
| `tests.html` + `js/tests.js` | test automatici |
| `icons/` | icona SVG + PNG 180/192/512 |

## Provare sul PC (Windows)

Nella cartella del progetto:

```
python -m http.server 8000 --bind 127.0.0.1
```

Poi apri in Edge o Chrome:

- App: http://localhost:8000/
- Test: http://localhost:8000/tests.html (devono essere tutti ✅)

**Vista iPhone:** premi `F12` → icona "dispositivo" (oppure `Ctrl+Shift+M`) → in alto scegli **iPhone 14 Pro Max**, oppure "Responsive" con **402 × 874** (iPhone 16 Pro). Ricarica con `F5`.

## Provare sull'iPhone dalla rete Wi-Fi di casa

1. Nel terminale: `python -m http.server 8000 --bind 0.0.0.0`
2. Se Windows chiede il permesso del **firewall**, consenti solo **Reti private**.
3. Sull'iPhone (stessa rete Wi-Fi), in Safari apri: **http://192.168.1.8:8000/** (è l'indirizzo attuale del PC; se cambia, lo trovi con `ipconfig` → "Indirizzo IPv4").
4. Fermi il server con `Ctrl+C`.

Nota: su `http://192.168…` Safari non attiva il service worker, che richiede HTTPS. L'app funziona ma non offline. Offline e avviso aggiornamenti funzionano dopo la pubblicazione su GitHub Pages (HTTPS).

## Pubblicare su GitHub Pages (gratis)

### 1. Account e repository
1. Vai su https://github.com e crea un account (gratis), se non ce l'hai.
2. In alto a destra **+** → **New repository**.
3. Nome: `turni`. Visibilità **Public** (GitHub Pages gratuito richiede un repository pubblico; i tuoi dati NON finiscono lì, restano sull'iPhone). Non aggiungere README. **Create repository**.

### 2. Caricare il progetto
Git è già installato e il repository locale è già inizializzato (branch `main`, file già aggiunti). Nella cartella del progetto:

```
git config --global user.name "Il tuo nome"
git config --global user.email "la-tua-email@esempio.it"
git add -A
git commit -m "Prima versione di Turni"
git remote add origin https://github.com/TUO-UTENTE/turni.git
git push -u origin main
```

(Le prime due righe servono solo la prima volta. Puoi usare l'email "noreply" che GitHub ti mostra in Settings → Emails, se non vuoi rendere pubblica la tua.)

Al primo push si apre una finestra per accedere a GitHub: accedi dal browser.

### 3. Attivare GitHub Pages
Nel repository: **Settings** → **Pages** → "Build and deployment" → Source **Deploy from a branch** → Branch **main**, cartella **/ (root)** → **Save**. Dopo 1–2 minuti l'app è su:

**https://TUO-UTENTE.github.io/turni/**

### 4. Installare sull'iPhone
1. Apri quell'indirizzo in **Safari** (non Chrome).
2. Tocca **Condividi** (quadrato con freccia) → **Aggiungi alla schermata Home** → **Aggiungi**.
3. Apri "Turni" dalla Home: si apre a schermo intero, funziona anche offline.

### 5. Pubblicare un aggiornamento senza perdere i dati
I dati stanno nella memoria dell'app sull'iPhone, non su GitHub: aggiornare il codice non li tocca. Per prudenza:

1. Sull'iPhone: **Impostazioni (⚙) → Esporta JSON** → "Salva su File" (iCloud Drive).
2. Sul PC modifica i file, poi **aumenta la versione** in `js/version.js` **e** in `sw.js` (es. `1.0.0` → `1.0.1`, stesso numero in entrambi).
3. Pubblica:
   ```
   git add -A
   git commit -m "Descrizione della modifica"
   git push
   ```
4. Dopo 1–2 minuti, riapri l'app sull'iPhone: compare **"Nuova versione disponibile — Aggiorna"**. Tocca Aggiorna. Se non compare subito, chiudi l'app dal multitasking e riaprila.

### Importante sui dati
- iOS può cancellare i dati delle web app non usate per molte settimane. L'app chiede la memoria persistente, ma **fai Esporta JSON regolarmente** (l'app te lo ricorda nelle impostazioni dopo 30 giorni).
- Se elimini l'icona dalla Home, i dati vengono cancellati: prima esporta.
- Per ripristinare: Impostazioni → Importa JSON → scegli il file da File/iCloud Drive.
