# Lunaria Arcade 1.24.0

Genera la pagina per gli ospiti Wi-Fi con `python3 Esporta-web.py` oppure `py -3 Esporta-web.py` su Windows. Apri la cartella che contiene `settings.gradle` in Android Studio per compilare l’app. Tutti e ventinove i giochi, il sito e la versione HTML offline condividono i sorgenti in `app/src/main/assets/www/`.

## Novità della 1.24.0

- **Mahjong** comprende due solitari e un tavolo da quattro con bot e Sala amici. La guida illustrata include una legenda delle tessere e una prova interattiva.
- **Audio**. Dieci brani originali, volume musica separato, nuovi suoni per il poker e ambienti più discreti. Leggi le [novità](NOVITA-1.24.0.md) e le [verifiche](VERIFICHE.md).

## Novità della 1.23.0

- L’icona installata si chiama **Lunaria Arcade**. Il numero di versione rimane nelle informazioni dell’app.
- [Carte e multiplayer](AUDIT-CARTE.md) descrive la revisione del mescolamento e le correzioni delle distribuzioni. Sono inclusi i [risultati per mazzo](DISTRIBUZIONI.md) e i [dati per mano](MANI.md).
- [Prisma](PRISMA-TOCCO.md) ha un nuovo sistema di trascinamento. L’anteprima indica le celle che saranno confermate al rilascio. Il [rapporto sulle difficoltà](PRISMA-BILANCIAMENTO.md) spiega come cambiano le probabilità per livello.
- I [risultati delle verifiche](VERIFICHE.md) distinguono i test automatici dai controlli su emulatore e dalle prove ancora da fare su telefoni. Ho sviluppato e collaudato questo aggiornamento con assistenza di intelligenza artificiale.

## Novità della 1.22.0

- **Nearby su Android**. Corretto il permesso Wi-Fi che impediva a Google Play Services di pubblicare alcune sale. Aggiorna entrambi i telefoni. Apri **Sala amici → Nearby**. Una persona crea la sala, le altre cercano le partite vicine. [Come collegarsi](MULTIPLAYER.md)
- **Interfaccia in 18 lingue**. Rivisti nomi, azioni, punteggi, messaggi di vittoria e istruzioni di gioco. Le finestre di Lunaria per il collegamento seguono la lingua scelta nell’app. Le finestre dei permessi di Android seguono la lingua di sistema. I dizionari e i mazzi di parole conservano le proprie lingue.

## Novità della 1.21.1

- In **Backgammon** scegli il colore del Giocatore 1 e tocca **In due sullo stesso telefono**. Il tiro iniziale stabilisce chi parte. Il tavolo rimane fermo e il riquadro dorato segnala a chi tocca. Puoi riaprire la partita dalla home o scegliere Rivincita a fine partita.
- La guida illustrata per due giocatori spiega in quale direzione si muovono i due colori. Il nuovo testo è disponibile nelle 18 lingue. La guida in ceco spiega anche la differenza tra una punta bloccata e una pedina singola.

## Novità della 1.21.0

- **Sala amici**. Dalla home tocca le due persone fra la lingua e le preferenze. Crea una sala o entra in quella di un amico. Chi ospita può scegliere e cambiare gioco senza rifare gli inviti. Leggi la [guida al gruppo](MULTIPLAYER.md).
- **Audio e tatto**. Sei ambienti sonori, effetti che variano in base al materiale e piccoli impulsi per i comandi su Android. Le preferenze permettono di regolare i suoni per gioco e spegnere separatamente sottofondo e feedback tattile. La sensazione fisica dipende dalle impostazioni di sistema e dal telefono.
- **Menu**. Le due stelline di UNO identificano i bot nei 22 menu che li prevedono.
- **Taboo**. Le parole e le frasi vengono misurate sulla carta reale. Se cambia la larghezza o il carattere, il testo si adatta di nuovo.

## Novità della 1.20.1

Apri **Le Napoletane** e scegli **Scopa**. Il ventaglio mostra le carte del gioco. Cambia il numero dei giocatori, apri **Come si gioca** e prova la presa del sette. Quando chiudi la guida ritrovi il tavolo già impostato.

Ogni guida riporta l’icona e il titolo del gioco in alto, con il pulsante di chiusura sempre a portata di mano. In Sudoku, Prisma, Wordle e Solitari puoi consultarla prima di avviare la partita. In Sudoku l’esempio si adatta alla griglia scelta e in Wordle alla lingua delle parole. Le nuove copertine rispettano la preferenza di sistema per il movimento ridotto.

## Novità della 1.20.0

Nelle 20 bolle trovi 29 giochi. Apri **UNO** per giocare contro il computer, sullo stesso telefono o con più dispositivi. **Cards Against Humanity** è riservato ai maggiorenni. Entrambi funzionano anche senza Internet. Trovi le varianti, le istruzioni per importare le carte, le guide illustrate e i riepiloghi in [Novità](NOVITA-1.20.0.md).

## Partite vicine · 1.24.0

L’APK **Lunaria-Arcade-1.24.0-prova.apk** aggiorna la **1.23.0 di prova** con lo stesso identificativo `it.lunaria.arcade.debug` e la stessa firma. Aprilo e scegli **Aggiorna** senza disinstallare l’app. Se hai anche la prova Nearby 1.19.0, quella rimane separata e i suoi dati non vengono trasferiti. Se Android propone una nuova installazione, verifica quale edizione stai usando prima di procedere.

Su Android apri Texas Hold’em e scegli **Wi-Fi · Nearby → Nearby**. Un giocatore ospita e gli altri cercano il tavolo. Confrontate i codici di abbinamento sui due schermi prima di accettare. È possibile giocare senza Internet, router o hotspot manuale. Occorrono Google Play Services e Bluetooth e Wi-Fi accesi. Per un invito da aprire nel browser scegli **Wi-Fi**.

Nei 22 giochi di carte e da tavolo con invito diretto, tocca il logo Lunaria per tornare alle bolle. La barra **Riprendi** mostra chi è connesso e quando tocca a te. La X chiede conferma prima di chiudere la sala o lasciare il posto. Lascia Lunaria in primo piano. Per Biliardo e Taboo resta nella schermata di gioco durante il collegamento.

Leggi la [guida al multiplayer](MULTIPLAYER.md), le [verifiche eseguite](VERIFICHE.md) e il [piano di collaudo con 2, 4 e 8 telefoni](COLLAUDO-NEARBY.md).

## Le Napoletane · 1.18.0

Briscola, Scopa, Tressette e Sette e mezzo offrono il tavolo da due o da quattro. Scopone è sempre a quattro con dieci carte a testa, nessuna carta iniziale sul tavolo e partita a 21. In Briscola, Scopa, Scopone e Tressette i compagni siedono di fronte. A Sette e mezzo i tre giocatori sfidano il banco separatamente con punti virtuali.

Puoi giocare contro il computer, passare il telefono con le mani coperte oppure creare un invito Wi-Fi. Al tavolo Wi-Fi da quattro basta un amico per iniziare. Il computer occupa i posti rimasti liberi. Chi ospita può scegliere il compagno prima della prima mano.

La bolla **Burraco e Canasta** usa una nuova illustrazione. Le due copertine originali restano nel selettore.

## Tavoli di carte · 1.17.0

Nel Blackjack ogni posto mostra le carte in gioco e il totale di ciascuna mano, comprese le mani divise. Al banco la seconda carta resta coperta fino alla risoluzione. Nei due poker vedi le carte degli altri giocatori solo quando vengono mostrate. Su un monitor il tavolo dispone i posti intorno al panno. Ridimensionando la finestra, gli stessi posti si ricompongono in righe.

In Burraco, Canasta, Scala 40, Ramino e Machiavelli le mani coperte sono indicate dal dorso delle carte con il numero esatto. Su schermi larghi i giochi sul tavolo e le carte della mano sfruttano lo spazio disponibile. Anche le Napoletane adattano il tavolo alla finestra.

Wordle accetta come tentativi tutti i mesi e giorni della settimana italiani e inglesi da 5 a 7 lettere. Le soluzioni giornaliere sono rimaste invariate. I risultati distinguono il giocatore, gli avversari e le coppie.

## Livelli e suoni · 1.16.0

In Wordle il logo in alto riporta alla home. Il pulsante con lingua e lunghezza, accanto al titolo, apre il selettore anche a partita iniziata. In orizzontale la tastiera è accanto alla griglia.

Quattro in fila offre cinque livelli. I tavoli di carte, Battaglia navale e Backgammon hanno tre livelli memorizzati per gioco. La scelta vale per i posti del computer, anche quando si aggiungono al tavolo ospitato. Nel Blackjack compare se selezioni almeno un altro giocatore. La regola del banco resta fissa. I suggerimenti di gioco mantengono il livello di analisi completo anche quando gli avversari sono più facili.

Nei Solitari scegli il livello sotto al titolo e tocca la copertina per iniziare o riprendere. Ogni difficoltà ha un salvataggio separato. Le partite precedenti si trovano nel Solitario a pesca singola e in Spider a quattro semi.

In Prisma ogni nuova terna dipende dal livello e dal numero di pezzi posizionati. I pezzi possono ripetersi e una terna può non entrare negli spazi rimasti. Per regolare i pesi usa `prisma-balance.mjs`.

In Preferenze apri Volume per gioco e usa il pulsante di ascolto. Per i giochi di carte le anteprime alternano la mescolata, la distribuzione e lo scorrimento. Il percorso dei 13 timbri aggiunti è `app/src/main/assets/www/sound-materials.mjs`.

## Interfaccia e audio · 1.15.0

Nella home trascina le bolle per spostarle al centro e allarga o avvicina due dita per cambiare lo zoom. Con la tastiera puoi usare le frecce e i tasti +, − e Home. In Preferenze scegli il paesaggio del giorno o della notte. In automatico si passa al giorno alle 7 e alla notte alle 16, secondo l’ora locale. La bandiera dà accesso diretto alle 18 lingue.

La voce **Volume per gioco** apre 20 controlli con anteprima. I due solitari condividono il volume, così come Tris e MegaTris e le cinque varianti delle Napoletane. L’interruttore generale conserva tutti i livelli.

Il file Illustrazioni.txt elenca le nuove copertine e i paesaggi. Inter è incluso nell’app con la licenza SIL Open Font License. Per riprodurre le versioni Android e offline segui Android.md e rigenera gli asset con Esporta-web.py dopo ogni modifica ai file web.

## Griglie e tavoli di carte · 1.14.0

Le 17 bolle aprono 25 giochi. **Quattro in fila** ha una bolla dedicata. **Tris** e **MegaTris** si scelgono dalla stessa bolla. Puoi giocare contro il computer a tre livelli, in due sul telefono o con un invito sulla rete locale. In MegaTris puoi ingrandire la griglia attiva.

In **Burraco**, **Ramino** e **Scala 40** la fascia sopra i comandi mostra gli scarti in ordine, con l’ultimo evidenziato. Se il monte è molto lungo puoi scorrere solo quella fascia. In **Burraco** e **Canasta** il pulsante a tre barre accanto a Raccogli cambia la disposizione dei giochi. La scelta resta sul dispositivo. In Canasta sono indicati la cima, il numero degli scarti e l’eventuale congelamento.

Il suggerimento di Burraco evidenzia la pescata, la calata, la combinazione da allungare o lo scarto consigliato. La conferma resta al giocatore. La valutazione considera le carte pubbliche che potrebbero aiutare l’altra squadra. Nel menu italiano, Solitario classico è il gioco precedentemente indicato come Klondike. Il suo identificativo interno è rimasto invariato.

## Carte e Backgammon · 1.13.0

Nelle 15 bolle trovi 22 giochi. Tocca **Ramino · Scala 40** per scegliere fra i due tavoli oppure apri **Machiavelli**. **Poker** offre Texas Hold’em e Poker italiano, **Burraco** apre anche Canasta. La guida di ciascun tavolo indica la variante in uso. I cinque giochi aggiunti supportano il computer e gli inviti Wi-Fi. Per le regole e i riferimenti consulta anche `guide-web/Leggimi.txt` e `app/src/main/assets/www/legal/credits.txt`.

In **Backgammon** puoi scegliere il colore prima della partita. Nel tavolo Wi-Fi l’ospite prende il colore opposto. Tocca la barra al centro per rientrare dopo una cattura. Nella guida puoi provare i movimenti da entrambe le prospettive.

## Nomi dei giochi · 1.12.1

Le 13 bolle e i 17 giochi usano i titoli localizzati in `strings.json`. La corrispondenza tra identificativi e titoli è in `game-titles.mjs`. Wordle e Taboo identificano le varianti indipendenti di Lunaria. I dizionari e i mazzi sono disponibili in italiano e inglese. I salvataggi e gli inviti mantengono gli identificativi precedenti.

## Taboo · 1.12.0

Gioco di gruppo per due squadre da 2 a 12 persone. Scegliete il mazzo italiano o inglese. A ogni turno passate lo schermo a chi descrive. La valutazione degli indizi spetta a un avversario. Può seguire la carta accanto a chi descrive o collegare il proprio telefono con Arbitro Wi-Fi. Le partite restano sul dispositivo principale. Uscendo dalla schermata si chiude il collegamento e si può creare un altro invito al rientro.

## Battaglia navale · 1.11.1

Il selettore **Auto**, accanto a **Radar** e **La tua flotta**, segue i tiri e riporta il giocatore sul radar. La scelta resta sul dispositivo. In due sullo stesso telefono, dopo il tiro si passa prima alla schermata di consegna. L’altro giocatore vede la propria griglia solo dopo la conferma.

## Dove modificare i giochi

| Contenuto | File o cartella |
| --- | --- |
| Home, impostazioni e lingue | `launcher.mjs`, `honeycomb.mjs`, `app.mjs`, `strings.json` |
| Blackjack e Poker | `blackjack.mjs`, `poker.mjs`, `poker-strategy.mjs`, `cards-screen.mjs`, `card-faces.mjs`, `cards.css` |
| Sudoku, Klondike e Spider | `classics.mjs`, `classics.css`, `sudoku-core.mjs`, `patience-core.mjs`, `deck.mjs` |
| Taboo | `giri-core.mjs`, `giri-screen.mjs`, `giri-link.mjs`, `giri.css`, `giri-it.json`, `giri-en.json` |
| Burraco | `burraco.mjs`, `burraco-bot.mjs`, `burraco-screen.mjs`, `burraco.css`, `card-session.mjs` |
| Canasta | `canasta.mjs`, `canasta-screen.mjs`, `canasta.css` |
| Ramino, Scala 40 e Machiavelli | `rummy.mjs`, `rummy-screen.mjs`, `rummy.css` |
| Poker italiano e guida al Texas Hold’em | `italian-poker.mjs`, `italian-poker-screen.mjs`, `italian-poker.css`, `holdem-guide.mjs` |
| Guida al Backgammon | `backgammon-guide.mjs`, `backgammon-diagrams.mjs`, `backgammon-lessons.mjs` |
| Quattro in fila, Tris, MegaTris | `lines-core.mjs`, `lines-screen.mjs`, `lines.css`, `duel-core.mjs` |
| Scarti e disposizione dei giochi di carte | `card-table.mjs`, `card-table.css` |
| Scacchi | `chess.mjs`, `chess-screen.mjs`, `chess.css` |
| Battaglia navale | `battleship.mjs`, `fleet-screen.mjs`, `fleet-follow.mjs`, `fleet-port.mjs`, `battleship.css` |
| Backgammon e giochi di carte italiani | `duel-core.mjs`, `backgammon.mjs`, `backgammon-dice.mjs`, `italian-cards.mjs`, `duel-screen.mjs` |
| Wordle e dizionari | `word.mjs`, `words-core.mjs`, `words.json` |
| Prisma | `prisma.mjs`, `prisma-core.mjs`, `prisma-studio.css` |
| Biliardo | `physics.mjs`, `pool-ui.mjs`, `pool-controls.mjs`, `billiards-room.css` |
| Immagini, suoni, caratteri e licenze | `art/`, `audio/`, `fonts/`, `legal/` |

I percorsi della tabella sono relativi a `app/src/main/assets/www/`. Il codice Android per schermo intero, navigazione e sale Wi-Fi si trova in `app/src/main/java/it/lunaria/arcade/`.

## Come provare le modifiche

1. Dopo l’esportazione, per giocare nel browser apri `edizioni/Lunaria-Arcade.html`.
2. Al primo avvio e dopo aver modificato i sorgenti, dalla cartella del progetto esegui `python Esporta-web.py` (oppure `python3 Esporta-web.py`). Richiede Python 3.10 o successivo e usa la libreria standard. Rigenera il file HTML offline, il sito in `edizioni/sito/` e la pagina degli ospiti Wi-Fi inclusa nell’APK.
3. Per provare l’app su Android, premi **Run** in Android Studio. Per creare un APK da distribuire, usa **Generate Signed App Bundle or APK** con la tua chiave. La guida `Android.md` riporta i requisiti del progetto.
4. Per eseguire le prove dei giochi dalla cartella del progetto, usa `node --test` con Node 22 o successivo.

Le guide del sito e i dettagli della versione portatile sono in `guide-web/`.
