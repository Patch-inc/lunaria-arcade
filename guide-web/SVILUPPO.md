# Lunaria Arcade

Lunaria è una web app statica per smartphone e pieghevoli. Questa edizione contiene i ventinove giochi, le 18 lingue, le immagini, i dizionari e le licenze. Si può modificare con un editor o con un assistente di programmazione e pubblicare su un normale server web HTTPS.

Questa guida riguarda il pacchetto web scaricabile dalle Preferenze di Lunaria. Per partire dai sorgenti Android e web del repository consulta il README alla radice ed esegui `python3 Esporta-web.py`. Ho sviluppato Lunaria con l’aiuto dell’intelligenza artificiale, usando ChatGPT e OpenAI Codex.

## Provare il progetto

Dalla cartella che contiene questo documento esegui `python3 -m http.server 8080 --directory dist`. Su Windows puoi usare `py -m http.server 8080 --directory dist`. Apri `http://localhost:8080`. Il file `dist/index.html` usa moduli JavaScript e va servito via HTTP. L’altra edizione, `Lunaria-Arcade.html`, è invece già assemblata per l’uso locale.

## Dove intervenire

| File | Contenuto |
| --- | --- |
| dist/app.mjs | Navigazione, preferenze, cambio lingua e avvio delle schermate |
| dist/launcher.mjs, dist/honeycomb.mjs | Griglia a nido d’ape, trascinamento e ingrandimento al centro |
| dist/modes.mjs | Menu delle modalità di Wordle e Biliardo richiamati dalle sfere e dalla pillola |
| dist/ui.mjs, dist/strings.json | Componenti condivisi, icone e testi delle 18 lingue |
| dist/style.css, dist/prisma.css, dist/atlas.css | Aspetto chiaro e scuro e spaziature per telefono e pieghevole |
| dist/prisma-core.mjs, dist/prisma.mjs | Regole, distribuzione delle forme, punteggio e controlli di Prisma |
| dist/giri-core.mjs, dist/giri-screen.mjs, dist/giri-link.mjs, dist/giri.css, dist/giri-it.json, dist/giri-en.json | Taboo, mazzi e arbitro Wi-Fi |
| dist/word.mjs, dist/words-core.mjs, dist/words.json | Sfida di parole e dizionari |
| dist/pool-ui.mjs, dist/rules.mjs, dist/snooker-rules.mjs, dist/physics.mjs, dist/bot.mjs | Biliardo, regole, fisica e avversari |
| dist/art, dist/legal | Risorse grafiche, attribuzioni e licenze dei dati |

Per aggiungere un minigioco crea un modulo con una funzione che monta la schermata e restituisce la funzione di pulizia degli eventi. Collegalo al percorso in `app.mjs` e alla collezione in `launcher.mjs`. Aggiungi testi e icona e usa una chiave di salvataggio dedicata. Conserva le chiavi esistenti quando aggiorni la versione online per far ritrovare ai giocatori le partite. I progressi sono conservati nel browser sul relativo indirizzo.

## Modificare il catalogo di Wordle

In `dist/words.json` ogni lingua (`it`, `en`) ha tre cataloghi, per 5, 6 e 7 lettere. `allowed` contiene i tentativi ammessi, comprese le forme flesse. `answers` raccoglie le soluzioni che possono uscire nella sfida giornaliera. Conserva ogni soluzione anche in `allowed`. Registra le forme una sola volta, in maiuscolo e con gli accenti ricondotti alla lettera base. Le fonti e le condizioni di riuso sono descritte in `dist/legal/credits.txt`.

La rotazione è indipendente per lingua e lunghezza. Cambia alla mezzanotte locale e percorre l'intero elenco prima di ripetere una soluzione. Se modifichi il catalogo, esegui `node --test tests/words.test.mjs` per verificare la rotazione, le lettere doppie e il recupero delle partite già iniziate.

## Preparare una versione

1. Durante le prove registra il servizio offline aggiornato con `python3 tools/offline.py` e ricarica la pagina dopo il primo avvio. Verifica Primo avvio, Riprendi e funzionamento senza rete. I test delle regole di Prisma si eseguono con `node --test tests/prisma.test.mjs` su Node 22 o successivo.
2. Esegui `python3 tools/edizioni.py` per rigenerare sia la copia modificabile scaricabile dalle Preferenze, sia l’edizione portatile. Il comando aggiorna anche la cache offline. Trovi lo ZIP dei sorgenti in `dist/download` e la copia per giocare in `edizioni`.
3. Per un altro servizio di hosting pubblica il contenuto di `dist` su HTTPS. Per aggiornare lo stesso indirizzo di Lunaria consegna il progetto modificato al proprietario del sito, che può pubblicare la nuova versione sul progetto esistente.


## Tavoli di carte

I tavoli usano i moduli `blackjack.mjs`, `poker.mjs`, `italian-poker.mjs`, `rummy.mjs`, `canasta.mjs` e `burraco.mjs` in `dist/`. Il dispositivo che ospita distribuisce le carte. `dist/card-session.mjs` invia a ogni posto la vista del tavolo che può conoscere. Il relay in `tools/carte-sala.py` serve l’HTML portatile agli invitati su Wi-Fi; l’APK contiene un relay Java equivalente. `node --test tests/*.test.mjs` verifica motori e regole.
