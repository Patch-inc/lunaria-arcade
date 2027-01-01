# Prisma · Generazione e difficoltà della 1.23.0

## Cosa cambia per chi gioca

Le nuove forme dipendono solo dal livello e dal numero di pezzi già posizionati. Il gioco può riproporre due pezzi identici e può offrire una terna senza mosse legali se la griglia è piena di ostacoli. Rimangono invariati il tabellone 8 × 8, i tre spazi del vassoio, la cancellazione delle linee, le combo e il calcolo dei punti. [I comandi sono descritti a parte](PRISMA-TOCCO.md).

**Facile** conserva più spazio per chi inizia. La durata media scende del 10% per l’agente casuale e di circa il 4% per quello tattico. Per chi pianifica il cambiamento è molto più marcato, circa il 47% in meno. Prima l’agente avanzato poteva sfruttare il fatto che il vassoio avesse sempre una soluzione.

**Normale** si avvicina al vecchio Difficile, con differenze che dipendono dalla strategia. **Difficile** riduce ulteriormente lo spazio di manovra. Il giocatore avanzato riesce comunque a collocare in media quasi cinque volte i pezzi del casuale. Il distacco relativo fra questi due agenti si riduce rispetto alla 1.22. Non c’è una misura diretta dell’abilità umana.

## Durata e confronto fra i livelli

La misura principale è il numero di pezzi effettivamente posati. Gli intervalli fra parentesi sono i percentili 10 e 90 della nuova versione. Le durate in minuti illustrano un ritmo ipotetico di tre secondi a mossa, senza pause. Non sono tempi misurati su giocatori.

| Livello e agente | Mosse prima | Mosse ora (P10–P90) | Δ media | Mediana prima → ora | Minuti prima → ora | Errore standard ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Facile · Casuale | 26,6 | 23,9 (14–35) | -10,1% | 23 → 22 | 1,3 → 1,2 | 0,17 |
| Facile · Tattico | 151,4 | 145,1 (41–293) | -4,1% | 116 → 113 | 7,6 → 7,3 | 2,04 |
| Facile · Avanzato | 524,6 | 278,3 (65–575) | -47,0% | 383 → 218 | 26,2 → 13,9 | 4,06 |
| Normale · Casuale | 21,5 | 19,4 (13–29) | -10,0% | 19 → 17 | 1,1 → 1,0 | 0,13 |
| Normale · Tattico | 101,0 | 86,2 (29–166) | -14,6% | 80 → 71 | 5,0 → 4,3 | 1,09 |
| Normale · Avanzato | 327,0 | 154,4 (41–302) | -52,8% | 248 → 124 | 16,3 → 7,7 | 2,10 |
| Difficile · Casuale | 18,3 | 16,2 (11–23) | -11,2% | 17 → 14 | 0,9 → 0,8 | 0,10 |
| Difficile · Tattico | 72,5 | 52,2 (20–95) | -27,9% | 56 → 44 | 3,6 → 2,6 | 0,59 |
| Difficile · Avanzato | 203,0 | 79,5 (28–155) | -60,8% | 155 → 65 | 10,1 → 4,0 | 0,99 |

| Agente | 1.22 Difficile | 1.23 Normale | Δ rispetto a 1.22 Difficile | 1.23 Difficile | Δ rispetto a 1.22 Difficile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Casuale | 18,3 | 19,4 | +6,2% | 16,2 | -11,2% |
| Tattico | 72,5 | 86,2 | +18,9% | 52,2 | -27,9% |
| Avanzato | 203,0 | 154,4 | -23,9% | 79,5 | -60,8% |

| Livello | Mosse avanzato / casuale prima | Ora | Punti avanzato / casuale prima | Ora |
| --- | ---: | ---: | ---: | ---: |
| Facile | 19,75× | 11,66× | 63,58× | 30,28× |
| Normale | 15,17× | 7,96× | 54,95× | 23,99× |
| Difficile | 11,11× | 4,90× | 43,63× | 16,30× |

## Punteggi e linee

Le partite più brevi lasciano meno occasioni di concatenare linee. Un record della versione precedente resta memorizzato, ma la distribuzione dei punteggi è cambiata. Qui ogni riga riassume 3.000 partite. I percentili usano l’osservazione ordinata di indice intero inferiore a (n−1) × p, arrotondato per difetto a partire da zero.

| Livello · agente · versione | Media | P10 | P25 | Mediana | P75 | P90 | P95 | ES media | Linee medie |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Facile · Casuale · 1.22 | 168,1 | 40 | 60 | 111 | 221 | 363 | 477 | 2,87 | 4,64 |
| Facile · Casuale · 1.23 | 112,6 | 40 | 55 | 83 | 140 | 225 | 285 | 1,62 | 2,81 |
| Facile · Tattico · 1.22 | 2711,1 | 309 | 796 | 1925 | 3660 | 6111 | 7983 | 49,09 | 57,49 |
| Facile · Tattico · 1.23 | 1717,3 | 289 | 587 | 1264 | 2367 | 3750 | 4890 | 28,25 | 46,23 |
| Facile · Avanzato · 1.22 | 10.687,0 | 1261 | 3292 | 7382 | 14.634 | 24.418 | 32.063 | 191,66 | 216,50 |
| Facile · Avanzato · 1.23 | 3408,9 | 605 | 1253 | 2581 | 4667 | 7378 | 9188 | 54,79 | 93,64 |
| Normale · Casuale · 1.22 | 143,5 | 38 | 53 | 94 | 182 | 309 | 414 | 2,50 | 3,66 |
| Normale · Casuale · 1.23 | 97,5 | 39 | 45 | 66 | 120 | 194 | 261 | 1,46 | 2,21 |
| Normale · Tattico · 1.22 | 2079,6 | 206 | 540 | 1440 | 2876 | 4934 | 6301 | 39,01 | 39,86 |
| Normale · Tattico · 1.23 | 1197,2 | 206 | 412 | 891 | 1647 | 2620 | 3334 | 19,63 | 28,95 |
| Normale · Avanzato · 1.22 | 7884,9 | 893 | 2412 | 5589 | 10.870 | 17.916 | 22.844 | 138,72 | 142,41 |
| Normale · Avanzato · 1.23 | 2339,1 | 365 | 843 | 1766 | 3285 | 4990 | 6435 | 37,35 | 55,96 |
| Difficile · Casuale · 1.22 | 131,5 | 37 | 49 | 85 | 169 | 293 | 384 | 2,32 | 3,14 |
| Difficile · Casuale · 1.23 | 83,3 | 36 | 42 | 59 | 99 | 162 | 213 | 1,21 | 1,72 |
| Difficile · Tattico · 1.22 | 1686,8 | 178 | 429 | 1065 | 2254 | 4057 | 5516 | 33,42 | 29,70 |
| Difficile · Tattico · 1.23 | 774,0 | 143 | 269 | 535 | 1047 | 1709 | 2225 | 13,51 | 17,68 |
| Difficile · Avanzato · 1.22 | 5738,5 | 598 | 1720 | 4030 | 8271 | 12.910 | 16.681 | 101,26 | 92,90 |
| Difficile · Avanzato · 1.23 | 1358,2 | 233 | 451 | 953 | 1846 | 3011 | 3902 | 23,13 | 29,51 |

## Quando non resta una mossa

La colonna «Almeno uno» conta le terne che al momento della consegna hanno almeno un pezzo bloccato. «Tutti» misura la fine immediata per terna. L’ultima percentuale usa come denominatore le partite concluse, quindi può essere molto più alta. Una terna ancora giocabile può non avere una soluzione completa. I conteggi per uno, due e tre pezzi indicano quanti pezzi rimanevano nel vassoio al termine.

| Livello · agente · versione | Terne | Grandi ≥ 5 celle | Almeno uno | Tutti | Finali con 1 / 2 / 3 | Partite finite a terna piena |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Facile · Casuale · 1.22 | 27.621 | 5,08% | 4,56% | 0,000% | 2824 / 176 / 0 | 0,00% |
| Facile · Casuale · 1.23 | 25.136 | 1,26% | 10,09% | 0,418% | 2304 / 591 / 105 | 3,50% |
| Facile · Tattico · 1.22 | 152.381 | 8,97% | 0,65% | 0,000% | 2953 / 47 / 0 | 0,00% |
| Facile · Tattico · 1.23 | 146.285 | 1,79% | 2,49% | 0,026% | 2614 / 348 / 38 | 1,27% |
| Facile · Avanzato · 1.22 | 525.602 | 11,61% | 0,50% | 0,000% | 2998 / 0 / 0 | 0,00% |
| Facile · Avanzato · 1.23 | 279.401 | 2,05% | 1,99% | 0,019% | 2663 / 285 / 52 | 1,73% |
| Normale · Casuale · 1.22 | 22.628 | 11,79% | 6,46% | 0,000% | 2756 / 244 / 0 | 0,00% |
| Normale · Casuale · 1.23 | 20.667 | 2,13% | 11,34% | 0,416% | 2275 / 639 / 86 | 2,87% |
| Normale · Tattico · 1.22 | 101.999 | 15,62% | 1,59% | 0,000% | 2928 / 72 / 0 | 0,00% |
| Normale · Tattico · 1.23 | 87.388 | 2,48% | 4,02% | 0,070% | 2490 / 449 / 61 | 2,03% |
| Normale · Avanzato · 1.22 | 327.950 | 17,83% | 1,39% | 0,000% | 3000 / 0 / 0 | 0,00% |
| Normale · Avanzato · 1.23 | 155.611 | 2,70% | 3,25% | 0,060% | 2420 / 486 / 94 | 3,13% |
| Difficile · Casuale · 1.22 | 19.371 | 19,56% | 8,17% | 0,000% | 2687 / 313 / 0 | 0,00% |
| Difficile · Casuale · 1.23 | 17.524 | 8,12% | 12,61% | 0,725% | 2198 / 675 / 127 | 4,23% |
| Difficile · Tattico · 1.22 | 73.521 | 22,57% | 3,43% | 0,000% | 2881 / 119 / 0 | 0,00% |
| Difficile · Tattico · 1.23 | 53.455 | 8,85% | 6,12% | 0,150% | 2442 / 478 / 80 | 2,67% |
| Difficile · Avanzato · 1.22 | 203.980 | 24,29% | 3,17% | 0,000% | 2998 / 2 / 0 | 0,00% |
| Difficile · Avanzato · 1.23 | 80.746 | 9,35% | 5,48% | 0,135% | 2457 / 434 / 109 | 3,63% |

## Dal generatore precedente a quello attuale

La 1.22.0 inizializzava Mulberry32 da un seme e conservava lo stato. La pressione di base partiva da 0,05, 0,34 o 0,63, con un incremento progressivo fino a 0,30. Le frazioni iniziali delle categorie seguivano le formule 0,56 − 0,43 × pressione per i piccoli e 0,065 + 0,33 × pressione per i grandi.

Poi il motore simulava mosse sulla griglia, privilegiava famiglie diverse e limitava l’area totale a 15 celle. Al massimo un pezzo poteva richiedere prima una cancellazione. Una forma presente nella terna precedente aveva peso moltiplicato per 0,28. Gli incastri obbligati o sbloccati avevano fattori 0,25, 0,45 o 0,70. Era un aiuto strutturale. Nell’implementazione esaminata non emerge un meccanismo per forzare la sconfitta.

Nella 1.23.0 ogni nuova partita usa interi Web Crypto con scarto dei valori eccedenti il multiplo utile. Le estrazioni delle forme avvengono con reinserimento. Solo i colori sono distinti nel vassoio. Gli stati salvati con seme numerico mantengono il generatore deterministico Mulberry32 con scarto, utile anche per le prove ripetibili. La terna in corso viene recuperata com’è, mentre dal ricambio successivo valgono i nuovi pesi. Tre orientamenti storici restano leggibili solo nei salvataggi.

### Come cambiare la curva

Il file [prisma-balance.mjs](app/src/main/assets/www/prisma-balance.mjs) contiene le percentuali iniziali e limite e i pesi relativi delle 17 famiglie. Per m mosse la frazione di progressione è 1 − exp(−m / 220). Il 50% della transizione si raggiunge attorno alla mossa 153. La terna si rinnova ogni tre mosse. Le probabilità delle classi piccola e grande sono interpolate e arrotondate al milionesimo. La classe media prende il resto.

| Livello | Piccoli 1–3, inizio → limite | Medi 4, inizio → limite | Grandi 5–9, inizio → limite |
| --- | ---: | ---: | ---: |
| Facile | 78,0% → 72,0% | 20,8% → 25,1% | 1,2% → 2,9% |
| Normale | 64,0% → 58,0% | 34,0% → 38,0% | 2,0% → 4,0% |
| Difficile | 49,0% → 39,0% | 43,0% → 46,0% | 8,0% → 15,0% |

Per la singola forma orientata si moltiplica la probabilità della classe per il peso della famiglia diviso per la somma dei pesi di quella classe e si divide per le rotazioni distinte. Così una forma con quattro orientamenti non riceve automaticamente quattro volte il peso di un quadrato. Gli ID rappresentano le righe della figura separate da una barra, con 1 per ciascuna cella piena.

| Famiglia | Celle | Rotazioni | Peso F | Peso N | Peso D |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | 1 | 15 | 8 | 7 |
| 11 | 2 | 2 | 23 | 17 | 18 |
| 111 | 3 | 2 | 36 | 30 | 20 |
| 1111 | 4 | 2 | 28 | 20 | 18 |
| 11111 | 5 | 2 | 36 | 36 | 22 |
| 10/11 | 3 | 4 | 12 | 16 | 15 |
| 11/11 | 4 | 1 | 13 | 12 | 14 |
| 010/111 | 4 | 4 | 7 | 7 | 10 |
| 011/110 | 4 | 2 | 3 | 4 | 6 |
| 110/011 | 4 | 2 | 3 | 4 | 6 |
| 100/111 | 4 | 4 | 7 | 12 | 10 |
| 001/111 | 4 | 4 | 7 | 12 | 10 |
| 111/111 | 6 | 2 | 19 | 19 | 20 |
| 111/111/111 | 9 | 1 | 5 | 5 | 6 |
| 100/100/111 | 5 | 4 | 12 | 12 | 14 |
| 11/11/10 | 5 | 4 | 8 | 8 | 10 |
| 11/11/01 | 5 | 4 | 8 | 8 | 10 |

## Campionamento delle forme

Per ogni versione, livello e fase ho estratto 1.000.002 pezzi, pari a 333.334 terne. Sono 9.000.018 estrazioni sulla 1.22, altrettante con il nuovo generatore nativo e altrettante per la compatibilità con i salvataggi. Per isolare la fase la vecchia versione riparte a ogni terna da una griglia vuota mantenendo memoria della terna precedente. In una partita l’occupazione influenzava ulteriormente i risultati. La tabella sulle partite sopra indica la quota di pezzi grandi incontrata durante il gioco.

Il parametro r₁ confronta l’area di pezzi consecutivi, anche fra due terne. Nella 1.22 varia da −0,1551 a −0,0866, coerente con i vincoli. Con il nuovo generatore nativo il massimo assoluto è 0,00226 arrotondato per eccesso. «Ripete» conta la stessa figura orientata del pezzo immediatamente precedente. «Doppia» conta le terne con almeno due figure orientate identiche.

| Livello · mossa · versione | 1–3 | 4 | ≥ 5 | Area media | Ripete | Doppia | r₁ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Facile · 0 · 1.22 | 48,95% | 41,52% | 9,53% | 3,339 | 0,48% | 0,00% | -0,08663 |
| Facile · 0 · 1.23 | 77,97% | 20,81% | 1,22% | 2,757 | 10,26% | 27,98% | -0,00127 |
| Facile · 153 · 1.22 | 43,71% | 41,73% | 14,56% | 3,499 | 0,41% | 0,00% | -0,09407 |
| Facile · 153 · 1.23 | 75,01% | 22,93% | 2,06% | 2,819 | 9,61% | 26,40% | -0,00225 |
| Facile · 600 · 1.22 | 39,42% | 42,07% | 18,51% | 3,627 | 0,37% | 0,00% | -0,10175 |
| Facile · 600 · 1.23 | 72,43% | 24,77% | 2,81% | 2,870 | 9,11% | 25,11% | 0,00047 |
| Normale · 0 · 1.22 | 39,12% | 42,11% | 18,76% | 3,636 | 0,36% | 0,00% | -0,10243 |
| Normale · 0 · 1.23 | 63,99% | 33,99% | 2,02% | 3,092 | 6,88% | 19,28% | 0,00119 |
| Normale · 153 · 1.22 | 34,12% | 42,78% | 23,10% | 3,780 | 0,32% | 0,00% | -0,11225 |
| Normale · 153 · 1.23 | 60,87% | 36,13% | 3,00% | 3,152 | 6,48% | 18,16% | 0,00126 |
| Normale · 600 · 1.22 | 29,74% | 43,66% | 26,60% | 3,900 | 0,31% | 0,00% | -0,12372 |
| Normale · 600 · 1.23 | 58,43% | 37,71% | 3,86% | 3,200 | 6,15% | 17,40% | 0,00007 |
| Difficile · 0 · 1.22 | 29,32% | 43,69% | 27,00% | 3,912 | 0,30% | 0,00% | -0,12519 |
| Difficile · 0 · 1.23 | 49,09% | 42,99% | 7,93% | 3,369 | 4,74% | 13,64% | 0,00012 |
| Difficile · 153 · 1.22 | 24,27% | 44,80% | 30,94% | 4,051 | 0,29% | 0,00% | -0,14008 |
| Difficile · 153 · 1.23 | 44,05% | 44,46% | 11,49% | 3,500 | 4,32% | 12,44% | 0,00164 |
| Difficile · 600 · 1.22 | 19,54% | 45,97% | 34,49% | 4,176 | 0,28% | 0,00% | -0,15511 |
| Difficile · 600 · 1.23 | 39,65% | 45,83% | 14,53% | 3,615 | 4,01% | 11,65% | -0,00005 |

### Verifica delle probabilità dichiarate

Confronto χ² di Pearson tra osservati e attesi per i 45 orientamenti (44 gradi di libertà) e per le 9 coppie ordinate di classi di area (8 gradi di libertà, coppie consecutive non sovrapposte). Per le partite nuove il minimo p sui 18 controlli è circa 0,0723. La frequenza teorica delle ripetizioni esatte è la somma dei quadrati delle probabilità per orientamento. Il controllo sulle coppie non copre tutte le dipendenze possibili.

| Livello · mossa | χ² forme | p forme | χ² coppie | p coppie | Ripete atteso | p forme con seme | p coppie con seme |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Facile · 0 | 48,06 | 0,31181 | 14,32 | 0,07384 | 10,22% | 0,82249 | 0,47926 |
| Facile · 153 | 58,35 | 0,07231 | 3,31 | 0,91323 | 9,62% | 0,52670 | 0,65926 |
| Facile · 600 | 39,65 | 0,65845 | 4,58 | 0,80098 | 9,13% | 0,28211 | 0,14668 |
| Normale · 0 | 25,39 | 0,98897 | 9,40 | 0,30945 | 6,89% | 0,15424 | 0,12813 |
| Normale · 153 | 42,99 | 0,51501 | 12,95 | 0,11343 | 6,49% | 0,65397 | 0,00466 |
| Normale · 600 | 29,36 | 0,95579 | 4,44 | 0,81520 | 6,16% | 0,43535 | 0,39663 |
| Difficile · 0 | 56,63 | 0,09588 | 13,12 | 0,10781 | 4,75% | 0,18816 | 0,94701 |
| Difficile · 153 | 46,75 | 0,36022 | 9,68 | 0,28790 | 4,32% | 0,35135 | 0,26538 |
| Difficile · 600 | 49,27 | 0,27049 | 2,50 | 0,96181 | 4,02% | 0,24402 | 0,17891 |

Sulla sola serie con seme, a Normale alla mossa 153, le coppie hanno dato p = 0,004658. È inferiore a 0,05, ma supera la soglia 0,05 / 18 nella famiglia di controlli con seme. Ho ripetuto le tre fasi di Normale su altri 3.000.006 pezzi con semi diversi. Per le stesse coppie a 153 mosse il nuovo p è 0,60780. Il segnale non si è ripetuto. Una replica da sola non esclude un problema più piccolo.

### Percentuali per famiglia

Ogni cella indica in percentuale la frequenza osservata nella 1.22, quella osservata nella 1.23 nativa e il valore teorico nella 1.23, in quest’ordine. Le tre colonne sono tre fasi distinte. I JSON di ciascuna serie includono anche i singoli orientamenti (hist ed expected) e le singole dimensioni (sizes).

#### Facile

| Famiglia | 0 mosse | 153 mosse | 600 mosse |
| --- | ---: | ---: | ---: |
| 1 | 8,328 / 13,626 / 13,605 | 7,485 / 13,036 / 13,080 | 6,849 / 12,622 / 12,627 |
| 11 | 15,193 / 20,796 / 20,860 | 13,746 / 20,021 / 20,056 | 12,509 / 19,353 / 19,361 |
| 111 | 11,689 / 32,709 / 32,651 | 10,334 / 31,407 / 31,392 | 9,243 / 30,314 / 30,304 |
| 1111 | 5,893 / 8,604 / 8,565 | 5,950 / 9,428 / 9,452 | 5,998 / 10,255 / 10,220 |
| 11111 | 2,241 / 0,503 / 0,491 | 3,408 / 0,836 / 0,839 | 4,333 / 1,154 / 1,141 |
| 10/11 | 13,739 / 10,841 / 10,884 | 12,147 / 10,544 / 10,464 | 10,818 / 10,136 / 10,101 |
| 11/11 | 5,541 / 3,994 / 3,976 | 5,592 / 4,414 / 4,388 | 5,605 / 4,716 / 4,745 |
| 010/111 | 6,112 / 2,128 / 2,141 | 6,118 / 2,368 / 2,363 | 6,175 / 2,537 / 2,555 |
| 011/110 | 5,867 / 0,914 / 0,918 | 5,914 / 0,997 / 1,013 | 5,980 / 1,081 / 1,095 |
| 110/011 | 5,927 / 0,912 / 0,918 | 5,927 / 1,010 / 1,013 | 5,961 / 1,085 / 1,095 |
| 100/111 | 6,087 / 2,135 / 2,141 | 6,093 / 2,369 / 2,363 | 6,166 / 2,539 / 2,555 |
| 001/111 | 6,096 / 2,124 / 2,141 | 6,134 / 2,348 / 2,363 | 6,186 / 2,553 / 2,555 |
| 111/111 | 1,769 / 0,270 / 0,259 | 2,707 / 0,452 / 0,443 | 3,418 / 0,598 / 0,602 |
| 111/111/111 | 0,857 / 0,069 / 0,068 | 1,277 / 0,116 / 0,117 | 1,607 / 0,156 / 0,158 |
| 100/100/111 | 2,044 / 0,161 / 0,164 | 3,128 / 0,278 / 0,280 | 3,973 / 0,387 / 0,380 |
| 11/11/10 | 1,308 / 0,105 / 0,109 | 2,032 / 0,188 / 0,187 | 2,596 / 0,258 / 0,254 |
| 11/11/01 | 1,309 / 0,111 / 0,109 | 2,008 / 0,185 / 0,187 | 2,581 / 0,257 / 0,254 |

#### Normale

| Famiglia | 0 mosse | 153 mosse | 600 mosse |
| --- | ---: | ---: | ---: |
| 1 | 6,779 / 7,209 / 7,211 | 6,058 / 6,862 / 6,872 | 5,428 / 6,573 / 6,579 |
| 11 | 12,439 / 15,285 / 15,324 | 10,957 / 14,514 / 14,604 | 9,701 / 14,006 / 13,981 |
| 111 | 9,212 / 27,071 / 27,042 | 7,908 / 25,731 / 25,772 | 6,749 / 24,627 / 24,673 |
| 1111 | 5,996 / 9,559 / 9,577 | 6,074 / 10,164 / 10,142 | 6,197 / 10,611 / 10,631 |
| 11111 | 4,395 / 0,824 / 0,818 | 5,351 / 1,228 / 1,228 | 6,162 / 1,563 / 1,583 |
| 10/11 | 10,690 / 14,428 / 14,423 | 9,197 / 13,762 / 13,745 | 7,865 / 13,222 / 13,159 |
| 11/11 | 5,599 / 5,773 / 5,746 | 5,679 / 6,126 / 6,085 | 5,787 / 6,401 / 6,378 |
| 010/111 | 6,198 / 3,360 / 3,352 | 6,285 / 3,554 / 3,550 | 6,413 / 3,712 / 3,721 |
| 011/110 | 5,957 / 1,911 / 1,915 | 6,092 / 2,037 / 2,028 | 6,220 / 2,126 / 2,126 |
| 110/011 | 6,020 / 1,915 / 1,915 | 6,096 / 2,029 / 2,028 | 6,185 / 2,127 / 2,126 |
| 100/111 | 6,179 / 5,706 / 5,746 | 6,253 / 6,122 / 6,085 | 6,440 / 6,358 / 6,378 |
| 001/111 | 6,165 / 5,763 / 5,746 | 6,300 / 6,103 / 6,085 | 6,415 / 6,375 / 6,378 |
| 111/111 | 3,481 / 0,438 / 0,432 | 4,260 / 0,646 / 0,648 | 4,872 / 0,835 / 0,835 |
| 111/111/111 | 1,615 / 0,112 / 0,114 | 1,960 / 0,166 / 0,171 | 2,205 / 0,221 / 0,220 |
| 100/100/111 | 3,999 / 0,278 / 0,273 | 4,975 / 0,414 / 0,409 | 5,782 / 0,534 / 0,528 |
| 11/11/10 | 2,651 / 0,181 / 0,182 | 3,279 / 0,274 / 0,273 | 3,803 / 0,353 / 0,352 |
| 11/11/01 | 2,623 / 0,186 / 0,182 | 3,275 / 0,268 / 0,273 | 3,774 / 0,357 / 0,352 |

#### Difficile

| Famiglia | 0 mosse | 153 mosse | 600 mosse |
| --- | ---: | ---: | ---: |
| 1 | 5,372 / 5,757 / 5,717 | 4,691 / 5,200 / 5,132 | 4,077 / 4,629 / 4,626 |
| 11 | 9,532 / 14,705 / 14,700 | 8,047 / 13,227 / 13,197 | 6,573 / 11,871 / 11,896 |
| 111 | 6,677 / 16,306 / 16,333 | 5,315 / 14,642 / 14,663 | 4,116 / 13,225 / 13,218 |
| 1111 | 6,235 / 10,444 / 10,459 | 6,364 / 10,812 / 10,825 | 6,557 / 11,134 / 11,141 |
| 11111 | 6,234 / 2,134 / 2,146 | 7,082 / 3,097 / 3,088 | 7,921 / 3,906 / 3,902 |
| 10/11 | 7,735 / 12,319 / 12,250 | 6,216 / 10,977 / 10,997 | 4,775 / 9,921 / 9,914 |
| 11/11 | 5,777 / 8,148 / 8,135 | 5,936 / 8,408 / 8,420 | 6,084 / 8,724 / 8,666 |
| 010/111 | 6,417 / 5,825 / 5,811 | 6,625 / 6,010 / 6,014 | 6,755 / 6,169 / 6,190 |
| 011/110 | 6,209 / 3,486 / 3,486 | 6,342 / 3,582 / 3,608 | 6,507 / 3,725 / 3,714 |
| 110/011 | 6,202 / 3,504 / 3,486 | 6,388 / 3,629 / 3,608 | 6,521 / 3,725 / 3,714 |
| 100/111 | 6,403 / 5,796 / 5,811 | 6,575 / 5,973 / 6,014 | 6,771 / 6,151 / 6,190 |
| 001/111 | 6,442 / 5,785 / 5,811 | 6,566 / 6,050 / 6,014 | 6,771 / 6,199 / 6,190 |
| 111/111 | 4,952 / 1,931 / 1,951 | 5,659 / 2,791 / 2,807 | 6,296 / 3,522 / 3,547 |
| 111/111/111 | 2,208 / 0,588 / 0,585 | 2,542 / 0,848 / 0,842 | 2,770 / 1,055 / 1,064 |
| 100/100/111 | 5,837 / 1,363 / 1,366 | 6,716 / 1,959 / 1,965 | 7,517 / 2,469 / 2,483 |
| 11/11/10 | 3,875 / 0,960 / 0,976 | 4,482 / 1,404 / 1,403 | 4,970 / 1,778 / 1,773 |
| 11/11/01 | 3,892 / 0,949 / 0,976 | 4,456 / 1,392 / 1,403 | 5,018 / 1,796 / 1,773 |

## Come ho calibrato e verificato il gioco

Ho eseguito otto tornate di ricerca con il seme base 9288691 e un limite di 1.500 mosse. Le 348 configurazioni valutate comprendono ripetizioni e confronti fra curve. Le 472.050 partite di calibrazione restano separate dalle stime finali. Le prime prove hanno mostrato quanto la rimozione dell’aiuto riducesse la sopravvivenza. Ho quindi aumentato la quota di pezzi piccoli, variato separatamente il peso delle barre e degli angoli e conservato in Difficile più forme grandi e irregolari.

| Passaggio | Profili | Partite per agente e profilo | Partite | Mosse medie avanzato, min–max |
| --- | ---: | ---: | ---: | ---: |
| 1 | 24 | 300 | 21.600 | 46,2–284,5 |
| 2 | 25 | 350 | 26.250 | 79,5–280,7 |
| 3 | 30 | 400 | 36.000 | 102,2–315,9 |
| 4 | 30 | 800 | 72.000 | 77,5–264,8 |
| 5 | 28 | 1200 | 100.800 | 68,9–300,9 |
| 6 | 35 | 700 | 73.500 | 134,5–256,4 |
| 7 | 165 | 200 | 99.000 | 93,8–346,4 |
| 8 | 11 | 1300 | 42.900 | 138,5–287,5 |

Nell’ultima tornata il profilo linker con l’80% iniziale di piccoli superava 154 mosse circa per il tattico, contro 151 nella vecchia modalità Facile. Ho scelto il 78% per ottenere un incremento moderato della difficoltà per chi inizia. Per Normale il profilo finalNormal al 64% è un compromesso fra strategie. A parità di curva, il comportamento dipende anche dai pesi delle famiglie.

| Profilo, passaggio 8 | Piccoli / grandi iniziali | Casuale | Tattico | Avanzato |
| --- | ---: | ---: | ---: | ---: |
| linker | 78,0% / 1,2% | 23,6 | 137,0 | 287,5 |
| linker | 79,0% / 1,2% | 23,9 | 146,9 | 273,6 |
| linker | 80,0% / 1,2% | 24,0 | 154,3 | 286,2 |
| finalNormal | 62,0% / 2,0% | 19,4 | 84,0 | 149,7 |
| finalNormal | 64,0% / 2,0% | 19,6 | 86,1 | 155,0 |
| finalNormal | 66,0% / 2,0% | 19,9 | 87,8 | 163,6 |
| mix135 | 72,0% / 2,4% | 20,3 | 86,7 | 164,1 |
| mix135 | 74,0% / 2,4% | 20,5 | 89,9 | 171,5 |
| mix135 | 76,0% / 2,4% | 20,8 | 93,4 | 186,8 |
| mix11 | 65,0% / 1,5% | 19,2 | 76,5 | 138,5 |
| mix11 | 67,0% / 1,5% | 19,6 | 81,8 | 147,4 |

### Validazione separata

Ho svolto 81.000 partite. Per ciascuno dei tre livelli e ciascuno dei tre agenti ho giocato 3.000 partite della 1.22, 3.000 della 1.23 con estrazioni native e 3.000 della 1.23 con seme. Il seme base delle prove ripetibili è 27377877. Nelle partite native la sequenza dei pezzi cambia a ogni esecuzione. Solo due partite della vecchia modalità Facile con l’agente avanzato raggiungono il limite di 3.600 mosse. Sono incluse fino a quel punto, con possibile lieve sottostima della coda superiore.

- **Casuale** sceglie fra tutte le coppie legali di pezzo e posizione.
- **Tattico** sceglie la mossa con la migliore valutazione immediata di spazio, area e linee.
- **Avanzato** esamina una seconda mossa fra i pezzi rimasti per ciascuna delle quattro migliori mosse immediate. Non vede la terna successiva.

Il simulatore usa direttamente la funzione di gioco per le mosse confermate e verifica a campione la corrispondenza fra previsione e griglia risultante. Non modella errori di trascinamento, tempi umani, apprendimento, abbandono o pianificazione più profonda. I rapporti fra versioni sono stime di questi tre stili di gioco.

| Livello · agente | Mosse native | Mosse con seme | Punti nativi | Punti con seme |
| --- | ---: | ---: | ---: | ---: |
| Facile · Casuale | 23,9 | 23,4 | 112,6 | 108,1 |
| Facile · Tattico | 145,1 | 140,9 | 1717,3 | 1662,9 |
| Facile · Avanzato | 278,3 | 269,4 | 3408,9 | 3284,2 |
| Normale · Casuale | 19,4 | 19,3 | 97,5 | 96,4 |
| Normale · Tattico | 86,2 | 85,3 | 1197,2 | 1174,8 |
| Normale · Avanzato | 154,4 | 151,2 | 2339,1 | 2269,5 |
| Difficile · Casuale | 16,2 | 16,2 | 83,3 | 83,1 |
| Difficile · Tattico | 52,2 | 50,1 | 774,0 | 734,2 |
| Difficile · Avanzato | 79,5 | 78,9 | 1358,2 | 1329,8 |

### Riproduzione

In una copia dei sorgenti, dalla radice con Node 24, questi comandi rifanno una parte delle prove e sovrascrivono i corrispondenti dati di lavoro. Ripetere per easy, normal e hard. Il confronto storico usa [il motore della versione precedente](tools/prisma/baseline-122.mjs). I parametri dei singoli passaggi e i dati completi si trovano in [tools/prisma](tools/prisma/).

~~~text
node tools/prisma/distribution.mjs old easy
node tools/prisma/distribution.mjs new easy
node tools/prisma/distribution.mjs new easy 1000002 seeded
node tools/prisma/distribution.mjs new normal 1000002 seeded 1
node tools/prisma/bench.mjs old easy 3000 3600 all 27377877
node tools/prisma/bench.mjs new easy 3000 3600 all 27377877 native
node tools/prisma/bench.mjs new easy 3000 3600 all 27377877
node tools/prisma/calibrate.mjs 8 1300
node tools/prisma/report.mjs
~~~

Il generatore del rapporto ricalcola le tabelle dai JSON. Le osservazioni e le scelte di calibrazione descrivono il campione archiviato con questa versione. Analisi e prove svolte con assistenza di intelligenza artificiale.
