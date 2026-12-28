# Lunaria Arcade 1.20.0

L’edizione Android aggiorna la prova 1.19.1. La vecchia anteprima 1.19.0 Nearby era una seconda app e resta separata. Il file HTML contiene gli stessi giochi e funziona anche offline. Per ospitare con Nearby serve Android con Google Play Services.

## UNO

- **Gioca con i bot** permette di scegliere tra tre difficoltà. **Un solo telefono** permette di alternarsi passando il dispositivo a mano coperta. I posti locali, persone e bot insieme, vanno da 2 a 10. **Più dispositivi** supporta da 2 a 8 posti, compreso chi ospita. A quattro si può scegliere di giocare con la persona di fronte.
- Il mazzo iniziale ha 108 carte. Da **Mazzo** puoi aggiungere Scambia le mani o Mescola le mani e fino a tre jolly. Per ogni jolly puoi scegliere fra un turno extra e due carte da pescare per tutti gli altri. I jolly aggiuntivi usano gli spazi bianchi del foglio con simboli di Lunaria. Le 108 facce mantengono il disegno fornito, con un lieve aumento della saturazione sullo schermo.
- Si può giocare una mano oppure arrivare a 100, 200 o 500 punti. Non è prevista la variante a eliminazione. Non si sommano le penalità. Dopo una pesca si può giocare solo la carta appena pescata, se compatibile, oppure passare. Se non è compatibile il gioco passa automaticamente al prossimo.
- Premi **UNO!** prima di giocare la penultima carta. Se te ne dimentichi puoi rimediare finché il giocatore successivo non ha agito. Un altro giocatore può segnalare la dimenticanza, che costa due carte.
- Il +4 è regolare solo se manca il colore richiesto. Chi lo riceve può contestare. Le carte di prova sono visibili solo a questa persona. Se il +4 era illecito, chi lo ha giocato pesca quattro e il turno resta a chi ha contestato. Altrimenti chi contesta pesca sei e salta il turno. Le penalità finali entrano nel conteggio.
- Se la prima carta è un +4, si sceglie un’altra carta iniziale. Con un jolly semplice decide il primo giocatore. Con Inverti parte chi ha distribuito. Con Salta o +2 si applica subito l’effetto.

## Prese, punteggi e guide

Nelle Napoletane la schermata di fine mano mostra gli avversari in alto e la propria parte in basso. Tocca le pile per vedere le carte in dettaglio. In Scopa e Scopone puoi controllare le carte di ogni seme, i valori della primiera, il settebello e i punti. A Sette e mezzo confronta la mano con il banco. In Blackjack e Texas Hold’em usa **Rivedi mano** prima del giro successivo. Nel Texas si vedono solo le carte mostrate a fine mano, con la migliore combinazione di cinque carte.

Apri **Come si gioca**. Nello Snooker prova i passaggi tra rosse e colori. A Sette e mezzo puoi provare una pescata senza rischiare la partita. Anche le altre specialità di biliardo, le Napoletane, Blackjack, Burraco, Canasta, Ramino, Scala 40 e Machiavelli hanno esempi visivi. Le animazioni usano le carte e i pezzi dell’app e rispettano la preferenza di movimento ridotto.

## Parole e carte personali

- **Wordle** ammette 1.020 tentativi in più in italiano e 689 in inglese. La rotazione delle soluzioni rimane invariata.
- **Taboo** contiene 1.100 carte italiane e 1.020 inglesi in 11 temi. In **Le mie carte** inserisci una riga per carta, con il bersaglio e cinque termini vietati separati da virgole. Esempio `Faro, mare, luce, nave, costa, torre`.
- **Cards Against Humanity** è per maggiorenni. Contiene il mazzo del PDF fornito in inglese e in traduzione italiana non ufficiale. Le 90 domande e le 460 risposte iniziali possono essere mescolate con **Fuori copione** e **Chat di gruppo**, due espansioni originali di Lunaria da 30 domande e 120 risposte ciascuna. In totale 150 domande e 700 risposte per lingua. I nomi delle persone che hanno giocato le risposte restano nascosti fino all’esito.
- Per aggiungere carte personali apri **Mazzi → Le mie carte**. Inserisci o importa un file di testo UTF-8 per le domande e uno per le risposte. Scrivi una carta per riga. Una domanda può avere fino a tre spazi da riempire indicati con `_`. Le carte personali restano nella lingua in cui sono state scritte. Chi ospita decide quali mazzi includere.

Le fonti e le licenze sono in `app/src/main/assets/www/legal/credits.txt`. I test e i limiti delle prove su dispositivi sono descritti in [Verifiche](VERIFICHE.md).
