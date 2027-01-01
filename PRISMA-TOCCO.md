# Prisma · Comandi e posizionamento nella 1.23.0

## Come giocare

Per trascinare, solleva una forma dal vassoio e portala sopra la griglia. Su uno schermo tattile il pezzo rimane sopra il dito. I quadratini colorati indicano dove si fermerà. Se completi una riga o una colonna, puoi vedere anche quali celle si libereranno.

Rilascia sulla posizione desiderata. Le righe tratteggiate rosse segnalano una collisione. Se rilasci in quella posizione o riporti la forma nel vassoio, la mossa non viene consumata. Puoi provare di nuovo.

Per giocare con due tocchi, seleziona la forma e tocca sulla griglia la casella che deve accogliere il quadratino col puntino. Con la tastiera scegli una forma con Tab, premi Invio, muoviti con le frecce e conferma con Invio. Esc annulla l’anteprima.

## Perché il pezzo poteva scattare

Nella 1.22.0 ogni movimento rileggeva le dimensioni della griglia. Fuori dal tabellone la miniatura seguiva il dito con uno scarto fisso di 32 pixel. Una volta entrata nella griglia spariva e l’anteprima usava una distanza diversa, calcolata in celle. Il bersaglio cambiava appena si superava la metà di una cella. Al rilascio l’app ripeteva il calcolo sulle ultime coordinate, che potevano differire da quelle dell’anteprima già mostrata.

Nella 1.23.0 il gesto usa un unico riferimento in pixel CSS. La griglia viene misurata alla presa, con passi orizzontale e verticale distinti. Lo scorrimento o il ridimensionamento annulla il gesto per evitare di usare coordinate superate. Il motore delle mosse resta responsabile di collisioni, punteggio e cancellazione delle linee.

| Interazione | Comportamento |
|---|---|
| Presa | Il trascinamento parte dopo 6 px col dito o 3 px con mouse e penna. Sul vassoio sotto la griglia serve anche un sollevamento da 12 a 30 px per attivare il bersaglio. Un piccolo scivolamento laterale non occupa l’ultima riga. |
| Visibilità | Il riferimento verticale del dito è il fondo della forma, anche quando la forma è alta o asimmetrica. La distanza di base è 0,86 celle, fra 21 e 44 px. Si riduce se lo spazio fra il punto di presa e il bordo è limitato. Lo scostamento orizzontale rispetto al centro è limitato a mezza cella. Mouse e penna conservano la presa entro i centri dei quadratini estremi. |
| Passaggio dal vassoio | La forma cresce con la distanza percorsa. La trasformazione visiva segue il puntatore. Una volta agganciata, la forma usa la stessa origine e lo stesso passo dell’anteprima sulla griglia. |
| Stabilità | Il primo aggancio arrotonda alla cella più vicina. Una posizione valida resta agganciata fino a 0,60 celle su ciascun asse. Per tornare indietro occorre superare la soglia opposta. Questo riduce le oscillazioni intorno al confine di mezza cella. |
| Collisioni | Quando il bersaglio è occupato si cercano solo le posizioni adiacenti entro un raggio di 0,67 celle. Se non ce ne sono, il pezzo rimane segnalato come non valido. I vuoti interni alla sagoma possono sovrapporsi a caselle occupate. |
| Bordi | Una tolleranza di 0,38 celle oltre il perimetro permette di appoggiare il pezzo agli angoli. Sotto la griglia si tiene conto anche della distanza dal dito. Uscendo da questa zona l’anteprima scompare. |
| Rilascio | Si conferma la posizione valida dell’ultima anteprima dello stesso pezzo. Se un’altra scheda ha modificato la partita nel frattempo, l’app aggiorna il tabellone e annulla la mossa. |
| Schermi bassi | In orizzontale, fino a 650 px di altezza e da 500 px di larghezza, i comandi e il vassoio sono accanto alla griglia. I limiti di ingombro tengono conto delle aree sicure del dispositivo. |

## Risultati delle prove

Ho eseguito i test con Node.js 24.24.0 e Chrome 159.0.8154.113 su Windows, usando Playwright per simulare il tocco nel browser. Ho utilizzato stati di prova controllati, comprese forme che si possono ancora trovare nei salvataggi precedenti.

- **7 test Node superati.** Le 48 geometrie comprendono 45 orientamenti correnti e 3 storici. Ho verificato tutte le 2.041 posizioni geometricamente possibili su griglia vuota. Quattro rettangoli di gioco, tre tipi di puntatore e tre punti di presa danno 73.476 combinazioni. Il puntino della selezione a tocco è stato verificato per ogni posizione.
- **11.340 verifiche di collisione.** Spostando un singolo ostacolo all’interno del rettangolo di ogni sagoma, ho controllato 8.456 caselle piene e 2.884 vuoti. Altri 34.560 campioni hanno verificato l’aggancio su griglie parzialmente occupate. Il motore delle mosse ha confermato le posizioni valide e respinto le altre.
- **336 trascinamenti delle forme nel browser.** Per ciascuno dei sette profili ho controllato tutte le 48 geometrie. Le caselle confermate hanno coinciso con l’anteprima in ogni caso. La distanza massima osservata fra il centro della tessera e quello della casella è stata di 0,047 px CSS, sotto la soglia di prova di 0,2 px.
- **648 verifiche di impaginazione.** Su 36 coppie di larghezza e altezza nelle 18 lingue, griglia e vassoio sono rimasti entro la finestra, con tolleranza inferiore a un pixel. Il controllo include lo scorrimento orizzontale del documento e l’ingombro dell’intestazione.
- **Casi aggiuntivi.** Ho verificato il ritorno al vassoio, i tocchi consecutivi, la cancellazione del gesto, Esc, il ridimensionamento durante un trascinamento, le collisioni, l’isteresi, la cancellazione di una riga e il rilascio del mouse con coordinate differenti dall’anteprima. La prova da tastiera ha fatto emergere un problema di anteprima durante lo spostamento del focus. Ho corretto la registrazione degli eventi di focus e ripetuto i test.

| Finestra in px CSS | Densità simulata | Lingua | Forme | Scarto massimo in px CSS | Eventi di movimento | P95 in ms |
|---|---:|---|---:|---:|---:|---:|
| 320 × 568 | 2 | Italiano, movimento ridotto | 48 | 0,000 | 113 | 0,3 |
| 390 × 844 | 3 | Italiano | 48 | 0,000 | 113 | 0,2 |
| 412 × 915 | 2,625 | Inglese | 48 | 0,000 | 113 | 0,3 |
| 640 × 360 | 2 | Ceco | 48 | 0,000 | 110 | 0,2 |
| 844 × 390 | 3 | Arabo, da destra a sinistra | 48 | 0,000 | 110 | 0,3 |
| 720 × 760 | 2 | Italiano | 48 | 0,047 | 113 | 0,3 |
| 1280 × 800 | 1 | Inglese | 48 | 0,000 | 113 | 0,2 |

**Tempi e limiti.** Su 785 eventi di movimento con un pulsante premuto ho misurato una mediana di 0,1 ms, un 95° percentile di 0,3 ms e un 99° percentile di 0,4 ms. La misura va dall’ingresso dell’evento nella fase di cattura al ritorno sul documento dopo i gestori dell’interfaccia. Non comprende campionamento del dito, attesa nella coda del sistema, rendering, composizione e aggiornamento del display. Non deduco da questi tempi la latenza completa di uno smartphone o un guadagno percentuale rispetto alla versione precedente. Il comfort del gesto va confermato da persone su schermi fisici, in particolare lungo le cerniere dei pieghevoli e in prossimità delle aree riservate ai gesti di sistema.

## Ripetere le verifiche

Dalla radice del progetto, con Node, Playwright e Chromium installati, esegui questi comandi. Per usare un’altra installazione di Chrome puoi impostare la variabile d’ambiente `CHROME_BIN` sul percorso del relativo eseguibile.

```text
node --test tests/prisma-interaction.test.mjs
node tools/prisma-touch.cjs
node tools/prisma-touch.cjs --layouts
```

La geometria è in `app/src/main/assets/www/prisma-placement.mjs`, i gestori degli eventi in `prisma.mjs` e l’adattamento visivo in `prisma-studio.css`. Le probabilità di generazione e la difficoltà vengono valutate separatamente nel [rapporto sul bilanciamento](PRISMA-BILANCIAMENTO.md).
