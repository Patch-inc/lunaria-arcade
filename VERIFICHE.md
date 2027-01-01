# Verifiche di Lunaria Arcade 1.24.0

- Completati 450 test JavaScript su 450. Build e lint Android con 0 errori e 13 avvisi. Verificati identificativo, certificato di prova della 1.23.0 e 87 etichette dell’APK. Codice versione 37.
- Prove su emulatore Android 16 con WebView. Piccolo e grande solitario, zoom, risposta al quiz, avvio contro i bot e scarto. Decodificati tutti e dieci gli MP3 in stereo. Verificati anche i tre tipi di gesto del poker. L’emulatore permette di controllare la riproduzione digitale. Il timbro dell’altoparlante e la vibrazione sul telefono richiedono un ascolto sul dispositivo.
- In Chrome, controlli della home, della guida e del tavolo a 320, 390 e 970 pixel, compresa la lettura da destra a sinistra. Nel file HTML offline ho provato la rimozione di una coppia, il salvataggio, la ripresa, l’annullamento e una partita a quattro fino alla seconda mano. Le impostazioni musicali sono state provate nelle 18 lingue. La revisione dei testi non equivale a una verifica madrelingua completa.
- Musica offline su 29 giochi, cambio di brano nel poker, ritorno alla home, volume e interruzione. I dieci brani sono condivisi fra più giochi.
- Prova di Sala amici con 2 e 4 client Chrome sul server locale. Scarto da ciascun posto umano, passaggio da Mahjong a Scopa senza riconnettersi. In 30 viste ospite il server non ha inviato le mani altrui né l’ordine del muro. Restano da verificare Wi-Fi e Nearby tra dispositivi fisici, la distanza, le interruzioni radio e le sessioni prolungate.
- Simulazione del motore a quattro con 2.000 mani complete e difficoltà miste. Su 98.628 mosse si sono avute 1.998 vittorie e 2 pareggi. Il campione comprendeva 38 mani di sette coppie e 5 vittorie su un Kong aggiunto.

## Distribuzioni delle tessere

Mahjong usa il mescolamento Fisher–Yates della raccolta con interi casuali da Web Crypto e campionamento per rifiuto. Il controllo si ripete con `node tools/audit-decks.mjs tools/mahjong-results 1000000 mahjong`. Ogni copia fisica ha un identificativo distinto, anche se la faccia coincide con quella di altre copie.

| Schema | Tessere | Mescolamenti | Valore p globale |
| --- | ---: | ---: | ---: |
| Compatto | 48 | 1.000.000 | 0,358 |
| Tavolo | 136 | 1.000.000 | 0,401 |
| Tartaruga | 144 | 1.000.000 | 0,735 |

Nessuna copia fisica persa o duplicata nei 328 milioni di posizioni controllate e nessuna permutazione intera ripetuta due volte di seguito. Il confronto globale tra tessere e posizioni usa la statistica corretta per le permutazioni con (n−1)² gradi di libertà. Nel campione non sono emersi scostamenti significativi al 5%. Questi test non dimostrano l’assenza di ogni possibile difetto e non garantiscono la risolvibilità del solitario. I risultati grezzi sono in `tools/mahjong-results/`.

# Verifiche di Lunaria Arcade 1.23.0

- Completati 427 test JavaScript su 427. Compilazione Android riuscita, lint con 0 errori e 13 avvisi.
- Il nome installato è **Lunaria Arcade**. L’APK riporta 1.23.0, codice 36 e lo stesso identificativo e certificato di prova della 1.22.0. Verificate 87 voci di etichetta dell’APK e la schermata delle informazioni dell’app su Android 16.
- Sull’emulatore Android 16 ho aggiornato la 1.22.0 senza disinstallarla. Una partita salvata di Prisma si è riaperta con lo stesso stato. Con un trascinamento tramite ADB sono state confermate le quattro celle dell’anteprima.
- [Prisma e posizionamento](PRISMA-TOCCO.md) descrive 336 trascinamenti in Chrome su 48 geometrie e 7 profili, con 648 controlli aggiuntivi di impaginazione.
- [Prisma e difficoltà](PRISMA-BILANCIAMENTO.md) descrive il campionamento delle forme, otto passaggi di calibrazione e 81.000 partite di verifica.
- [Carte e multiplayer](AUDIT-CARTE.md), [mescolamento](DISTRIBUZIONI.md) e [mani](MANI.md) riportano metodo, risultati, anomalie prima e dopo correzione per i confronti multipli e limiti dei test.
- Sala su rete locale simulata con due client Chrome e passaggio tra Hold’em, Blackjack, poker italiano, Burraco, Canasta, Ramino, Scala 40, Machiavelli, Briscola, Scopa, Tressette, Sette e mezzo, UNO e Cards Against Humanity. Avvio di Scopone e Cards Against Humanity anche con quattro client. Verificati ingresso, avvio, cambio di gioco e chiusura della sala. Questi controlli sul PC non misurano il comportamento radio tra telefoni.
- File HTML riaperto in modalità offline in tutte e 18 le lingue con verifica della schermata iniziale e della guida di Sette e mezzo.
- Restano da provare il comfort del trascinamento con mani e schermi fisici e il comportamento di Nearby sui Pixel. Il collaudo di Nearby riportato sotto riguarda la versione precedente.

# Archivio delle verifiche di Lunaria Arcade 1.22.0

## Diagnosi e verifica di Nearby

Con la versione 1.21.1, su Android 16 con Google Play Services, **Crea sala** mostrava l’errore generico anche dopo aver concesso i permessi richiesti. Il registro del servizio segnalava la mancanza di `android.permission.CHANGE_WIFI_STATE` e l’interruzione di `startAdvertising()`. Il manifest limitava quel permesso all’API 32. Nella versione 1.22.0 il permesso è presente e concesso sull’API 36.

| Prova | Risultato |
| --- | --- |
| Installazione | Verificati firma, nome del pacchetto e passaggio dal codice versione 34 al 35. Aggiornamento sugli emulatori senza disinstallare |
| Due emulatori Android 16 con servizi Google | Avvio della sala, ricerca, selezione, verifica dello stesso codice sui due schermi e ingresso. Interfacce in inglese e in ceco |
| Nearby con Wi-Fi virtuale condiviso | Partita completa a Quattro in fila su sette mosse, sincronizzate fino al risultato |
| Nearby senza Internet e senza rete condivisa | Dati mobili disattivati e nessuna rete Wi-Fi associata su entrambi gli emulatori. Il servizio ha usato `ENCRYPTED_WIFI_DIRECT`. Sette mosse sincronizzate e vittoria sullo stesso lato. Passaggio a Backgammon e avvio su entrambi senza ricollegarsi. Ripetuto sull’APK finale |
| Connessioni simulate da 2, 4 e 8 partecipanti | Pubblicazione e ricerca con un nuovo tentativo in caso di errore temporaneo, rifiuto, timeout, perdita della conferma di ricezione, riconnessione, sette ingressi simultanei e chiusura |
| Wi-Fi locale | Server e due pagine Chrome. Apertura, ingresso, avvio di Quattro in fila e Backgammon nella stessa sala, chiusura. Superate anche le prove Java del server su interfaccia locale |
| Lingue e layout | Controllate le chiavi e i parametri in tutte le 18 lingue. A 320 px verificati 828 stati di menu e schermate iniziali e 504 guide. Accorciate due diciture finlandesi e ripetuti i controlli in finlandese. Verificati 108 avvisi Nearby simulati, compresa la visibilità a schermo |
| Compilazione e test | 412 test Node superati. Compilazione Android riuscita, Lint con 0 errori e 13 avvisi. Libreria Nearby 19.3.0 |

Due prove iniziali con rendering software si sono interrotte per la chiusura del processo dell’emulatore. Dopo il riavvio con accelerazione grafica del PC e più memoria, le prove di gioco si sono concluse. Le prove su emulatori non certificano la ricezione, la latenza o la stabilità prolungata su telefoni fisici. Il difetto riprodotto è compatibile con la segnalazione su Pixel 8 e 8a. Non sono disponibili registri dei due Pixel. [Piano di prova per dispositivi reali](COLLAUDO-NEARBY.md)

## Traduzioni

Riviste 1.173 voci esistenti del catalogo principale. Aggiunti dodici testi delle guide illustrate per lingua. Aggiornati anche i cataloghi specifici dei giochi e delle sale, i messaggi di risultato e le finestre native di Lunaria. Le 18 lingue sono disponibili offline. I controlli di completezza e spaziatura non equivalgono a una revisione madrelingua di ogni frase. I mazzi testuali, i dizionari di gioco e i contenuti scritti dai giocatori conservano la propria lingua.

---

# Archivio delle verifiche di Lunaria Arcade 1.21.1

## Backgammon sullo stesso telefono

- Superati tutti i **408 test automatici**. I cinque test nuovi coprono partite complete con entrambi i colori del Giocatore 1, cambio turno manuale, salvataggio, rientro obbligatorio dalla barra, punteggi, rivincita e separazione della partita offline dalla sala Wi-Fi.
- Nel browser e nel file HTML offline sono stati provati il lancio iniziale, il cambio di turno senza ruotare il tavolo, la numerazione delle punte, il caricamento della partita e la chiusura del tavolo. Con posizioni predisposte sono stati verificati una cattura, il rientro del Giocatore 2 dalla parte alta della barra, l’uscita dell’ultima pedina e il lancio della rivincita quando restava un dado da usare.
- Controllati il pulsante, gli indicatori del turno e il testo del percorso nella guida in tutte le 18 lingue. Prove a partire da 320 × 568 e in orizzontale a 812 × 375. Il controllo linguistico mirato riguarda il ceco della guida di Backgammon.
- In Sala amici due sessioni del browser hanno creato un tavolo, avviato Backgammon e chiuso la sala. Questa verifica riguarda l’avvio della partita sulla rete locale.
- Su Android l’arresto forzato inizialmente poteva perdere la partita. L’app ora registra sul dispositivo la posizione di Backgammon dopo ogni mossa locale, anche contro il computer. Sull’emulatore sono stati verificati il ritorno dalla guida con Indietro, il passaggio dalla home, il ripristino esatto di turno, dadi, colori e pedine dopo l’arresto del processo e la rimozione della partita dopo aver confermato l’uscita.
- Compilazione Android riuscita. Il controllo statico segnala 0 errori e 12 avvisi già presenti. Codice versione da 33 a 34. Aggiornamento dalla prova 1.21.0 verificato su emulatore, senza disinstallare. Nessuna prova su un telefono fisico.

---

# Verifiche di Lunaria Arcade 1.21.0

## Sala amici e Android

- **403 test JavaScript superati**, nessun errore o test saltato. I test della sala includono le mosse in ritardo, le viste private, le dimensioni della squadra, i posti scollegati, il consenso 18+ e il riutilizzo della stessa connessione.
- **23 giochi** avviati con il server locale e sessioni browser separate. Tre gruppi simulati da 2, 4 e 8 client complessivi, uno per ciascuna dimensione. Per ciascun gruppo una sola creazione e un solo ingresso per ospite in tutta la sequenza. Sono stati provati gli avvii e i passaggi tra giochi, non 23 partite complete.
- Due emulatori Android collegati con invito Wi-Fi. Avviati di seguito Forza 4, Scopa, UNO e Texas Hold’em. Verificate mosse da entrambi i dispositivi, Indietro Android dell’ospite, ripresa della stessa griglia con due gettoni, ritorno in sala e chiusura.
- Simulazioni della connessione Nearby con 2, 4 e 8 partecipanti. Verificati anche ingressi simultanei, perdita di conferme e rientro. Prove aggiuntive per le varianti di Biliardo e il ruolo dell’arbitro di Taboo. Nessuna prova fra radio fisiche e nessuna misura della latenza reale.
- Compilazione Android riuscita con 0 errori e 12 avvisi già presenti. Stessa app e firma della prova 1.20.1. Codice versione da 32 a 33. Aggiornamento installato su due emulatori, con data di prima installazione invariata.

## Grafica, audio e tatto

- 276 schermate verificate, 46 per ciascuna di sei configurazioni, comprese larghezza di 320 px, orientamento orizzontale, desktop, tedesco e arabo. Ricontrollati i 22 menu con le stelline dei bot.
- Taboo ha superato 23.375 controlli di ingombro nel browser. Sono state misurate 2.120 carte italiane e inglesi e 5 casi limite in 11 configurazioni, inclusi caratteri larghi e testi importati. Verificati anche rotazione e caricamento tardivo del carattere.
- Verificati i sei ambienti stereo, le variazioni di materiale e le dissolvenze. Provati i comandi audio sia con la versione web portatile sia con gli stessi file dell’app. L’anteprima contiene sei registrazioni dal motore audio.
- Controllato il collegamento al feedback tattile sull’app Android emulata. Gli impulsi di scrittura e cancellazione di Sudoku sono stati verificati con un ricevitore simulato, compresa la disattivazione. Intensità reale e qualità sugli altoparlanti del telefono non sono state valutate fisicamente.

---

# Verifiche di Lunaria Arcade 1.20.1

## Menu e guide

- 390 test JavaScript superati, senza errori o test saltati. I nuovi controlli coprono anche le illustrazioni di aiuto, i ventagli e le 24 frasi di apertura in 18 lingue.
- 46 schermate verificate in ciascuna di 6 configurazioni, per un totale di 276. Italiano a 320×568, 390×844, 812×375 e 1366×800, tedesco a 320×640 e arabo a 390×844. Controllati i percorsi dalle 19 bolle, i menu, gli avvii e le preferenze.
- Apertura di tutte e 28 le guide in italiano di giorno a 320 px, di notte a 390 px e in arabo di giorno a 326 px. Verificate immagini, intestazione fissa e assenza di scorrimento orizzontale. Provate le dimostrazioni di Sudoku e Prisma.
- In Sudoku, Solitari, Wordle e Prisma sono stati provati la scelta, la guida e il ritorno alle opzioni. Nel file HTML offline verificati anche Indietro e Avanti del browser. Provati 21 avvii dai menu e il rispetto del movimento ridotto per le carte di Scopa.

## Aggiornamento Android

- Compilazione riuscita. Il controllo Android ha segnalato 0 errori e 12 avvisi già presenti relativi alle API, al manifest, alle WebView e all’icona.
- Verificati firma identica e stesso identificativo della 1.20.0 di prova, con codice versione da 31 a 32. Aggiornamento riuscito su un emulatore Android mantenendo la data di prima installazione.
- Sull’APK aggiornato sono stati verificati la dimostrazione di Sudoku, il tasto Indietro di Android con griglia 6×6 conservata, il ritorno alla home e l’avvio di Scopa a quattro dopo la guida.
- Questa revisione riguarda l’interfaccia. Le verifiche Android sono state effettuate in emulazione. Le prove precedenti delle connessioni sono riportate sotto, senza nuovi test fra telefoni fisici per questa versione.

---

# Verifiche di Lunaria Arcade 1.20.0

## Riepilogo

- 383 test JavaScript superati, senza errori o test saltati. Comprendono motori, viste private, visualizzazione dei risultati, guide, importazione dei mazzi, dizionari e simulazione dei tavoli.
- Compilazione Android e controllo lint completati con 0 errori e 12 avvisi. Sono segnalazioni relative alle API per versione, alle opzioni del manifest, a JavaScript nelle WebView e alle risorse dell’icona.
- Stessa firma verificata con apksigner e stesso identificativo della 1.19.1 di prova. Codice versione da 30 a 31. Aggiornamento eseguito su due emulatori Android.
- Prove Wi-Fi di UNO e Cards Against Humanity con invito dall’app Android e apertura in una seconda app Android emulata. Tavoli da 2, 4 e 8 posti, con ospiti software aggiuntivi per 4 e 8. In UNO sono state controllate la distribuzione separata delle mani e la sincronizzazione del tavolo. In Cards Against Humanity sono stati verificati anonimato, esito condiviso e passaggio del giudice. Per entrambi verificati ritorno alla home, ripresa e chiusura del tavolo.
- Test Java di RoomService, NearbyRoom, server locale, permessi Android 28–36 e collegamento a stella con radio simulate. Provati 2, 4 e 8 posti per Poker, UNO e Cards Against Humanity, inclusi conferme perse e rientro. Il comportamento di Nearby su radio fisiche e la latenza effettiva non sono stati misurati. Vedi [collaudo Nearby](COLLAUDO-NEARBY.md).
- Verificati in Chrome i menu di UNO e Cards Against Humanity nelle 18 lingue a 320 px. In UNO provata una partita a quattro a coppie passando il telefono, con ripresa locale, contestazione del +4 e rivincita. Verificato il selettore Android per importare un mazzo di prova da file.
- Provate le nove guide di biliardo e carte napoletane nelle 18 lingue a 310 px, i 90 abbinamenti fra riepilogo delle Napoletane e lingua a 320 px e le guide di carte su più larghezze. Le spiegazioni aggiuntive per alcuni esempi sono disponibili in italiano e inglese. In Snooker i cinque passaggi sono tradotti nelle 18 lingue.
- Controllato l’HTML portatile aperto direttamente da disco, con le 19 bolle, una mano di UNO e la scelta dei mazzi di Cards Against Humanity. I cataloghi Wordle delle soluzioni sono identici a quelli della 1.19.1.

## Storico · 1.19.1


Le prove con radio simulate verificano il protocollo. Le partite via HTTP usano il server Android e la rete virtuale degli emulatori. La disponibilità della radio, i tempi di abbinamento e la stabilità di Nearby senza Internet con 2, 4 e 8 telefoni fisici sono ancora da misurare. Il [piano di collaudo](COLLAUDO-NEARBY.md) distingue queste prove.

## Aggiornamento Android

L’APK debug usa `it.lunaria.arcade.debug`, codice versione 30. Verificati i certificati della 1.18.0 e della 1.19.1. Due emulatori Android 15 (API 35) hanno accettato l’aggiornamento in sede con `adb install -r`. Il confronto prima e dopo ha verificato lingua, tema, carte dei quattro giocatori, tavolo, turno, revisione e mano coperta alla riapertura di Scopone.

Alla prima prova i vecchi profili WebView di laboratorio perdevano già le scritture recenti al riavvio della 1.18.0. Su uno di essi LevelDB segnalava un record corrotto. Si sono conservati separatamente i vecchi profili e si è ripetuto il ciclo con due profili nuovi, verificando la persistenza anche prima dell’aggiornamento. La prova copre i dati salvati correttamente dalla versione di partenza. La 1.19.1 non recupera dati mancanti né importa quelli della prova Nearby separata.

## Prove automatiche

| Controllo | Esito |
| --- | --- |
| Gradle, JDK 17, SDK 36, Google Nearby 19.3.0 | APK debug con la stessa firma della 1.18.0. Android Lint completato con 0 errori e 12 avvisi |
| Node, tutti i test del progetto | 324 superati su 324, inclusi i test dei tavoli, delle interruzioni e della barra Riprendi |
| Partita di Texas Hold’em in contesti JavaScript isolati | 2, 4 e 8 partecipanti. Mano completa e distribuzione successiva, verifica di turno, piatto, carte private e saldi. Conferma persa, ritrasmissione della mossa, revisione obsoleta e chiusura |
| RoomService con orologio simulato | Scacchi in 2, Burraco in 4, poker in 8. Credenziali, ospite in eccesso, scadenze, deduplicazione e ripresa |
| Protocollo Nearby in JVM | 100 aggiornamenti e 10 riconnessioni per ciascuna configurazione di 2, 4 e 8 partecipanti. Verificata la consegna della sola vista autorizzata |
| Controller Android con radio simulate | 2, 4 e 8 partecipanti. Permessi negati, verifica rifiutata, nono dispositivo, cambio identificativo, vecchio collegamento a tavolo pieno, risposta persa, chiusura e arresto dell’host |
| Matrice dei permessi | Verificate le richieste previste per ogni livello API da 28 a 36. I dialoghi di sistema richiedono un telefono |
| Interfaccia in Chromium con risposte Android simulate | 210 scenari superati. Per ognuno dei 21 giochi con funzioni di rete sono stati provati host, ospite, Wi-Fi, annullamento e permesso negato su schermi 390 × 844 e 320 × 568 |
| Connessioni simultanee simulate | Sette ingressi e rientri dopo il cambio degli identificativi radio. Undici secondi a conferma, 77 in totale. Rimosse richieste annullate sia visibili sia in attesa |
| Home in Chromium | Continuità del poker simulato su schermi 320 × 568, 844 × 390 e 390 × 844, conteggio presenti, ripresa, annullamento e chiusura singola |
| Tavoli su rete locale | Completata una mano di Scopone da 40 mosse e iniziata la successiva con due emulatori Android e due ospiti HTTP aggiuntivi. L’host riceve gli ingressi anche nella Home |
| Otto posti su rete locale | Texas Hold’em e Blackjack su due emulatori e sei ospiti HTTP aggiuntivi. Verificati limite di capienza, viste private e disposizione delle carte. Senza Google Play Services il dialogo segnala il requisito e il Wi-Fi rimane disponibile |

Gli avvisi Lint riguardano costanti di permessi recenti selezionate in base alla versione, attributi ignorati sui sistemi precedenti, JavaScript nelle WebView, backup e icone. Il controllo sul vecchio metodo Indietro è escluso solo su quel metodo. Serve fino ad Android 12L e l’app usa già il callback nativo da Android 13.

## Misure di controllo HTTP

Un’esecuzione di LanLoopbackTest usa il vero CardLanServer in JVM su 127.0.0.1. I valori sono i tempi di andata e ritorno delle richieste di sincronizzazione HTTP sullo stesso computer, esclusi il rendering e il trasporto radio. Il carico del computer incide sui risultati.

| Partecipanti totali | Richieste | Mediana | p95 |
| --- | ---: | ---: | ---: |
| 2 | 40 | 1,32 ms | 1,69 ms |
| 4 | 120 | 1,25 ms | 1,49 ms |
| 8 | 280 | 1,55 ms | 2,10 ms |

Non è possibile estrapolare da questi dati i tempi di Nearby. Per registrare il comportamento sui telefoni la build di prova espone in Logcat il tag LunariaNearby. Il programma tools/nearby-misure.py calcola i percentili a partire dalle misure dei singoli client.

Le istruzioni per la compilazione e i test sono nella [guida al multiplayer](MULTIPLAYER.md).
