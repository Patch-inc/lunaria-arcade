# Lunaria Arcade per Android

Mahjong, Wordle, Taboo, UNO, Cards Against Humanity, Sudoku, Solitario classico, Spider, Quattro in fila, Tris, MegaTris, Scacchi, Burraco, Canasta, Ramino, Scala 40, Machiavelli, Biliardo, Prisma, Blackjack, Texas Hold’em, Poker italiano, Backgammon, Battaglia navale, Briscola, Scopa, Scopone, Tressette e Sette e mezzo sono inclusi nell’APK, insieme alle immagini, alle 18 lingue dell’interfaccia e ai dizionari italiano e inglese. Al primo avvio basta una versione aggiornata di Android System WebView. L’app funziona da Android 9 (API 28). Le partite in solitario e quelle a turno sullo stesso telefono funzionano anche in modalità aereo. Per Mahjong, UNO, Cards Against Humanity, Biliardo, Blackjack, entrambi i poker, Burraco, Canasta, Ramino, Scala 40, Machiavelli, Scacchi, Quattro in fila, Tris, MegaTris, Backgammon, Battaglia navale e i cinque giochi delle Napoletane il telefono che ospita crea un invito sulla rete locale. Gli amici possono aprirlo nel browser o incollarlo in Partecipa dentro l’app. Nel biliardo si può anche rispondere a un vecchio invito WebRTC LUNA1.

## Partite vicine su Android

L’APK **Lunaria-Arcade-1.24.0-prova.apk** aggiorna la **1.23.0 di prova** con lo stesso identificativo `it.lunaria.arcade.debug` e la stessa firma. Aprilo e scegli **Aggiorna** senza disinstallare l’app. Se hai anche la prova Nearby 1.19.0, quella rimane separata e i suoi dati non vengono trasferiti. Se Android propone una nuova installazione, verifica quale edizione stai usando prima di procedere.

La [guida al multiplayer](MULTIPLAYER.md) descrive Nearby, Wi-Fi, permessi, compatibilità e tempi di recupero. Le [prove su telefoni](COLLAUDO-NEARBY.md) richiedono Google Play Services già disponibili.

## Aprire e compilare

1. Estrai lo ZIP oppure clona il repository. Dalla cartella che contiene `settings.gradle` esegui `py -3 Esporta-web.py` su Windows o `python3 Esporta-web.py` su macOS e Linux. Questo passaggio genera la pagina per gli ospiti Wi-Fi. In Android Studio scegli **Open** e seleziona la stessa cartella.
2. Lascia terminare la sincronizzazione. Il progetto usa Android SDK 36, Android Gradle Plugin 8.11.1, Gradle 8.13 e JDK 17. Al primo avvio serve una connessione per scaricare gli strumenti. Android Studio può installare l’SDK mancante.
3. Scegli il tuo telefono o un dispositivo virtuale e premi **Run ▶**. La versione di sviluppo ha l’identificativo `it.lunaria.arcade.debug` e può convivere con l’APK firmato.

Per creare un APK di prova dal terminale del progetto:

- Windows PowerShell: `.\gradlew.bat :app:assembleDebug`
- macOS o Linux: `./gradlew :app:assembleDebug` (se necessario, esegui prima `chmod +x gradlew`).

L’APK compare in `app/build/outputs/apk/debug/app-debug.apk`.

## Modificare i giochi

I file in **app/src/main/assets/www/** entrano direttamente nell’APK alla compilazione successiva. Puoi modificarli con Android Studio, VS Code o un altro editor.

| Cosa vuoi cambiare | File nella cartella www |
| --- | --- |
| Sfere della home, trascinamento e zoom | `launcher.mjs`, `honeycomb.mjs`, `atlas.css` |
| Menu delle modalità e navigazione | `modes.mjs`, `app.mjs` |
| Wordle e dizionari | `word.mjs`, `words-core.mjs`, `words.json` |
| Biliardo, fisica e avversari | `pool-ui.mjs`, `rules.mjs`, `physics.mjs`, `bot.mjs`, `ai-worker.mjs` |
| Selettore dell’effetto e tabellino | `pool-controls.mjs`, `pool-feedback.css` |
| Suoni dei giochi | `game-audio.mjs`, `foley-cues.mjs`, `audio/tabletop.wav` |
| Regole e colori dello snooker | `snooker-rules.mjs`, `snooker-colours.mjs` |
| Collegamento tra due giocatori | `net-ui.mjs`, `peer.mjs` |
| Prisma, forme e difficoltà | `prisma.mjs`, `prisma-core.mjs`, `prisma-balance.mjs`, `prisma-placement.mjs`, `prisma-studio.css` |
| Lingue, immagini e temi | `strings.json`, `flags.mjs`, `art/`, `style.css`, `atlas.css` |

Per modificare Wordle apri `words.json`. Ogni lingua comprende 5, 6 e 7 lettere. Aggiungi i tentativi validi in `allowed` e le soluzioni giornaliere in `answers`. Ogni soluzione deve comparire anche in `allowed`. Usa le lettere A–Z maiuscole e consulta le attribuzioni in `legal/credits.txt`.

Per aggiungere un gioco, registra la sfera in `launcher.mjs` e la schermata in `app.mjs`. In `app/src/main/java/it/lunaria/arcade/`, `MainActivity.java` gestisce le barre di sistema. Il pulsante Indietro è gestito da `MainGameHost.java`. `GameAssets.java` serve i file locali con i tipi corretti per moduli JavaScript, dizionari e worker. `www/android-shell.js` collega tema e navigazione ad Android. I test delle regole di Prisma si eseguono dalla radice con `node --test tests/prisma.test.mjs` (Node 22 o successivo).

## Compilare i prossimi aggiornamenti

Per aggiornare l’edizione di prova serve anche la chiave debug originale. Una nuova compilazione su un altro computer con la chiave generata automaticamente avrà una firma diversa. Le indicazioni seguenti riguardano chi usa l’edizione release `it.lunaria.arcade`, che ha una firma distinta.

1. In `app/build.gradle` incrementa `versionCode` di un’unità per l’aggiornamento successivo. Aggiorna anche l’etichetta visibile `versionName`. Mantieni `applicationId 'it.lunaria.arcade'`.
2. Estrai il tuo archivio personale di firma. In Android Studio apri **Build → Generate Signed App Bundle or APK**, scegli **APK**, il modulo **app** e il file `Lunaria-release.p12`. Scegli l’alias `lunaria` e usa la password del kit in entrambi i campi. Seleziona **release** e termina la procedura.
3. Apri sul telefono l’APK firmato e scegli **Aggiorna**. I progressi salvati dall’app restano disponibili finché mantieni l’origine locale, le chiavi di salvataggio e la compatibilità con i dati esistenti. L’app Android e il sito usano archivi separati.

Lo ZIP dei sorgenti può essere consegnato a chi sviluppa con te o a un’altra AI. Conserva privatamente una copia del kit di firma. Chi lo possiede può firmare aggiornamenti con la stessa identità.

Documentazione Android: [firma degli aggiornamenti](https://developer.android.com/studio/publish/app-signing) · [contenuti locali nella WebView](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content).

## Tavoli di carte

Blackjack e Texas Hold’em ammettono fino a otto persone e bot complessivi. Nel Poker italiano i posti sono da due a sei. In Ramino, Scala 40 e Machiavelli i posti sono da due a quattro. Burraco e Canasta si giocano in due oppure in due coppie. In solitario scegli i giocatori prima di iniziare. In Wi-Fi chi ospita può riempire i posti liberi dal selettore «Posti del computer».

Blackjack e Texas Hold’em si trovano in `blackjack.mjs` e `poker.mjs`. Il tavolo usa `cards-screen.mjs`, `card-session.mjs` e `cards.css`. Il suono delle carte proviene da `card-audio.mjs` e `audio/cards.wav`.

Dopo aver modificato i giochi esegui `python3 Esporta-web.py` (su Windows `py -3 Esporta-web.py`) dalla cartella del progetto prima di compilare. Lo script rigenera la pagina contenuta nell’APK che gli amici ricevono quando aprono l’invito via Wi-Fi. Il collegamento Android è gestito da `CardLanServer.java`. Per controllare le regole esegui `node --test tests/*.test.mjs`.

Lunaria Arcade · Tavoli di carte sulla stessa rete Wi-Fi

Ospitare dal telefono Android
Apri Blackjack o Poker, crea il tavolo e condividi l’invito dalla sala. Gli amici collegati alla stessa rete aprono il link nel browser del telefono. Lascia Lunaria aperta in primo piano sul dispositivo che ospita. Il tavolo accoglie chi lo crea e fino ad altri sette giocatori.

Ospitare con l’edizione portatile
1. Estrai lo ZIP, tenendo carte-sala.py e Lunaria-Arcade.html nella stessa cartella.
2. Sul computer esegui «python3 carte-sala.py» oppure «py carte-sala.py» su Windows.
3. Apri l’indirizzo stampato dal programma, scegli Blackjack o Poker e crea il tavolo. Condividi il link offerto dal gioco. Il programma sul computer e la pagina del giocatore che ospita devono restare aperti. Il server risponde sulla porta 8766 per impostazione iniziale. Per scegliere un’interfaccia o una porta diversa usa «--ip INDIRIZZO --port NUMERO».
4. Se il sistema chiede di autorizzare Python sulla rete, seleziona la rete privata usata per giocare. Gli ospiti devono poter raggiungere il dispositivo che ospita. Alcune reti alberghiere o reti ospiti isolano i dispositivi fra loro.

La rivincita riutilizza l’invito finché la sala è aperta. Per riprendere il posto ricarica la stessa scheda del browser. Chi sceglie di lasciare il tavolo potrà partecipare di nuovo quando si riaprono i posti. Chiudendo il tavolo o fermando il server, l’invito scade. Una sala attiva resta aperta finché il gioco che ospita è in esecuzione. Creando una sala si liberano quelle inattive da almeno venti minuti; un cambio di indirizzo Wi-Fi può richiedere un nuovo invito. I dati delle mani vivono nella memoria del server e del dispositivo ospitante.

Il programma carte-sala.py usa Python 3 e la sua libreria standard. Il server Android usa i componenti di rete del sistema. Per i crediti del gioco e dei suoni consulta Preferenze → Crediti.
