# Distribuzione delle carte in Lunaria Arcade 1.23.0

## Campione

Ho eseguito 35.000.000 mescolamenti con il modulo di produzione in Node v24.24.0, usando la sorgente nativa Web Crypto. Le 35 dimensioni coprono i mazzi incorporati, le combinazioni dei pacchetti, i temi e alcuni limiti delle importazioni personalizzate. Ogni dimensione ha un campione indipendente di almeno un milione di permutazioni. Una stessa dimensione può rappresentare più giochi perché una rietichettatura fissa degli ID fisici lascia invariata la distribuzione. Le mani specifiche dei giochi sono esaminate a parte in [MANI.md](MANI.md).

Ho verificato 18.864.000.000 posizioni singolarmente. Nessun ID mancante, fuori intervallo o duplicato nella stessa permutazione. Nessuna coppia di mazzi consecutivi interamente identici. Correlazione massima in valore assoluto sui tre indicatori a ritardo uno pari a 0.003816 (mazzo da 90).

## Come leggere i risultati

- **Posizioni.** Per ciascuna dimensione controllo l’intera matrice posizione × ID. Ogni riga e colonna somma al numero di mescolamenti. Per una permutazione uniforme la covarianza sul sottospazio a margini fissi ha autovalore 1/(n−1). Correggo quindi la statistica di Pearson moltiplicandola per (n−1)/n e uso (n−1)² gradi di libertà. Verifico anche ogni riga e ogni colonna separatamente con n−1 gradi di libertà. La colonna min–max riporta gli estremi osservati sulle n² celle. La colonna atteso è il numero medio teorico di occorrenze per cella.
- **Dipendenza.** Verifico anche la distanza modulare fra le prime due carte (n−1 esiti), i tre coefficienti di Pearson tra mescolamenti consecutivi (prima carta, posizione della carta 0, carta centrale), il numero di volte in cui si ripete la prima carta e i punti fissi tra permutazioni adiacenti. Le coincidenze fra tutte le posizioni hanno media e varianza teoriche pari a uno per coppia. Uso approssimazioni normali bilaterali per ritardo e coincidenze. Gli ID sono etichette numeriche arbitrarie.
- **Posti.** Seguo la carta 0 distribuendo a giro per 2, 4 e 8 posti, limitatamente ai giri completi. Calcolo un χ² con k−1 gradi di libertà. È una prova dell’ordine del mazzo, distinta dalle regole speciali e dai limiti dei tavoli reali. La tabella riporta il p minore dei tre.
- **Decisione.** Test χ² di coda superiore, asintotici. Soglia complessiva 0,05 con correzione di Holm su 38.079 test, incluso il controllo separato sui cambi. 1.896 p grezzi sotto 0,05. Dopo correzione restano 0 segnali. Il p corretto minimo è 0.425052. Un p elevato non dimostra l’uniformità perfetta. I test possono non cogliere dipendenze più complesse o bias molto piccoli.

| n | Impiego | Atteso | Min–max | χ² globale | gdl | p grezzo | max ∣r₁∣ | p posti min | Coincidenze per coppia |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 24 | Poker IT ×2 | 41666.7 | 41073–42315 | 546.54 | 529 | 0.28982 | 0.000851 | 0.39131 | 1.000956 |
| 28 | Poker IT ×3 | 35714.3 | 35209–36270 | 703.54 | 729 | 0.74444 | 0.000655 | 0.63265 | 1.001616 |
| 30 | CAH nere | 33333.3 | 32721–33838 | 866.86 | 841 | 0.26093 | 0.001307 | 0.085343 | 1.000602 |
| 32 | Poker IT ×4 | 31250.0 | 30749–31883 | 916.28 | 961 | 0.84636 | 0.001563 | 0.71885 | 0.999045 |
| 36 | Poker IT ×5 | 27777.8 | 27121–28317 | 1223.03 | 1225 | 0.51055 | 0.000733 | 0.066875 | 1.001822 |
| 40 | Poker IT ×6, Napoletane | 25000.0 | 24472–25565 | 1567.92 | 1521 | 0.1965 | 0.001149 | 0.035599 | 0.997674 |
| 52 | Hold’em, Solitario | 19230.8 | 18746–19722 | 2557.02 | 2601 | 0.72708 | 0.001720 | 0.42487 | 0.999292 |
| 60 | CAH nere | 16666.7 | 16212–17118 | 3439.37 | 3481 | 0.68897 | 0.001936 | 0.23791 | 1.000857 |
| 80 | Taboo tema | 12500.0 | 12132–12869 | 6155.62 | 6241 | 0.77688 | 0.000542 | 0.46018 | 0.999801 |
| 89 | CAH nere con finale | 11236.0 | 10860–11611 | 7672.80 | 7744 | 0.71516 | 0.000524 | 0.43208 | 1.001367 |
| 90 | CAH nere | 11111.1 | 10735–11580 | 8065.03 | 7921 | 0.12656 | 0.003816 | 0.15481 | 0.999466 |
| 100 | Taboo tema | 10000.0 | 9605–10358 | 9862.92 | 9801 | 0.32776 | 0.000273 | 0.64956 | 0.998873 |
| 104 | Spider, Machiavelli | 9615.4 | 9270–9992 | 10412.74 | 10609 | 0.91167 | 0.001140 | 0.24768 | 0.999141 |
| 108 | Burraco, Canasta, Ramino, Scala 40, UNO | 9259.3 | 8895–9649 | 11203.61 | 11449 | 0.94834 | 0.001618 | 0.40096 | 0.998475 |
| 109 | UNO | 9174.3 | 8833–9552 | 11517.85 | 11664 | 0.83059 | 0.001130 | 0.14948 | 1.000525 |
| 110 | UNO | 9090.9 | 8710–9463 | 11895.71 | 11881 | 0.46028 | 0.001050 | 0.20551 | 1.000466 |
| 111 | UNO | 9009.0 | 8662–9369 | 12142.49 | 12100 | 0.39085 | 0.000626 | 0.47756 | 0.998805 |
| 112 | UNO | 8928.6 | 8606–9275 | 12211.91 | 12321 | 0.75577 | 0.000759 | 0.80196 | 1.001264 |
| 119 | CAH nere con finale | 8403.4 | 8060–8759 | 13869.30 | 13924 | 0.62711 | 0.000880 | 0.044322 | 1.000592 |
| 120 | CAH bianche, CAH nere | 8333.3 | 7959–8689 | 14062.86 | 14161 | 0.71923 | 0.000334 | 0.30767 | 0.998348 |
| 149 | CAH nere con finale | 6711.4 | 6403–7018 | 21684.68 | 21904 | 0.85272 | 0.001020 | 0.51234 | 1.000714 |
| 150 | CAH nere | 6666.7 | 6374–6998 | 22222.44 | 22201 | 0.45824 | 0.001105 | 0.017315 | 0.999894 |
| 240 | CAH bianche | 4166.7 | 3902–4489 | 57581.51 | 57121 | 0.08679 | 0.000277 | 0.23149 | 1.000503 |
| 312 | Blackjack | 3205.1 | 2976–3437 | 96541.42 | 96721 | 0.65801 | 0.000774 | 0.38979 | 0.999552 |
| 460 | CAH bianche | 2173.9 | 1963–2387 | 210587.24 | 210681 | 0.55703 | 0.000505 | 0.055876 | 0.999868 |
| 580 | CAH bianche | 1724.1 | 1546–1909 | 334449.95 | 335241 | 0.83298 | 0.002282 | 0.66928 | 0.997889 |
| 700 | CAH bianche | 1428.6 | 1250–1614 | 489712.63 | 488601 | 0.13043 | 0.001669 | 0.67224 | 0.998181 |
| 1000 | Taboo personalizzato max | 1000.0 | 857–1143 | 997795.98 | 998001 | 0.55751 | 0.001567 | 0.29464 | 1.001502 |
| 1020 | Taboo en | 980.4 | 823–1136 | 1039100.18 | 1038361 | 0.30388 | 0.001479 | 0.1626 | 0.999952 |
| 1100 | Taboo it | 909.1 | 766–1058 | 1205080.33 | 1207801 | 0.96006 | 0.000812 | 0.74504 | 1.000087 |
| 1200 | CAH nere personalizzate max | 833.3 | 703–977 | 1436872.44 | 1437601 | 0.66616 | 0.000930 | 0.11921 | 0.998526 |
| 1349 | CAH nere + importazione massima e finale | 741.3 | 604–890 | 1814105.21 | 1817104 | 0.94221 | 0.000857 | 0.0086473 | 1.000089 |
| 1350 | CAH nere + importazione massima | 740.7 | 612–879 | 1819635.25 | 1819801 | 0.53448 | 0.001628 | 0.022458 | 0.998893 |
| 3500 | CAH bianche personalizzate max | 285.7 | 200–378 | 12238164.74 | 12243001 | 0.8358 | 0.001635 | 0.88708 | 0.999967 |
| 4200 | CAH bianche + importazione massima | 238.1 | 158–324 | 17640800.94 | 17631601 | 0.060679 | 0.000767 | 0.02838 | 0.999952 |

## I dieci valori p grezzi più bassi

Gli indici partono da zero, dalla prima carta estratta. Anche i risultati sotto soglia grezza restano nel campione.

| n | Controllo | p grezzo | p corretto |
|---:|---|---:|---:|
| 1200 | cards 976 | 1.116238e-05 | 0.4250523 |
| 1000 | positions 619 | 9.016252e-05 | 1 |
| 1000 | positions 569 | 0.0001103809 | 1 |
| 1100 | cards 1023 | 0.0001252585 | 1 |
| 90 | lag 1 1 | 0.0001358856 | 1 |
| 4200 | positions 2749 | 0.0001481218 | 1 |
| 1020 | cards 914 | 0.0001751347 | 1 |
| 1200 | cards 32 | 0.0001755012 | 1 |
| 700 | positions 290 | 0.0001885667 | 1 |
| 3500 | cards 2303 | 0.00019531 | 1 |

## Cambi nel Poker italiano

Con sei giocatori, 40 carte, 30 già distribuite e cambi di 3, 3, 3, 1, 1, 1 carte, le prime dieci sostituzioni esauriscono il mazzo coperto. Ne restano due da assegnare al quinto e al sesto posto. I dodici scarti sono già stati dichiarati. Le coppie ordinate consentite sono 11 × 11 − 10 = 111, escluse le restituzioni al proprietario e l’uso della stessa carta due volte.

Prima della modifica il quinto giocatore non poteva ricevere lo scarto del sesto in questo scenario. Il riciclo avveniva prima di inserirlo nel gruppo degli scarti. Ora tutti gli scarti partecipano al sorteggio e si rigetta l’intera assegnazione se riporta una carta al proprietario. Ogni sequenza ammissibile ha lo stesso numero di completamenti.

Su 1.000.000 cambi simulati, il quinto ha ricevuto lo scarto del sesto 99.291 volte, contro 99099.1 attese (11/111). Per tutte le 111 coppie χ² = 106.026, 110 gdl, p = 0.589453. Nessuna violazione del vincolo, perdita o duplicazione. La fase di cambio è avviata direttamente per isolare il fenomeno dal comportamento dei giocatori.

## Riproduzione

Nei sorgenti, dalla cartella principale con Node 22 o successivo e Python con SciPy disponibile, esegui in ordine i seguenti comandi.

```text
node tools/audit-decks.mjs
node tools/audit-exchange.mjs
python tools/audit-decks.py
```

I file in `tools/deck-results/` conservano le statistiche per posizione, carta, posti, correlazioni e coincidenze. I conteggi dei cambi sono in `tools/audit-exchange.json`. Le permutazioni intere e i valori casuali non sono archiviati. Le repliche con il generatore nativo producono naturalmente valori diversi.

I campioni rappresentano le dimensioni elencate. Mazzi personalizzati di lunghezza arbitraria e ricicli intermedi utilizzano lo stesso algoritmo. Non sono state provate tutte le possibili lunghezze o tutte le sequenze di mosse. Per i mazzi multipli sono identificabili più copie della stessa faccia, ciascuna con il proprio indice nella permutazione. Si vedano il [test χ²](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35f.htm) e l’[autocorrelazione](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35c.htm) nel manuale NIST.
