# Collaudo offline di Lunaria Arcade 1.24.0

In una verifica precedente su due emulatori Android 16 con Google Play Services, Nearby ha completato la ricerca, la verifica dei codici, una partita a Quattro in fila e l’avvio di Backgammon nella stessa sala senza rete preesistente. I registri indicano Wi-Fi Direct. Le prove con quattro e otto giocatori usano una simulazione del trasporto. Restano da misurare portata, latenza e stabilità sui telefoni fisici.

## Prova rapida con due telefoni

Dalla home apri **Sala amici → Nearby**. Sul primo telefono scegli **Crea sala** e sul secondo **Cerca partite vicine**. Seleziona la sigla del primo e confronta i codici numerici prima di confermare su entrambi. Prova a invertire i ruoli dopo avere chiuso la sala. In caso di errore annota la fase, il testo e l’eventuale numero finale. Non registrare codici di conferma, nomi reali o inviti attivi.

Per provare Mahjong, scegli il tavolo a quattro dalla sala. Con due dispositivi aggiungi due bot. Dopo almeno uno scarto per persona controlla il contatore del muro, i gruppi esposti e il turno sui due schermi. Rientra in sala e passa a Scopa. Con quattro dispositivi ripeti la prova senza bot.

## Preparazione

1. Installa la 1.24.0 di prova su tutti gli Android, senza disinstallare la 1.23.0 di prova, con WebView e Google Play Services già aggiornati. Annota modello, versione Android, Play Services, build, distanza e ruolo di ogni telefono. Usa sigle locali H e C1…C7.
2. **Prima di avviare l’app**, disattiva dati mobili, hotspot, condivisione USB e connessioni automatiche alle reti note. Puoi usare la modalità aereo riattivando Wi‑Fi e Bluetooth. Lascia entrambi accesi senza collegarti ad alcun router. Verifica che nessun telefono abbia accesso a Internet prima e dopo la prova.
3. In Texas Hold’em scegli **Wi-Fi · Nearby → Nearby → Ospita con Nearby** su H. Sugli altri scegli lo stesso gioco, poi **Wi-Fi · Nearby → Nearby → Cerca partite vicine**. Concedi i permessi richiesti. Fino ad Android 12L può servire anche la posizione attiva. Tieni il gioco in primo piano e i posti del computer a zero.
4. Cronometra su ogni client il tempo dalla ricerca alla comparsa della sala, dopo i permessi. Scegli la sigla di H. Confronta il **codice di verifica** sui due telefoni prima di accettare su entrambi. La sigla della sala serve solo a scegliere il tavolo.

## Scenari

Ripeti ciascuna configurazione tre volte, cambiando host almeno una volta. Se un telefono non riesce a collegarsi, registra il numero massimo raggiunto e la fase del problema. Tieni separate la partita stabile e le interruzioni provocate.

| Totale | Partita stabile proposta | Interruzioni e controlli |
| --- | --- | --- |
| 2 · H + C1 | 15 min di poker e una partita a un gioco per due | Rifiuta una richiesta e riprova. Durante una mossa di C1 spegni le due radio del client per 10 s e riattivale. |
| 4 · H + C1…C3 | 30 min di poker, poi una mano a squadre | Cerca la sala in contemporanea. Interrompi due client in successione. Verifica il rientro nello stesso posto e nella stessa squadra. |
| 8 · H + C1…C7 | 60 min di poker, più mani e almeno una rivincita | Prova prima ingressi singoli e poi simultanei. A tavolo pieno interrompi C7, poi due client insieme. Con un nono telefono, se disponibile, verifica il rifiuto di un ulteriore ingresso. |

- Da H torna alle bolle durante la sala d’attesa. Fai entrare un altro giocatore e verifica il conteggio in **Riprendi**. Ripeti durante la partita e fai giocare un avversario. Rientra e verifica carte, turno e puntate. Prova anche la X con annullamento e poi con conferma a fine prova.
- Quando entrano sette ospiti insieme, confronta i codici uno per volta. In una seconda prova fai rientrare insieme tutti i client. Annota eventuali scadenze e quale richiesta era visibile.
- A ogni giro confronta turno, puntate, piatto, carte comuni, vincitore e saldi. Prima dello showdown ogni giocatore deve vedere le proprie carte e il dorso di quelle altrui. Verifica che una mossa inviata durante una perdita di collegamento produca al massimo un effetto.
- Al rientro lascia aperta l’app, verifica di nuovo i codici e controlla che arrivi lo stato attuale dell’host. Prova anche un’assenza di 45 s. Dopo circa 35 s senza contatti il poker può effettuare check o fold per il giocatore assente. Annota queste azioni. Per una prova distinta lascia il client scollegato per oltre 90 s dalla segnalazione della perdita di connessione. Verifica che il tentativo di recupero termini.
- Chiudi la sala da H e prova ad aprirne un’altra. Ripeti terminando il processo di H. Il recupero richiede l’host originale in esecuzione. Verifica che una nuova sala non erediti posti o mani.
- Nega e poi concedi i permessi sulle fasce Android 9, 10–11, 12–12L e 13–16 disponibili. Prova con radio spente e, se possibile, senza Play Services. Controlla che la scelta Wi‑Fi resti disponibile e il gioco in solitario funzioni.
- **Regressione Wi‑Fi separata** — Collega i dispositivi alla stessa LAN senza Internet. Crea una sala Wi‑Fi, prova un invito nell’app Android e nel browser, incluso Safari su iPhone se disponibile. Controlla ingresso, mossa, ricarica della scheda e chiusura. Questa prova richiede una rete locale e va registrata separatamente da Nearby.

## Misure sui client Android

Con debug USB autorizzato, apri un terminale per client prima di entrare in sala. Sostituisci SERIAL con il valore mostrato da `adb devices`. Usa un file distinto per client, configurazione e sessione. Interrompi con Ctrl+C. Se il primo messaggio precede la sessione, escludilo. I comandi sono per una shell POSIX.

```sh
adb -s SERIAL logcat -v threadtime -T 1 LunariaNearby:D '*:S' > P2-C1.log
python3 tools/nearby-misure.py P2-C1.log > P2.csv
python3 tools/nearby-misure.py P8-C*.log > P8.csv
```

Usa la build debug. Conserva solo il tag indicato e usa nomi file privi di seriali o nomi personali. Condividi il CSV senza mani, codici di abbinamento o log completi. Lo script usa solo la libreria standard di Python 3 e calcola i percentili per rango arrotondato in eccesso. Se mancano campioni lascia i tempi vuoti. Verifica che ci sia un file per ciascun client.

| Metrica in ms | Interpretazione |
| --- | --- |
| `join`, `move`, `sync` | Andata e ritorno della richiesta dopo la connessione. `sync` è campionato. `join` esclude ricerca e confronto dei codici. |
| `move_ack` | Tempo dalla richiesta di mossa alla ricezione della vista che ne conferma l’elaborazione. L’host può scartare una mossa obsoleta. Controlla anche l’effetto sul tavolo. |
| `reconnected` | Durata del recupero, incluso il tempo di conferma. Annota anche i tentativi falliti, assenti dai tempi di successo. |

Per misurare il ritardo visibile, filma due schermi insieme durante una prova dedicata, con il consenso dei partecipanti e le carte private fuori campo. Conta i fotogrammi tra tocco e aggiornamento sul secondo schermo e calcola `ms = 1000 × fotogrammi trascorsi / fotogrammi al secondo`. Evita confronti fra orologi di telefoni diversi.

**Criteri proposti per la partita stabile** — Tutti i posti previsti occupati, nessun arresto, disconnessione inattesa, azione duplicata o stato divergente persistente. Obiettivi iniziali per client di 15 s per scoprire la sala, p95 di `move` entro 500 ms e di `move_ack` entro 1.000 ms. Raccogli almeno 30 mosse per client prima di giudicare i percentili. Per le interruzioni brevi punta al rientro entro 30 s dalla riattivazione delle radio con conferma tempestiva. Sono obiettivi da validare sul campo.

Per ogni prova registra durata, telefoni connessi sul totale, tempi di scoperta, disconnessioni spontanee, recuperi riusciti sui tentativi, difformità di stato, CSV, esito e motivazione. Segna come **non eseguite** le combinazioni senza hardware disponibile.
