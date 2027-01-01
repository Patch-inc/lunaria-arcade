# Lunaria Arcade

[English](README.md) · **Italiano** · Versione 1.23.0 · Android e web

Ho creato Lunaria Arcade con l’aiuto dell’intelligenza artificiale, usando **ChatGPT e OpenAI Codex**. Volevo poter fare un Sudoku da solo, passare il telefono a un amico per una partita a Backgammon o riunire più persone per giocare a carte. Ho raccolto **28 giochi** in una sola schermata, con guide illustrate e un’interfaccia in **18 lingue**.

[**Gioca online**](https://patch-inc.github.io/lunaria-arcade/) · [Scarica HTML](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.23.0/Lunaria-Arcade-1.23.0-offline.html) · [APK Android di prova](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.23.0/Lunaria-Arcade-1.23.0-prova.apk) · [Note di rilascio](https://github.com/Patch-inc/lunaria-arcade/releases/tag/v1.23.0) · [Impronte SHA-256](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.23.0/SHA256SUMS.txt)

<p align="center">
  <img src="screenshots/games.png" width="24%" alt="Sala giochi">
  <img src="screenshots/prisma.png" width="24%" alt="Prisma e anteprima di posizionamento">
  <img src="screenshots/backgammon.png" width="24%" alt="Backgammon in due">
  <img src="screenshots/sudoku.png" width="24%" alt="Sudoku">
</p>

## Novità della 1.23.0

**Prisma.** Ho corretto un salto del pezzo che poteva spostarlo di una casella al rilascio. Trascinalo sulla griglia e guarda le celle colorate sopra il dito. Il pezzo andrà proprio lì. Se compaiono le strisce rosse puoi lasciarlo e riprovare senza perdere la mossa.

Ho anche riequilibrato i tre livelli. Le prossime forme dipendono soltanto dal livello e dal numero di pezzi che hai già posizionato. Possono arrivare due pezzi identici e, se riempi troppo la griglia, potresti restare senza mosse.

**Giochi di carte.** Nel poker italiano ho corretto un problema legato all’ordine dei posti. Se al cambio si esaurisce il mazzo, il gioco ora considera gli scarti di tutti senza restituire a nessuno le proprie carte. Nel Blackjack, prima di ogni mano, il gioco decide se sostituire il sabot in base ai posti al tavolo e al numero di carte rimaste. I valori delle carte coperte non incidono più sulla decisione.

Scarica il [rapporto completo in italiano](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.23.0/Lunaria-Arcade-1.23.0-rapporto.html) o la [sintesi inglese](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.23.0/Lunaria-Arcade-1.23.0-report.html) e aprilo nel browser per esplorare i controlli di Prisma e le prove sulle carte.

## La prima partita

Trascina il nido d’ape per portare al centro il gioco che ti interessa. Per cambiare lo zoom usa due dita. Con la tastiera puoi usare le frecce, **+**, **−** e **Home**. Le schermate della guida sono in inglese. Tocca la bandiera in alto per scegliere la lingua del gioco. I dizionari di Wordle e i mazzi di Taboo sono disponibili in italiano e inglese.

**Prova Backgammon con un amico.** Scegli il colore del Giocatore 1 e tocca **In due sullo stesso telefono**. Chi tira il dado più alto inizia usando entrambi i dadi. Il tavoliere rimane fermo e il riquadro dorato con la freccia indica a chi tocca. Se hai una pedina sulla barra centrale, tocca la barra e scegli una delle punte evidenziate per rientrare.

Per fare una pausa tocca il logo di Lunaria. Riapri Backgammon per riprendere la partita oppure entra in **Come si gioca** per provare le mosse nella guida illustrata. Per giocare in due così basta un telefono, anche in modalità aereo.

La [guida di Backgammon della versione 1.21.1](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.21.1/Lunaria-Arcade-1.21.1-preview.html), in inglese, illustra il lancio iniziale, le mosse e il punteggio del gammon. Alcuni pulsanti hanno cambiato nome da allora.

## Quale versione scegliere

| Dove vuoi giocare | Come iniziare |
| --- | --- |
| Su un telefono o un computer, anche senza Internet | Salva il file HTML offline e aprilo in un browser recente con JavaScript attivo. Contiene già giochi, illustrazioni e dizionari. |
| Su un telefono o tablet Android | Usa l’APK di prova su Android 9 o successivo con Android System WebView aggiornato. Puoi anche ospitare un tavolo Wi-Fi o collegarti tramite Nearby. |
| Su più dispositivi collegati alla stessa rete locale | Ospita la partita dall’app Android o dal server Python descritto più avanti. Gli amici possono aprire l’invito nel browser, anche su iPhone. |

L’APK fornito è una **versione di prova** (`it.lunaria.arcade.debug`, versione `1.23.0-debug`, codice 36). Se hai installato la 1.22.0 di prova, apri il nuovo APK e scegli **Aggiorna** per conservare i salvataggi. Sotto l’icona ora trovi **Lunaria Arcade**. Il numero di versione è nelle informazioni dell’app. Se Android propone un’installazione separata, controlla prima l’edizione e la firma. Una compilazione sul tuo computer può avere una firma diversa. Per ritrovare i salvataggi sul web usa lo stesso browser e lo stesso indirizzo.

## Tutti i 28 giochi

Nella schermata iniziale trovi 19 bolle. Alcune, come **Le Napoletane**, aprono un menu con più giochi. Qui li ho raggruppati per tipo.

| Categoria | Giochi |
| --- | --- |
| Rompicapi e solitari | Wordle, Sudoku, Prisma, Solitario classico, Spider |
| Tavolieri e griglie | Scacchi, Backgammon, Battaglia navale, Quattro in fila, Tris, MegaTris |
| Biliardo | Biliardo con Palla 8, Palla 9, Snooker e Tiri liberi |
| Le Napoletane | Briscola, Scopa, Scopone, Tressette, Sette e mezzo |
| Combinazioni di carte | Burraco, Canasta, Ramino, Scala 40, Machiavelli |
| Carte e fiches | Blackjack, Texas Hold’em, Poker italiano |
| Giochi di gruppo | Taboo, UNO, Cards Against Humanity **(18+)** |

Le fiches e i punti sono virtuali. Cards Against Humanity contiene materiale esplicito. Per partecipare a quel tavolo ogni giocatore deve confermare di essere maggiorenne.

## Giocare insieme

**Un solo dispositivo.** Nei giochi che lo prevedono, scegli la modalità sullo stesso telefono. In Battaglia navale, per esempio, puoi trascinare le navi dal molo oppure toccare una nave e poi la casella. A ogni cambio di turno il gioco nasconde la plancia.

**Sala amici.** Tocca l’icona delle due persone nella schermata iniziale e scrivi il tuo nome. La sala supporta **23 giochi** e accoglie fino a **otto persone**. I tavoli proposti dipendono dal numero di partecipanti. In Biliardo si usano due dispositivi. In Taboo il secondo schermo è riservato all’arbitro.

### Nearby su due telefoni Android

1. Installa l’**APK 1.23.0** su entrambi i telefoni e controlla che Google Play Services sia disponibile. Attiva Bluetooth e Wi-Fi e consenti a Lunaria di accedere ai dispositivi nelle vicinanze. Si può giocare senza router, hotspot o dati mobili.
2. Apri **Sala amici → Nearby** su entrambi i telefoni. Chi ospita tocca **Crea sala**. L’altra persona sceglie **Cerca partite vicine** e seleziona la sigla di sei caratteri che compare sul primo telefono.
3. A questo punto compare un codice numerico diverso dalla sigla della sala. Confrontalo sui due schermi e conferma solo se i numeri coincidono. Quando la sala indica **2 / 8**, chi ospita tocca **Scegli un gioco**.

Se la creazione o la ricerca si interrompe, leggi il messaggio in alto. Distingue fra autorizzazioni mancanti, Wi-Fi o Bluetooth disattivati, impostazioni di posizione e problemi con Google Play Services. Il permesso Wi-Fi corretto nella 1.22.0 è incluso nell’APK e non richiede un interruttore separato.

<details>
<summary>Versione 1.22.0 · Quattro in fila in sette mosse nella prova Nearby su Android 16</summary>

<img src="screenshots/nearby.png" width="300" alt="Quattro in fila in sette mosse nella prova Nearby su Android 16">

Il risultato sul primo dei due emulatori Android. Google Play Services ha usato Wi-Fi Direct, con i dati mobili spenti e senza una rete Wi-Fi condivisa. [Scarica la guida alla 1.22.0](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.22.0/Lunaria-Arcade-1.22.0-anteprima.html).

</details>

### Wi-Fi su una rete condivisa

Su una rete locale fidata scegli **Wi-Fi**. Chi ospita tocca **Crea sala** dall’app Android o dal server locale e condivide l’invito. Gli amici aprono il link nel browser o lo incollano nell’app. Il solo file HTML aperto dal disco non consente di ospitare la sala.

### Cambiare gioco insieme

Con entrambi i collegamenti, chi ospita può tornare alla schermata iniziale, aprire la sala e toccare **Cambia gioco**. La conferma termina la partita per tutti e tiene unito il gruppo.

Lascia aperta la scheda o l’app che ospita la partita. Se il processo si chiude, la sala termina. Una rete ospiti che isola i dispositivi può impedire il collegamento Wi-Fi. Per passare da Wi-Fi a Nearby occorre una nuova sala. Nella [guida al multiplayer](MULTIPLAYER.md) trovi anche gli inviti diretti, i permessi e le istruzioni per ricollegarti.

## Creare le versioni dai sorgenti

I [sorgenti web](app/src/main/assets/www/) contengono l’interfaccia e le regole dei giochi. L’[app Android](app/src/main/java/it/lunaria/arcade/) li carica in una WebView e aggiunge funzioni native come i collegamenti Nearby. Gli [strumenti Python](tools/) preparano gli stessi sorgenti per il browser. Esegui i comandi seguenti dalla cartella in cui trovi `settings.gradle`.

### Versione web e file offline

Serve Python 3.10 o successivo. Su Windows sostituisci `python3` con `py -3`.

```sh
python3 Esporta-web.py
```

Per giocare offline apri `edizioni/Lunaria-Arcade.html`. L’esportazione crea anche il sito statico in `edizioni/sito/` e la pagina che Android invia agli ospiti Wi-Fi in `app/src/main/assets/cards-guest.html`. Ripeti l’esportazione dopo aver modificato i file web.

Per vedere il sito sul computer esegui il comando seguente e apri [localhost:8000](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory edizioni/sito
```

Per ospitare una partita su una rete locale fidata, avvia invece il server dedicato. Apri l’indirizzo che compare nel terminale, crea la sala e condividi l’invito. Lascia aperti il server e la pagina di chi ospita per tutta la partita. Per fermare il server premi **Ctrl+C**.

```sh
python3 tools/carte-sala.py --html edizioni/Lunaria-Arcade.html
```

### Android

1. Esegui prima l’esportazione web descritta sopra per creare la pagina degli ospiti.
2. Apri la cartella principale del progetto in Android Studio con JDK 17 e Android SDK 36. Alla prima compilazione consenti a Gradle di scaricare le dipendenze. Il progetto include Gradle Wrapper 8.13 e usa Android Gradle Plugin 8.11.1.
3. Premi **Run** oppure esegui `./gradlew :app:assembleDebug` su macOS o Linux, `.\gradlew.bat :app:assembleDebug` in Windows PowerShell. Trovi l’APK in `app/build/outputs/apk/debug/app-debug.apk`.

La [guida Android](Android.md) descrive i singoli moduli e gli aggiornamenti.

### Test e limiti delle verifiche

Con Node.js 22 o successivo puoi eseguire i [test](tests/) dalla cartella principale.

```sh
node --test tests/*.test.mjs
```

Il [resoconto della 1.23.0](VERIFICHE.md) riporta **427 test Node.js superati** e una compilazione Android riuscita con 0 errori e 13 avvisi di Lint. Su un emulatore Android 16, dopo l’aggiornamento dalla 1.22.0, una partita a Prisma si è riaperta con lo stesso stato. La schermata iniziale e la guida di Sette e mezzo sono state verificate offline nelle 18 lingue.

- **Prisma.** La posizione finale coincideva con l’anteprima in tutti i [336 trascinamenti simulati](PRISMA-TOCCO.md) in Chrome. Le [81.000 partite simulate](PRISMA-BILANCIAMENTO.md) confrontano tre strategie di gioco ai vari livelli. La durata della tua partita dipende dalle tue mosse.
- **Carte.** Le [verifiche](AUDIT-CARTE.md) coprono [35 milioni di mescolamenti](DISTRIBUZIONI.md) e [32 scenari da un milione di distribuzioni ciascuno](MANI.md). Dopo la correzione per i confronti multipli le frequenze osservate risultano compatibili con le probabilità attese. Scostamenti piccoli potrebbero sfuggire ai test.
- **Dispositivi.** Per il multiplayer locale ho usato più client Chrome su PC. Restano da verificare il trascinamento su schermi reali e la portata, la latenza e la stabilità di [Nearby tra telefoni](COLLAUDO-NEARBY.md).

## Come ho usato l’intelligenza artificiale

Ho scelto i giochi, le modalità per giocare insieme e le modifiche da introdurre tra una versione e l’altra. ChatGPT e OpenAI Codex mi hanno aiutato a scrivere il codice, perfezionare i comandi, verificare le regole e preparare la documentazione. Per le immagini elencate nelle [note sulle illustrazioni](Illustrazioni.txt) ho usato OpenAI ImageGen.

## Crediti e riutilizzo

Lunaria è un progetto indipendente. Nei [crediti](CREDITS.md) ho raccolto i riferimenti per illustrazioni, suoni, dizionari, caratteri e materiali di terzi. Le condizioni variano. In particolare, la licenza dell’adattamento, della traduzione e del modulo di Cards Against Humanity richiede un uso non commerciale e la condivisione alle stesse condizioni. Consulta i [crediti integrali dell’app](app/src/main/assets/www/legal/credits.txt) e la [cronologia delle versioni](LEGGIMI.md).
