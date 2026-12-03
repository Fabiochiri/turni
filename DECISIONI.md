# Decisioni prese (ambiguità non coperte dal documento)

1. **Soglia dello straordinario = fine dell'orario base.** Il modello dati suggerito aveva sia `orarioBaseFine` sia `sogliaStraordinario` (entrambi 14:00). Ne ho tenuto uno solo, `orarioBaseFine`: se cambi l'orario base nelle impostazioni, cambia anche la soglia. Così non capita che con orario base 08:00–13:00 ogni giorno risulti in debito. Un eventuale `sogliaStraordinario` presente in un backup viene ignorato.

2. **Calcolo straordinario/debito con orari "strani".** Straordinario = minuti lavorati dopo le 14:00 (`fine − max(inizio, 14:00)`). Debito = parte dell'orario base 08:00–14:00 non coperta. Esempi: 09:00–15:00 → +1:00 e −1:00; 07:00–14:00 → nessuno straordinario (prima delle 08:00 non conta mai).

3. **Giorni di riposo lavorati: nessun debito.** Se lavori di domenica/festività per 3 ore (es. 10:00–13:00) non scatta debito: è comunque +1 riposo da recuperare. I minuti dopo le 14:00 contano come straordinario del mese.

4. **Formato "1.5".** Con un solo decimale è ambiguo (1:05? 1:50? 1 ora e mezza?): viene rifiutato con il messaggio "Minuti tra 00 e 59 (due cifre, es. 1.05)". Sono accettati `1`, `1.20`, `1,20`, `1:20`, `0.45`, `.45`.

5. **Straordinario oltre la mezzanotte**: non gestito (la fine giornata deve restare entro le 23:59). Nessun altro limite massimo.

6. **CO/FS prima della data del saldo iniziale (03/12/2026)**: non si possono inserire. Il saldo iniziale fotografa la situazione a quella data, quindi un CO precedente non avrebbe un saldo da cui scalare; inoltre così "FS nel 2026 → non consentito" vale per tutto il 2026. Per gli anni precedenti alla data di riferimento le card CO/FS mostrano "—".

7. **Ricarica dell'anno di riferimento.** La ricarica annua parte dall'anno `ricaricheDalAnno` (2027). Il saldo iniziale (7 CO) è considerato comprensivo di tutto ciò che spetta per l'anno della data di riferimento.

8. **Blocchi sempre verificati su tutti i dati, anche futuri.** Ogni modifica viene simulata e rifiutata se crea una violazione nuova (saldo CO/FS negativo in qualunque anno, 104 > 3 in un mese, CS > 45 in un anno, riposi da recuperare sotto zero, assenza su giorno non lavorativo). Esempio: se hai già pianificato tutti i CO del 2027, un CO in più a dicembre 2026 viene bloccato con "Saldo CO insufficiente nel 2027".

9. **"Riposi da recuperare" è un totale globale** (tutti i giorni di riposo lavorati meno tutti gli RR, qualunque data), mostrato uguale in ogni mese. Non si può spegnere "Ho lavorato" su un giorno di riposo se quel recupero è già stato usato da un RR (bisogna prima togliere un RR).

10. **RR solo su giorni lavorativi**, come CO/FS/104. Il CS è l'unica assenza ammessa anche su domeniche e festività (conta giorni di calendario).

11. **Giorni lavorati nel mese** = giorni di lavoro (inclusi i riposi lavorati) dell'intero mese, anche futuri: il mese è una programmazione, come i saldi che includono le assenze già pianificate.

12. **"Applica fino al…"**: parte dal giorno aperto, inserisce solo i giorni che non hanno già quel tipo, e sostituisce eventuali modifiche presenti (orari/straordinari) nei giorni coinvolti. Le note dei singoli giorni vengono mantenute. Massimo 2 anni per intervallo.

13. **Salvataggio minimo.** Si salva solo ciò che differisce dalla base. Un orario uguale a quello base non viene salvato, quindi se poi cambi l'orario base quel giorno segue il nuovo orario.

14. **Cancella tutto** accetta "CANCELLA" anche scritto in minuscolo. Cancella anche la copia di sicurezza pre-import.

15. **Import**: la copia dei dati precedenti resta disponibile nelle impostazioni ("Ripristina i dati precedenti all'ultimo import") oltre al pulsante "Annulla" che compare per 10 secondi.

16. **Festività che cadono di domenica** (es. 4 ottobre 2026) restano un solo RS: nessun recupero automatico.

17. **Santo Patrono**: se coincide con un'altra festività vale il nome di quella. Il 29 febbraio è ammesso (vale solo negli anni bisestili).

18. **Versione**: numero in due posti, `js/version.js` e `sw.js`; vanno aggiornati insieme (vedi LEGGIMI.md).

## Versione 1.1 (Home, griglia, riepilogo, benvenuto)

19. **Schermata di benvenuto**: compare all'apertura dell'app e quando torni dopo più di un'ora in background (su iPhone le web app restano spesso sospese, quindi la sola "apertura a freddo" sarebbe rara). Si chiude da sola dopo ~2 secondi o con un tocco; si può disattivare in Impostazioni → Profilo. Il nome è facoltativo e viene chiesto solo al primo avvio; viaggia nel backup JSON.
20. **Azioni rapide in Home** (+15 min, +30 min, +1 h, "Esco adesso") modificano la fine della giornata di oggi con le stesse regole del dettaglio giorno; ogni azione ha "Annulla". "Esco adesso" compare solo dopo l'inizio del turno.
21. **Riepilogo annuale**: solo numeri, niente grafici né ore ordinarie (come da requisiti). "CO usati" conta i CO dell'anno; il residuo è quello a fine anno con le assenze già pianificate.
22. **Condividi mese**: testo semplice (straordinario netto, giorni lavorati, assenze e dettaglio dei soli giorni modificati) tramite il foglio di condivisione di iOS; se non disponibile viene copiato negli appunti.
23. **Preferenze di interfaccia** (vista lista/griglia, legenda aperta, benvenuto sì/no) sono salvate a parte (`turni.ui`) e non finiscono nel backup: riguardano il dispositivo, non i turni.
