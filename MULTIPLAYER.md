# Lunaria Arcade 1.24.0 · Multiplayer

L’APK **Lunaria-Arcade-1.24.0-prova.apk** aggiorna la **1.23.0 di prova** con lo stesso identificativo `it.lunaria.arcade.debug` e la stessa firma. Aprilo e scegli **Aggiorna** senza disinstallare l’app. Se hai anche la prova Nearby 1.19.0, quella rimane separata e i suoi dati non vengono trasferiti. Se Android propone una nuova installazione, verifica quale edizione stai usando prima di procedere.

## Nearby su due telefoni Android

1. Aggiorna entrambi alla **1.24.0**. Attiva Bluetooth e Wi-Fi e consenti a Lunaria l’accesso ai **Dispositivi nelle vicinanze**. Non occorre abbinare i telefoni nelle impostazioni, usare i dati mobili, configurare un hotspot o collegarsi allo stesso router.
2. Sulla home apri **Sala amici → Nearby** su entrambi i telefoni. Una persona sceglie **Crea sala**, l’altra **Cerca partite vicine**. Seleziona la sigla di sei caratteri che vedi sul primo telefono.
3. Controlla che il nuovo codice numerico sia identico sui due schermi. Solo in quel caso conferma su entrambi. Quando la sala indica **2 / 8**, chi ospita può scegliere il gioco.

Se **Crea sala** si interrompe subito, controlla il messaggio in alto. L’app distingue i problemi di permessi, radio, posizione, servizi Google, pubblicazione e ricerca. Se apri le impostazioni dal messaggio di Lunaria, torna nell’app dopo aver corretto il problema. Se ricompare l’errore, annota il testo e l’eventuale numero finale, il modello di telefono e quale pulsante hai premuto. Evita di condividere codici di conferma e inviti attivi.

La versione 1.22.0 dichiara `CHANGE_WIFI_STATE` anche oltre Android 12L. È un permesso normale del pacchetto. Non occorre cercare un interruttore separato. Per un errore temporaneo all’avvio, Lunaria riprova una sola volta. [Dettagli sul collaudo](VERIFICHE.md)

## Backgammon sullo stesso telefono

1. Apri **Backgammon** e scegli il colore del Giocatore 1. La difficoltà vale solo contro il computer.
2. Tocca **In due sullo stesso telefono**. Non serve una sala, un invito o una connessione. Chi ottiene il dado più alto inizia usando entrambi i dadi.
3. Il riquadro dorato con la freccia indica chi gioca. Le punte sono numerate da 24 a 1 per chi muove. Il Giocatore 1 esce in basso a destra, il Giocatore 2 in alto a destra. Se hai pedine sulla barra, toccale al centro per rientrare.
4. Per fare una pausa torna alla home di Lunaria. Riapri Backgammon per riprendere. La X con conferma abbandona la partita. **Rivincita** mantiene i colori e ripete il lancio iniziale.

## Sala amici

1. Apri **Sala amici** con l’icona delle due persone nella home. Tutti i telefoni che usano l’app devono avere la versione 1.21.0 o successiva per vedere la sala.
2. Scrivi il tuo nome. Per giocare fra Android senza router, scegli **Nearby** e **Crea sala**. Gli amici scelgono **Nearby** e **Cerca partite vicine**. Verificate i codici di abbinamento. Sulla stessa rete locale potete scegliere **Wi-Fi** e usare il link una sola volta. Il collegamento Wi-Fi può essere aperto nel browser o incollato nell’app.
3. Chi ospita tocca **Scegli un gioco**. Sono mostrati i giochi che possono accogliere il gruppo. Dopo la selezione si apre il tavolo sui dispositivi collegati. Conferma l’avvio dal tavolo se richiesto. Per Cards Against Humanity ogni ospite deve aver confermato la maggiore età.
4. Per cambiare gioco torna alle bolle con il logo di Lunaria. L’icona mostra il numero di persone online. Il punto diventa ambra se qualcuno risulta scollegato o il collegamento è interrotto. Tocca l’icona e scegli **Cambia gioco**. La conferma termina il tavolo corrente per tutti e tiene unito il gruppo. **Termina partita** consente anche di aprire di nuovo l’accesso ad altri amici.
5. Con **Chiudi la sala** l’host termina la connessione per tutti. Un ospite può usare **Lascia la sala** per uscire.

La sala resta attiva mentre Lunaria è aperta. Evita di chiudere l’app o la scheda del browser. Il gruppo non sopravvive alla chiusura del processo sul telefono che ospita. Per cambiare da Wi-Fi a Nearby occorre una nuova sala. Le partite aperte dal pulsante di rete di un singolo gioco mantengono gli inviti diretti e non diventano automaticamente una Sala amici.

La sala accoglie fino a 8 persone e supporta 24 giochi. Per Mahjong aggiorna tutti alla 1.24.0. Il tavolo ospita da due a quattro persone e i bot completano i posti liberi. Nei giochi di coppia i posti liberi possono essere completati da bot. In Biliardo si usano due dispositivi. In Taboo il secondo telefono è dell’arbitro. In questi ultimi due giochi l’uscita dal tavolo riporta il gruppo in sala. Il file HTML aperto direttamente dal disco è adatto al gioco locale. Per ospitare via Wi-Fi usa l’APK o il server locale.

Il modulo `lounge.mjs` conserva la connessione reale. Ogni tavolo riceve un identificativo temporaneo. Le mosse riportano tale identificativo e i pacchetti tardivi di un gioco precedente sono scartati. Ogni ospite riceve solo la propria vista del tavolo. L’host conserva le regole e lo stato completo.

## Invito diretto a un gioco senza router

Installa la stessa versione Android sui dispositivi. Aggiorna WebView e Google Play Services prima di partire. Per giocare bastano i telefoni, con Bluetooth e Wi-Fi accesi. Non occorre collegarsi a una rete, configurare un hotspot o inserire un indirizzo IP. Nearby sceglie i mezzi radio disponibili.

1. Sul telefono che ospita, apri ad esempio **Texas Hold’em → Wi-Fi · Nearby → Nearby → Ospita con Nearby**. Appare una sigla di sei caratteri.
2. Sugli altri telefoni apri **lo stesso gioco** e scegli **Wi-Fi · Nearby → Nearby → Cerca partite vicine**. La lista si aggiorna automaticamente. Seleziona la sigla dell’host.
3. Confronta il codice di verifica mostrato da Android sui due schermi. Conferma su entrambi solo se coincide. La sigla del tavolo serve per la ricerca, il codice per autenticare il collegamento.
4. Per otto persone scegli zero posti del computer, aspetta che siano presenti tutti i giocatori e tocca **Inizia**. Tieni l’app in primo piano su tutti i telefoni.

Nei 22 giochi di carte e da tavolo con invito diretto, tocca il logo Lunaria per tornare alle bolle. La barra **Riprendi** mostra chi è connesso e quando tocca a te. La X chiede conferma prima di chiudere la sala o lasciare il posto. Lascia Lunaria in primo piano. Per Biliardo e Taboo resta nella schermata di gioco durante il collegamento.

UNO, Cards Against Humanity, Texas Hold’em e Blackjack accettano l’host più sette clienti. Gli altri giochi conservano i limiti delle rispettive regole. Nel biliardo si usano due dispositivi. In Taboo si collega il telefono dell’arbitro. Il limite di sette ospiti è applicativo. Google definisce la topologia a stella come 1 a molti, senza promettere un numero preciso di collegamenti per qualsiasi hardware.

**Wi-Fi locale** rimane una scelta distinta. Sulla stessa LAN si può continuare a condividere l’invito HTTP, anche con un browser su iPhone. Usa una rete fidata. Un singolo tavolo usa un solo trasporto. Il passaggio da Wi-Fi a Nearby richiede una nuova sala.

## UNO e Cards Against Humanity

Apri **Più dispositivi** su entrambi i telefoni. Per giocare sullo stesso Wi-Fi scegli **Wi-Fi**. Chi ospita crea il tavolo e condivide l’invito. Gli altri aprono il link oppure lo incollano nel campo di adesione. Per giocare senza rete comune scegli **Nearby** nell’app Android, accetta le autorizzazioni e confronta i codici. Tutti usano la stessa versione di Lunaria.

UNO richiede almeno due posti e quattro per la modalità a coppie. Per Cards Against Humanity servono almeno tre posti. Si possono aggiungere bot nella sala. I giochi usano lo stesso trasporto e viste private per posto, con motori di regole distinti. I bot possono coprire i posti temporaneamente assenti. Chi ospita deve tenere l’app attiva. Una chiusura del processo dell’host interrompe la partita in rete.

## Architettura e compatibilità

La versione 1.24.0 contiene un progetto Android Java e una versione web. Il gioco si esegue nella WebView locale servita da GameAssets. Il browser dell’invitato Wi-Fi resta isolato in GuestActivity, privo dei collegamenti nativi. La logica di gioco, l’ordine dei turni, le proiezioni private delle carte e la gestione dei bot restano nel codice JavaScript dell’host. Non occorre una seconda implementazione delle regole in Java.

| Parte | Responsabilità |
| --- | --- |
| card-session.mjs, pool-room.mjs, giri-link.mjs | Stato, comandi, vista per giocatore o arbitro e logica specifica della partita |
| table-presence.mjs, table-dock.mjs | Mantengono la sessione e il suo aggiornamento quando si torna alle bolle. La barra mostra solo lo stato della sala |
| room-transport.mjs | Interfaccia asincrona roomRequest. Instrada una richiesta via Wi-Fi o Nearby. Mantiene separate le richieste in corso e ignora risposte tardive |
| RoomService.java | Posti, chiavi di accesso, blocco della sala, coda delle mosse, conferme e ultima vista privata per posto |
| CardLanServer.java | Server HTTP e inviti compatibili con il percorso /cards-api preesistente |
| NearbyBridge.java, NearbyRoom.java | Pubblicazione, ricerca, connessioni, gestione dei messaggi e recupero della sessione |
| NearbyPermissions.java, NearbyDialogs.java | Richiesta dei permessi, scelta della sala e verifica reciproca dei codici |

Un nuovo trasporto può essere registrato in room-transport.mjs implementando create, join, poll, publish, move, sync, leave e close. La modalità online richiederebbe anche autenticazione, accesso sicuro e un servizio raggiungibile. Questa versione non introduce un server remoto.

Il progetto mantiene Android 9 come minimo, SDK 36, Java 8 con JDK 17, Android Gradle Plugin 8.11.1, Gradle 8.13 e AndroidX WebKit 1.14.0. La libreria Google play-services-nearby è fissata alla **19.3.0**. La 19.5.1 compila in Java, ma i suoi metadati Kotlin 2.4 superano quelli leggibili dal Lint del progetto. Anche la 19.4.0 usa metadati più recenti, 2.3. La 19.3.0 contiene le API necessarie e metadati 1.9. Verificare di nuovo queste versioni in caso di aggiornamento degli strumenti.

Il codice Android espone LunariaNearby solo alla pagina principale dell’origine HTTPS locale, su WebView con WEB_MESSAGE_LISTENER. Senza questa funzione rimangono i percorsi esistenti. Se Play Services manca o i permessi vengono negati, l’utente può scegliere il Wi-Fi. Le richieste Nearby non vengono inoltrate automaticamente alla LAN. L’interfaccia web di scelta della rete è localizzata nelle 18 lingue dell’app. I dialoghi Android aggiunti seguono la lingua del sistema, con italiano e inglese.

**iOS**. Google offre Nearby Connections per Swift. L’archivio ricevuto non contiene un progetto Xcode né un contenitore iOS. Safari e l’edizione HTML non possono utilizzare l’SDK nativo. Per il collegamento diretto Android–iOS servirebbe un’app iOS con SDK Swift, descrizioni delle autorizzazioni ed entitlements per i mezzi scelti, lo stesso identificativo del servizio, strategia star e protocollo v1. L’interoperabilità andrebbe collaudata su telefoni misti.

## Permessi e ciclo di vita

I permessi di esecuzione vengono richiesti solo scegliendo di ospitare o cercare con Nearby. L’app non attiva le radio da sola. I dispositivi senza Bluetooth o con permessi negati conservano l’accesso agli altri giochi.

| Versione Android | Richieste a runtime |
| --- | --- |
| 9, API 28 | Posizione approssimativa |
| 10–11, API 29–30 | Posizione approssimativa e precisa |
| 12 e 12L, API 31–32 | Posizione approssimativa e precisa, Bluetooth per scansione, connessione e pubblicazione |
| 13–16, API 33–36 | Bluetooth per scansione, connessione e pubblicazione, dispositivi Wi-Fi vicini |

Fino ad Android 12L può servire la posizione attiva per la ricerca. Il gioco non rileva coordinate. Non servono permessi per i file. Il permesso INTERNET già presente serve al percorso HTTP locale. Un eventuale passaggio al target 37 richiederà di rivedere le autorizzazioni per la rete locale.

- Una sola sala Nearby attiva per app. La pubblicazione usa il servizio it.lunaria.arcade.rooms.v1 e il nome L1.&lt;gioco&gt;.&lt;id sala&gt;. Ricerca e pubblicazione impostano entrambe P2P_STAR. Il nome pubblicizzato non include carte, nomi dei partecipanti o credenziali.
- I client fermano la ricerca alla selezione della sala. Il limite conta anche i collegamenti in attesa di conferma. Solo dopo l’accettazione reciproca passano i messaggi JSON UTF-8 tramite payload BYTES. Il limite per richiesta remota è 8 KiB e quello per risposta è 256 KiB. Un comando di gioco non supera 2 KiB.
- L’host riceve richieste di ingresso, mossa, sincronizzazione e uscita. Il servizio non accetta dai client le operazioni riservate all’host. La mano viene serializzata per il singolo posto. I messaggi di sincronizzazione ripetuti omettono le viste invariate già confermate.
- Nei tavoli il controllo periodico Nearby è configurato a 180 ms dopo il completamento del precedente. Non è una misura della latenza. Le mosse usano un identificativo stabile per i tentativi e una revisione per scartare quelle obsolete. Il servizio conserva gli ultimi 128 identificativi per posto.
- Le richieste di conferma in arrivo vengono mostrate una alla volta. Ogni finestra ha fino a 60 secondi dal momento della visualizzazione. L’apertura ha un limite complessivo di 150 secondi per dispositivo. Confermate i codici senza indugio, soprattutto in caso di più rientri.
- Il client cerca automaticamente la stessa sala per circa 90 secondi dopo il rilevamento della perdita, anche se cambia l’identificativo radio. Si conferma nuovamente il codice. Il client riusa la richiesta di ingresso e controlla che posto e credenziali coincidano. La prima sincronizzazione ricostruisce la vista completa.
- Dopo 35 secondi senza contatti il posto risulta offline. Si applicano le regole del gioco, ad esempio check o fold nel poker. Dopo 120 secondi di assenza il posto Nearby viene segnato come abbandonato. Nel Texas Hold’em l’abbandono definitivo esclude il giocatore dalle mani successive e conserva le fiches residue. Un giocatore già in all-in resta in gara per il piatto della mano in corso. Il tavolo Wi-Fi conserva la propria politica di scadenza. La sala Nearby si chiude anche dopo circa due minuti senza richieste dall’interfaccia locale.
- Lo stato risiede nell’app che ospita. Il recupero automatico copre interruzioni del collegamento mentre le app rimangono in esecuzione. La chiusura del processo host termina la sala. Il riavvio del processo client non garantisce il recupero del posto. Non è prevista migrazione dell’host.

## Build e verifiche ripetibili

La build debug usa il codice versione 37. Per un aggiornamento in sede serve anche la chiave di firma originale, che rimane fuori dallo ZIP. La versione 1.19.0 separata usava `it.lunaria.arcade.nearby.preview`.

Dalla radice del progetto, con Android SDK 36, JDK 17, Node 22 o successivo e Python 3, eseguire i comandi seguenti. Il primo scaricamento di dipendenze e strumenti richiede Internet. Genera i file HTML per gli ospiti e per il gioco offline prima della prima compilazione e dopo ogni modifica alle risorse web.

```sh
python3 Esporta-web.py
./gradlew :app:assembleDebug :app:lintDebug
node --test tests/*.test.mjs

# Impostare ANDROID_HOME sulla cartella del proprio SDK.
mkdir -p app/build/test-libs
export JSON_JAR="$PWD/app/build/test-libs/json-20250517.jar"
curl -fL https://repo.maven.apache.org/maven2/org/json/json/20250517/json-20250517.jar -o "$JSON_JAR"
sh tests/test-rooms.sh
```

L’APK si trova in app/build/outputs/apk/debug/app-debug.apk. Il JAR org.json serve solo ai test JVM. Le classi sostitutive in tests/bridge non entrano nell’app. Per i risultati già raccolti consultare [VERIFICHE.md](VERIFICHE.md). Per le prove su telefoni reali usare [COLLAUDO-NEARBY.md](COLLAUDO-NEARBY.md).

## Riferimenti

- [Google Nearby Connections e strategie](https://developers.google.com/nearby/connections/strategies)
- [Permessi per Android](https://developers.google.com/nearby/connections/android/get-started) e [autenticazione delle connessioni](https://developers.google.com/nearby/connections/android/manage-connections)
- [ConnectionsClient e limiti dei payload](https://developers.google.com/android/reference/com/google/android/gms/nearby/connection/ConnectionsClient)
- [Configurazione nativa per Swift](https://developers.google.com/nearby/connections/swift/get-started)
- [Versioni pubblicate su Google Maven](https://dl.google.com/dl/android/maven2/com/google/android/gms/play-services-nearby/maven-metadata.xml)
