# Come sono uscite le carte

**32 milioni di distribuzioni iniziali, più 4 milioni di verifiche indipendenti.** Sul primo campione nessuno dei 66 test sulle mani ha superato la soglia di significatività corretta per i confronti multipli. I quattro scostamenti nominali sono stati ricontrollati su nuovi campioni. In tutti e quattro il secondo valore di p è superiore a 0,31.

Ogni scenario esegue un milione di prove direttamente nel motore di gioco, con il suo mescolamento di produzione e il suo ordine di distribuzione. In ogni scenario vengono contati eventi stabiliti prima dell’analisi. Alcuni test usano le stesse carte, per esempio le due carte private e il flop riappaiono fra le sette disponibili allo showdown. I 66 test non equivalgono a 66 milioni di partite indipendenti.

## Come leggere i risultati

Il confronto usa il χ² di Pearson con probabilità teoriche fissate prima del campionamento. Quando una classe ha meno di 10 osservazioni attese si aggregano classi adiacenti secondo l’ordine degli esiti. Si escludono gli esiti impossibili dopo aver verificato che il loro conteggio sia zero. I gradi di libertà sono il numero di classi così ottenute meno uno. Gli intervalli di raggruppamento e le frequenze prima dei raggruppamenti sono nei JSON.

La correzione di Holm mantiene al 5% il livello complessivo dei 66 confronti, anche quando condividono carte. Con tanti controlli si attendono in media circa 3,3 risultati con p sotto 0,05 anche per un modello corretto. Qui ne sono apparsi quattro. Il più piccolo valore di p corretto è 0,9221. Un valore elevato di p non misura la probabilità che il motore sia equo.

### Quattro scostamenti da ricontrollare

La verifica aggiunge un milione di nuove distribuzioni per ciascun caso e conserva integralmente i dati della prima serie. Il secondo campione è stato analizzato a parte. Nella tabella, ogni valore di p è calcolato sull’intera distribuzione indicata, prima della correzione dei confronti multipli. La singola classe serve a rendere leggibile la dimensione dello scostamento.

| Classe osservata | Attesi | Prima serie | p iniziale | Verifica | p verifica |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hold’em · bottone al primo posto | 500.000,0 | 498.771 | 0,01397 | 499.807 | 0,69950 |
| Poker italiano a tre · mazziere al terzo posto | 333.333,3 | 334.616 | 0,01615 | 332.871 | 0,31283 |
| Canasta a quattro · una matta | 387.940,0 | 389.148 | 0,04711 | 387.450 | 0,37559 |
| Spider a un seme · quattro assi visibili | 2.486,2 | 2.359 | 0,02977 | 2.474 | 0,37862 |

## Poker

Nell’Hold’em a due ogni giocatore parte con 10 gettoni, con bui da 10 e 20. Entrambi sono quindi all-in prima di ogni decisione. Il motore distribuisce le carte private, brucia una carta prima del flop, del turn e del river e scopre il tavolo completo. Le categorie sono quelle del primo posto fisico. Si evita così che abbandoni e rilanci selezionino il campione.

**Esiti su un milione di mani** — 480.131 vittorie del primo posto, 479.184 del secondo e 40.685 divisioni del piatto. Fra le 959.315 mani con un vincitore unico la differenza è di 947 vittorie, con χ² = 0,935 e p = 0,3336.

Le colonne a cinque carte includono la mano privata e il flop. Le colonne a sette considerano la migliore combinazione alla fine della mano. Le scale colore comprendono la scala reale.

| Categoria | 5 carte, attese | 5 carte, uscite | 7 carte, attese | 7 carte, uscite |
| --- | ---: | ---: | ---: | ---: |
| Carta alta | 501.177,4 | 500.939 | 174.119,2 | 173.663 |
| Coppia | 422.569,0 | 422.212 | 438.225,5 | 438.831 |
| Doppia coppia | 47.539,0 | 47.916 | 234.955,4 | 234.839 |
| Tris | 21.128,5 | 21.323 | 48.298,7 | 48.284 |
| Scala | 3.924,6 | 3.937 | 46.193,8 | 45.987 |
| Colore | 1.965,4 | 1.932 | 30.254,9 | 30.051 |
| Full | 1.440,6 | 1.471 | 25.961,0 | 26.378 |
| Poker | 240,1 | 247 | 1.680,7 | 1.682 |
| Scala colore | 15,4 | 23 | 310,8 | 285 |

Le attese a cinque carte provengono dal conteggio combinatorio delle 2.598.960 cinquine. Per le sette carte l’algoritmo di riferimento enumera le molteplicità dei valori, conta le assegnazioni di seme e distingue le scale colore. Due semi diversi non possono avere entrambi cinque carte in una mano di sette. Si può quindi contare un seme e moltiplicare per quattro. I pesi sommano a 133.784.560 combinazioni, indipendentemente dal valutatore dell’app.

Nel poker italiano contano le cinque carte iniziali, prima di ogni cambio. Si parte dal valore 11 meno il numero di giocatori, con l’asso valido anche in fondo alla scala minima. Con r valori distinti esistono r − 3 sequenze consecutive, compresa quella con asso basso. Ogni sequenza ammette 4 assegnazioni di un solo seme e 1.020 a semi misti. Il colore supera il full in questo regolamento. Nella tabella ciascuna categoria riporta il conteggio osservato seguito da quello atteso.

| Mazzo | Cinquine | Coppia, uscite / attese | Full | Colore | Poker | Scala colore |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 24 carte | 42.504 | 542.296 / 542.066,6 | 16.950 / 16.939,6 | 279 / 282,3 | 2.838 / 2.823,3 | 314 / 282,3 |
| 28 carte | 98.280 | 547.128 / 547.008,5 | 10.434 / 10.256,4 | 684 / 691,9 | 1.627 / 1.709,4 | 154 / 162,8 |
| 32 carte | 201.376 | 533.707 / 533.926,6 | 6.642 / 6.674,1 | 1.024 / 1.013,0 | 1.080 / 1.112,3 | 94 / 99,3 |
| 36 carte | 376.992 | 513.140 / 513.369,0 | 4.603 / 4.583,7 | 1.302 / 1.273,2 | 799 / 763,9 | 64 / 63,7 |
| 40 carte | 658.008 | 491.579 / 490.206,8 | 3.276 / 3.282,6 | 1.494 / 1.489,3 | 545 / 547,1 | 45 / 42,6 |

## Blackjack

Ogni prova usa il primo giro di un sabot nuovo da sei mazzi con otto giocatori e il banco. Le attese sono calcolate indipendentemente su tutte le 48.516 coppie fisiche. Il confronto verifica l’intera distribuzione del totale iniziale, da 4 a 21. Le coppie che danno un naturale sono 24 assi per 96 carte da dieci punti, quindi 2.304 su 48.516, pari al 4,74895%. La tabella mostra il conteggio dei naturali e il test su tutti i totali.

| Posizione | Naturali | Frequenza | p su tutti i totali |
| --- | ---: | ---: | ---: |
| posto 1 | 47.485 | 4,7485% | 0,93433 |
| posto 2 | 47.715 | 4,7715% | 0,79572 |
| posto 3 | 47.859 | 4,7859% | 0,27957 |
| posto 4 | 47.675 | 4,7675% | 0,61236 |
| posto 5 | 47.572 | 4,7572% | 0,20298 |
| posto 6 | 47.241 | 4,7241% | 0,25266 |
| posto 7 | 47.552 | 4,7552% | 0,92673 |
| posto 8 | 47.664 | 4,7664% | 0,70355 |
| banco | 47.966 | 4,7966% | 0,17386 |

## Altri giochi e condizioni del regolamento

Per i conteggi in un campione di m carte da un mazzo di T con K carte di interesse si usano i pesi ipergeometrici C(K, k) × C(T − K, m − k). Le carte fisiche con la stessa faccia restano distinte.

- **Briscola**. Dopo aver fissato la carta che indica il seme, rimangono 9 briscole fra 39 carte. Si contano le briscole nelle tre carte iniziali.
- **Scopa**. Il motore rifà la distribuzione se in tavola ci sono almeno tre re. La probabilità teorica di questo caso prima del nuovo mescolamento è 145 / 91.390, circa lo 0,159%. Le attese della tavola sono quindi condizionate a zero, uno o due re. Per ciascuno di questi tre casi si calcola anche il numero di re fra le tre carte del giocatore sulle 36 rimaste. La regola agisce allo stesso modo per tutti i posti.
- **Tressette e Scopone**. Si contano rispettivamente assi e denari nelle dieci carte iniziali. **Sette e mezzo** usa la prima richiesta di carta senza selezionare la mano iniziale. Si controllano anche tutte le 780 coppie possibili, incluse quelle con la matta. In 59 casi il totale è sette e mezzo.
- **Ramino e Scala 40**. Si contano i quattro jolly fra 108 carte con mani da 10 o 13. **Machiavelli** conta gli otto assi fra 104 carte in una mano da 13.
- **Burraco**. Si contano jolly e pinelle, 12 su 108, nelle 11 carte iniziali del primo posto e nel primo pozzetto. La prova copre le varianti classica e internazionale.
- **Canasta**. Si contano le 12 matte nelle 15 o 11 carte dopo le sostituzioni dei tre rossi. La popolazione utile è di 104 carte. L’esposizione iniziale può consumare diverse carte fino alla prima ammessa. La probabilità di una data composizione delle carte successive è conservata in media a ogni estrazione preliminare senza reinserimento, anche quando si decide di fermarsi in base alle carte già viste. Ci sono sempre abbastanza carte residue per completare la mano.
- **Solitario e Spider**. Si conta una carta scoperta per colonna, sette nel primo e dieci nel secondo. Per Spider si verificano anche le picche visualizzate nei livelli a due e quattro semi. Cambiare il numero di carte pescate nel Solitario classico lascia inalterata l’apertura.
- **UNO**. Si contano i +4 fra le sette carte iniziali, escludendo eventuali carte già aggiunte dal +2 di apertura. Si verifica il primo scarto per tipo, tenendo conto che il +4 non è ammesso. Si verificano mazzi da 108 a 112 carte, ciascuno con una configurazione rappresentativa.

Nelle prove dei giochi di carte napoletane il mazziere di partenza è fissato al posto 1. A Sette e mezzo si osserva il primo giocatore che chiede carta. Negli altri giochi, salvo le verifiche di tutti i posti al Blackjack, si osserva il primo posto fisico, con quattro partecipanti nelle varianti di Ramino, Burraco e UNO.

## Tutti i test principali

Le etichette numeriche di Solitario Spider indicano i semi visibili. I valori visualizzati sono arrotondati. I confronti sono calcolati sui dati completi.

| Distribuzione | χ² | Gradi di libertà | p grezzo | p Holm |
| --- | ---: | ---: | ---: | ---: |
| Hold’em · due carte e flop | 10,406 | 8 | 0,23771 | 1,00000 |
| Hold’em · cinque comuni | 7,564 | 8 | 0,47722 | 1,00000 |
| Hold’em · migliore di sette | 13,239 | 8 | 0,10387 | 1,00000 |
| Hold’em · coppia in mano | 0,902 | 1 | 0,34211 | 1,00000 |
| Hold’em · bottone | 6,042 | 1 | 0,01397 | 0,92211 |
| Hold’em · vincitore senza pareggi | 0,935 | 1 | 0,33361 | 1,00000 |
| Poker italiano · 24 carte | 5,091 | 8 | 0,74780 | 1,00000 |
| Poker italiano · mazziere a 2 | 0,100 | 1 | 0,75200 | 1,00000 |
| Poker italiano · 28 carte | 12,102 | 8 | 0,14673 | 1,00000 |
| Poker italiano · mazziere a 3 | 8,252 | 2 | 0,01615 | 1,00000 |
| Poker italiano · 32 carte | 3,291 | 8 | 0,91478 | 1,00000 |
| Poker italiano · mazziere a 4 | 3,609 | 3 | 0,30695 | 1,00000 |
| Poker italiano · 36 carte | 3,659 | 8 | 0,88648 | 1,00000 |
| Poker italiano · mazziere a 5 | 3,134 | 4 | 0,53569 | 1,00000 |
| Poker italiano · 40 carte | 10,710 | 8 | 0,21865 | 1,00000 |
| Poker italiano · mazziere a 6 | 2,496 | 5 | 0,77708 | 1,00000 |
| Blackjack · posto 1 | 9,183 | 17 | 0,93433 | 1,00000 |
| Blackjack · posto 2 | 12,073 | 17 | 0,79572 | 1,00000 |
| Blackjack · posto 3 | 19,896 | 17 | 0,27957 | 1,00000 |
| Blackjack · posto 4 | 14,766 | 17 | 0,61236 | 1,00000 |
| Blackjack · posto 5 | 21,542 | 17 | 0,20298 | 1,00000 |
| Blackjack · posto 6 | 20,433 | 17 | 0,25266 | 1,00000 |
| Blackjack · posto 7 | 9,404 | 17 | 0,92673 | 1,00000 |
| Blackjack · posto 8 | 13,479 | 17 | 0,70355 | 1,00000 |
| Blackjack · banco | 22,289 | 17 | 0,17386 | 1,00000 |
| Briscola · briscole in tre carte · 2 giocatori | 4,786 | 3 | 0,18816 | 1,00000 |
| Scopa · re in tavola · 2 giocatori | 1,588 | 2 | 0,45207 | 1,00000 |
| Scopa · re in mano · 2 giocatori | 0,776 | 3 | 0,85517 | 1,00000 |
| Tressette · assi · 2 giocatori | 0,484 | 4 | 0,97508 | 1,00000 |
| Sette e mezzo · carta chiesta · 2 giocatori | 5,194 | 2 | 0,07449 | 1,00000 |
| Briscola · briscole in tre carte · 4 giocatori | 0,350 | 3 | 0,95037 | 1,00000 |
| Scopa · re in tavola · 4 giocatori | 0,946 | 2 | 0,62318 | 1,00000 |
| Scopa · re in mano · 4 giocatori | 1,528 | 3 | 0,67580 | 1,00000 |
| Tressette · assi · 4 giocatori | 4,311 | 4 | 0,36561 | 1,00000 |
| Sette e mezzo · carta chiesta · 4 giocatori | 2,563 | 2 | 0,27759 | 1,00000 |
| Scopone · denari | 4,074 | 8 | 0,85037 | 1,00000 |
| Ramino · jolly | 2,474 | 4 | 0,64932 | 1,00000 |
| Scala 40 · jolly | 2,450 | 4 | 0,65360 | 1,00000 |
| Machiavelli · assi | 7,949 | 6 | 0,24183 | 1,00000 |
| Burraco classico · matte | 5,701 | 6 | 0,45745 | 1,00000 |
| Burraco classico · matte del pozzetto | 5,019 | 6 | 0,54137 | 1,00000 |
| Burraco internazionale · matte | 7,978 | 6 | 0,23972 | 1,00000 |
| Burraco internazionale · matte del pozzetto | 8,544 | 6 | 0,20088 | 1,00000 |
| Canasta · matte su 15 carte | 6,333 | 7 | 0,50145 | 1,00000 |
| Canasta · matte su 11 carte | 14,238 | 7 | 0,04711 | 1,00000 |
| Solitario classico · assi visibili | 5,171 | 4 | 0,27019 | 1,00000 |
| Spider 1 · assi visibili | 12,394 | 5 | 0,02977 | 1,00000 |
| Spider 2 · assi visibili | 0,542 | 5 | 0,99051 | 1,00000 |
| Spider 2 · picche visibili | 5,324 | 10 | 0,86854 | 1,00000 |
| Spider 4 · assi visibili | 4,415 | 5 | 0,49139 | 1,00000 |
| Spider 4 · picche visibili | 13,000 | 8 | 0,11187 | 1,00000 |
| UNO 108 · +4 in mano | 0,100 | 3 | 0,99182 | 1,00000 |
| UNO 108 · prima carta | 14,283 | 13 | 0,35424 | 1,00000 |
| UNO 108 · mazziere | 1,805 | 3 | 0,61390 | 1,00000 |
| UNO 109 · +4 in mano | 4,401 | 3 | 0,22133 | 1,00000 |
| UNO 109 · prima carta | 14,166 | 14 | 0,43741 | 1,00000 |
| UNO 109 · mazziere | 5,520 | 3 | 0,13746 | 1,00000 |
| UNO 110 · +4 in mano | 0,085 | 3 | 0,99360 | 1,00000 |
| UNO 110 · prima carta | 12,635 | 15 | 0,63044 | 1,00000 |
| UNO 110 · mazziere | 1,530 | 3 | 0,67540 | 1,00000 |
| UNO 111 · +4 in mano | 3,648 | 3 | 0,30206 | 1,00000 |
| UNO 111 · prima carta | 8,032 | 15 | 0,92251 | 1,00000 |
| UNO 111 · mazziere | 4,590 | 3 | 0,20442 | 1,00000 |
| UNO 112 · +4 in mano | 1,297 | 3 | 0,72985 | 1,00000 |
| UNO 112 · prima carta | 15,609 | 15 | 0,40849 | 1,00000 |
| UNO 112 · mazziere | 3,561 | 3 | 0,31291 | 1,00000 |

## Riproduzione e limiti

Dalla radice dei sorgenti, con Node.js 24 e Web Crypto, si possono rieseguire separatamente i quattro gruppi principali e la verifica indipendente. Per preservare i dati archiviati usare una copia dei sorgenti perché i comandi riscrivono i rispettivi JSON. Ogni esecuzione usa nuova casualità nativa e dà conteggi diversi.

```powershell
node tools/audit-hands.mjs --group=poker
node tools/audit-hands.mjs --group=games
node tools/audit-hands.mjs --group=table
node tools/audit-hands.mjs --group=uno
node tools/audit-hands.mjs --group=confirm
```

I file `tools/audit-hands-*.json` contengono le frequenze, le attese, i gruppi usati nel χ², i valori di p grezzi, la versione Node e le impronte dei moduli al momento delle prove. Alcune impronte possono differire dai moduli finali per successive modifiche al rinnovo del sabot, al riciclo degli scarti del poker italiano e alle simulazioni dei bot. Questi percorsi non entrano nelle prove descritte. Per ricavare i valori corretti si ordinano i 66 valori crescenti, si moltiplica quello in posizione i per 67 − i e si prende il massimo progressivo, limitato a 1. Il gruppo di conferma resta separato. Il comando `node tools/audit-hands-check.mjs` verifica i conteggi salvati e ricalcola la correzione senza eseguire nuovi mescolamenti.

Sono stati simulati sei scenari di poker, dieci di Blackjack e giochi napoletani, undici di giochi da tavolo e solitari e cinque di UNO. Una partita simulata può fermarsi dopo la distribuzione. Le prove osservano le mani iniziali e le scelte obbligate descritte. Restano fuori l’intera partita strategica, l’esito di ogni variante, il rinnovo del sabot e i cambi successivi nel poker italiano. Le prove riguardano il motore JavaScript con Web Crypto in Node. La correttezza di queste frequenze non certifica l’imprevedibilità del generatore né la riservatezza della mano in rete. I giochi a carte testuali non hanno categorie di punteggio combinatorie comparabili e non entrano in questa analisi delle mani.
