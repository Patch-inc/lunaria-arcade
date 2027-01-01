# Carte e multiplayer · Lunaria Arcade 1.23.0

**Ho corretto un’asimmetria nei cambi del poker italiano e un criterio di rinnovo del Blackjack che dipendeva dal valore delle carte coperte.** Ho anche uniformato la sorgente casuale nei giochi di gruppo e tolto le correzioni che impedivano alcune ripetizioni. Non ho introdotto compensazioni per vittorie, sconfitte, posto al tavolo o livello dei bot.

Ho svolto la revisione e le simulazioni con l’assistenza di un sistema di intelligenza artificiale. I sorgenti includono gli strumenti, le frequenze osservate e le istruzioni per ripetere i controlli.

## Cosa ho misurato

| Prova | Campione | Risultato |
|---|---:|---|
| Integrità del mazzo | 35 milioni di permutazioni, un milione per ciascuna delle 35 dimensioni | Su 18.864.000.000 posizioni verificate, zero ID mancanti, duplicati o fuori intervallo |
| Dipendenza tra mescolamenti | Tre indicatori a distanza di un mescolamento per dimensione | Massimo valore assoluto della correlazione pari a 0,003816. Nessuna coppia consecutiva di mazzi identici |
| Posizioni, posti, dipendenze e cambi | 38.079 confronti | 1.896 valori di p sotto 0,05 prima della correzione di Holm. Minimo corretto 0,425052 |
| Mani e combinazioni | 32 scenari da un milione di distribuzioni ciascuno, 66 confronti | Quattro valori di p sotto 0,05 prima della correzione. Minimo corretto 0,9221 |
| Verifica dei quattro scostamenti sulle mani | Quattro nuovi campioni da un milione ciascuno | Valori di p fra 0,31283 e 0,69950. Ho conservato anche il primo risultato di ciascun test |
| Hold’em a due, entrambi all-in | Un milione di mani incluse nei 32 scenari | 480.131 vittorie del primo posto, 479.184 del secondo, 40.685 piatti divisi. Fra gli esiti con vincitore unico, χ² = 0,935 e p = 0,3336 |

In entrambe le famiglie di confronti la soglia complessiva era del 5%. Dopo la correzione nessun valore di p scende sotto questa soglia. Questi risultati sono compatibili con le probabilità attese per le grandezze misurate. Distorsioni piccole o dipendenze diverse da quelle cercate potrebbero sfuggire ai test.

[Distribuzioni per mazzo](DISTRIBUZIONI.md) spiega il calcolo del χ² con i margini fissi delle permutazioni, i test di autocorrelazione e la distribuzione a giro su 2, 4 e 8 posti. La prova a giro segue la carta fisica 0 nei giri completi ed è indipendente dai limiti di partecipanti dei singoli giochi. [Mani e combinazioni](MANI.md) riporta i conteggi, i gradi di libertà e i risultati per variante.

## Come viene mescolato il mazzo

La maggior parte dei motori usava già una sorgente sicura. Ho centralizzato le estrazioni in [deck.mjs](app/src/main/assets/www/deck.mjs). Ogni carta fisica ha un indice distinto, anche se due copie mostrano la stessa faccia. Il mescolamento [Fisher–Yates descritto dal NIST](https://xlinux.nist.gov/dads/HTML/fisherYatesShuffle.html) percorre gli indici a ritroso e, per ogni posizione i, sceglie un indice fra 0 e i inclusi. Anche lasciare una carta al proprio posto è un esito valido.

La sorgente di produzione è [Web Crypto, crypto.getRandomValues](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues). Il motore preleva 1.024 interi a 32 bit per chiamata. Per scegliere fra n alternative, accetta solo valori inferiori a `2³² − (2³² mod n)` e poi applica il resto della divisione per n. Così ogni indice ha lo stesso numero di valori di partenza. Se la sorgente è indisponibile, l’estrazione si interrompe. I test possono fornire una sorgente deterministica esplicita. In produzione il mescolamento non ripiega sull’orologio o su [Math.random](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random).

In [secure-dealing.test.mjs](tests/secure-dealing.test.mjs) ho verificato le 720 sequenze di scelte su sei carte, ottenendo 720 permutazioni distinte. Altri casi forzano il rifiuto dei valori fuori soglia, l’indisponibilità della sorgente e l’avvio dei giochi con Math.random disabilitato. Un salvataggio mantiene l’ordine del mazzo già distribuito. Le modifiche si applicano ai nuovi sorteggi, compresi quelli successivi al ripristino.

## Correzioni che incidono sulle carte ricevute

### Poker italiano

A sei giocatori, dopo la distribuzione iniziale, restano dieci carte fresche. Con cambi di 3, 3, 3, 1, 1 e 1 carta ne occorrono altre due. Prima, il quinto posto non poteva ricevere lo scarto del sesto perché la raccolta degli scarti era incompleta.

Ora il motore raccoglie tutte le dichiarazioni, usa prima il mazzo coperto e serve le eventuali quarte carte dopo gli altri cambi. Se uno scarto torna al suo proprietario, ripete il sorteggio dell’intera parte riciclata. Così ogni assegnazione consentita conserva la stessa probabilità, anche per gli ultimi posti.

Nel caso descritto, il quinto posto ha ricevuto lo scarto del sesto **99.291 volte su un milione**, contro 99.099,1 attese. Sulle 111 coppie ordinate ammissibili il χ² è 106,026 con 110 gradi di libertà e p = 0,589453. Zero restituzioni al proprietario, duplicazioni o perdite. Questo campione aggiuntivo isola la fase di cambio.

### Blackjack

Prima, il motore considerava il totale dei valori delle carte rimaste per decidere se cambiare sabot. Due sabot di pari lunghezza potevano quindi essere trattati diversamente a seconda delle carte nascoste. Ora il controllo avviene solo prima della mano e dipende dal numero di carte e dai posti al tavolo.

Il sabot contiene sei mazzi, per un totale di 312 carte. Si rinnova a 78 carte o meno, oppure se ne rimangono meno della riserva prudenziale per i posti presenti. Per otto posti la riserva è di 198 carte. Il calcolo ammette fino a quattro mani per posto, considera il massimo numero di carte di basso valore disponibili e conserva spazio per l’ultima carta di ogni mano e del banco. Su un tavolo affollato può quindi capitare di cambiare sabot prima. Ho verificato la decisione a parità di lunghezza con valori residui opposti, da uno a otto posti.

## Verifiche per gioco

| Gioco | Regole e controlli |
|---|---|
| Texas Hold’em e poker italiano | Hold’em usa 52 carte e brucia una carta prima di flop, turn e river. Il poker italiano costruisce direttamente il mazzo da 24, 28, 32, 36 o 40 carte. Anche filtrare un mazzo uniforme era valido. I bot simulano le carte ignote con la sorgente nativa, senza cambiare il mazzo reale. |
| Blackjack | Il mescolamento distingue ogni copia prima di ricondurla a una delle 52 facce. Ho controllato le distribuzioni iniziali per posto e la carta coperta del banco. |
| Briscola, Scopa, Scopone, Tressette e Sette e mezzo | Un mazzo da 40 carte. In Scopa l’apertura con almeno tre re in tavola si ridistribuisce. Ho condizionato le attese alla regola. Scopone distribuisce dieci carte a ciascuno dei quattro posti. In Briscola la carta di briscola rimane visibile come previsto. |
| Burraco e Canasta | Due mazzi da 54 carte. I pozzetti del Burraco restano coperti. Le attese di Canasta tengono conto della sostituzione dei tre rossi. |
| Ramino, Scala 40 e Machiavelli | 108 carte per Ramino e Scala 40, 104 per Machiavelli. Il riciclo degli scarti conserva la carta scoperta in cima. |
| Solitario e Spider | 52 e 104 carte. Nel Solitario il giro successivo del tallone conserva l’ordine previsto. In Spider una stessa faccia può comparire più volte, soprattutto a un seme. Si verificano gli indici fisici prima di visualizzare i semi. |
| UNO | Ho sostituito la dipendenza da Math.random anche al ripristino. Il riciclo lascia in cima l’ultimo scarto. Dopo la distribuzione iniziale la prima carta viene scelta uniformemente fra quelle ammesse, escludendo il +4. Le prove coprono le cinque dimensioni da 108 a 112. |
| Cards Against Humanity | La fonte nativa governa i mazzi, i ricicli e il mescolamento delle risposte. A parità di pacchetti una rivincita usa prima le carte ancora disponibili. Ho tolto la correzione che spostava una carta per evitare una ripetizione. |
| Taboo | Ogni ciclo usa tutte le carte disponibili. Ho eliminato lo scambio che impediva alla carta appena uscita di tornare come prima del ciclo seguente. Con n carte la probabilità di questa coincidenza torna a 1/n. |

La distribuzione indipendente riguarda i nuovi mescolamenti. Mentre si pesca dallo stesso mazzo le carte già uscite modificano naturalmente le probabilità di quelle rimaste. I vincoli del regolamento e le azioni dei giocatori incidono sugli esiti. Non ho trovato un sistema che migliori le mani in funzione dei risultati precedenti.

## Che cosa vede un ospite

Il dispositivo che ospita la partita conserva lo stato completo e pubblica una vista per posto. Ho controllato le viste iniziali dei diversi posti, compresi i casi in cui il regolamento mostra alcune carte. Nel Blackjack, per esempio, le carte pubbliche degli altri giocatori sono visibili e la seconda carta del banco rimane coperta. I controlli verificano che mazzi coperti, riserve, mani private e stato del generatore restino fuori dai dati destinati agli ospiti.

Ho corretto [card-session.mjs](app/src/main/assets/www/card-session.mjs) per indicare il ruolo di ospite nella vista remota e riservare l’invito all’host. Il destinatario scarta le viste con identificativo del giocatore o gioco diversi da quelli attesi. Questa verifica riduce gli errori di instradamento. Non dimostra che l’host sia onesto.

**Giocare con un host e su una rete fidati.** Chi controlla il dispositivo ospitante può accedere allo stato completo e ai salvataggi disponibili. Gli ospiti non dispongono di una prova indipendente del mescolamento. Il trasporto HTTP locale può esporre i dati trasmessi a chi ha accesso al traffico. I test non certificano la riservatezza del canale, la resistenza a un’app modificata o l’idoneità a partite con denaro reale.

## Limiti e riproducibilità

Le simulazioni usano il motore JavaScript con Web Crypto in Node.js. Ogni dimensione di mazzo ha il proprio campione. Due giochi che differiscono solo per le etichette delle carte possono condividere la prova di permutazione. Ho analizzato separatamente le loro distribuzioni iniziali, dove applicabile. Per i mazzi testuali ho misurato le permutazioni, senza attribuire loro categorie combinatorie da poker.

I test coprono le dimensioni elencate, alcune configurazioni personalizzate e specifiche fasi di gioco. Non ho esaminato ogni possibile combinazione di mazzi importati, ricicli e decisioni strategiche. Le prove statistiche non possono certificare l’imprevedibilità della sorgente di ogni telefono. Gli strumenti nei due rapporti di dettaglio permettono di ricalcolare i risultati archiviati o generare nuovi campioni. Per conservare gli originali, eseguire le nuove simulazioni su una copia dei sorgenti.
