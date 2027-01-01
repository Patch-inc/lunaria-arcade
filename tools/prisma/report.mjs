// node tools/prisma/report.mjs
import {readFileSync,writeFileSync} from 'node:fs';
import {BALANCE} from '../../app/src/main/assets/www/prisma-balance.mjs';
import {catalogue,MODES} from '../../app/src/main/assets/www/prisma-core.mjs';
const read=n=>JSON.parse(readFileSync(new URL('./'+n+'.json',import.meta.url)));
const modes={easy:'Facile',normal:'Normale',hard:'Difficile'}, agents={random:'Casuale',greedy:'Tattico',lookahead:'Avanzato'}, keys=Object.keys(agents);
const old='1.22',cur='1.23',saved='Salvataggi';
const versions=[old,cur,saved],results={},draws={},stages=[0,153,600];
for(const v of versions){
 results[v]={}; draws[v]={};
 for(const m of MODES){
  const suffix=(v===old?'old-':'new-')+m;
  results[v][m]=read('bench-'+suffix+(v===cur?'-native':'')).agents;
  draws[v][m]=read('distribution-'+suffix+(v===saved?'-seeded':'')).phases;
 }
}
const f=(n,d=1)=>n.toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d}),pct=(n,d=1)=>f(n*100,d)+'%',change=(n,b)=>(n>b?'+':'')+pct(n/b-1),lines=[];
const add=(...s)=>lines.push(...s,''),row=x=>'| '+x.join(' | ')+' |',table=(headers,rows)=>add(row(headers),row(headers.map((_,i)=>i?'---:':'---')),...rows.map(row));
const across=cb=>MODES.flatMap(m=>keys.map(k=>cb(m,k,results[old][m][k],results[cur][m][k])));
const compare=cb=>MODES.flatMap(m=>keys.flatMap(k=>[old,cur].map(v=>cb(m,k,v,results[v][m][k]))));
add('# Prisma · Generazione e difficoltà della 1.23.0',
'',
'## Cosa cambia per chi gioca',
'',
'Le nuove forme dipendono solo dal livello e dal numero di pezzi già posizionati. Il gioco può riproporre due pezzi identici e può offrire una terna senza mosse legali se la griglia è piena di ostacoli. Rimangono invariati il tabellone 8 × 8, i tre spazi del vassoio, la cancellazione delle linee, le combo e il calcolo dei punti. [I comandi sono descritti a parte](PRISMA-TOCCO.md).',
'',
'**Facile** conserva più spazio per chi inizia. La durata media scende del 10% per l’agente casuale e di circa il 4% per quello tattico. Per chi pianifica il cambiamento è molto più marcato, circa il 47% in meno. Prima l’agente avanzato poteva sfruttare il fatto che il vassoio avesse sempre una soluzione.',
'',
'**Normale** si avvicina al vecchio Difficile, con differenze che dipendono dalla strategia. **Difficile** riduce ulteriormente lo spazio di manovra. Il giocatore avanzato riesce comunque a collocare in media quasi cinque volte i pezzi del casuale. Il distacco relativo fra questi due agenti si riduce rispetto alla 1.22. Non c’è una misura diretta dell’abilità umana.',
'',
'## Durata e confronto fra i livelli',
'',
'La misura principale è il numero di pezzi effettivamente posati. Gli intervalli fra parentesi sono i percentili 10 e 90 della nuova versione. Le durate in minuti illustrano un ritmo ipotetico di tre secondi a mossa, senza pause. Non sono tempi misurati su giocatori.');
table(['Livello e agente','Mosse prima','Mosse ora (P10–P90)','Δ media','Mediana prima → ora','Minuti prima → ora','Errore standard ora'],across((m,k,a,b)=>[modes[m]+' · '+agents[k],f(a.moves.mean),f(b.moves.mean)+' ('+b.moves.p10+'–'+b.moves.p90+')',change(b.moves.mean,a.moves.mean),a.moves.median+' → '+b.moves.median,f(a.moves.mean/20)+' → '+f(b.moves.mean/20),f(b.moves.se,2)]));
table(['Agente','1.22 Difficile','1.23 Normale','Δ rispetto a 1.22 Difficile','1.23 Difficile','Δ rispetto a 1.22 Difficile'],keys.map(k=>{
 const a=results[old].hard[k].moves.mean,b=results[cur].normal[k].moves.mean,c=results[cur].hard[k].moves.mean;
 return [agents[k],f(a),f(b),change(b,a),f(c),change(c,a)];
}));
table(['Livello','Mosse avanzato / casuale prima','Ora','Punti avanzato / casuale prima','Ora'],MODES.map(m=>[modes[m],...['moves','score'].flatMap(stat=>[old,cur].map(v=>f(results[v][m].lookahead[stat].mean/results[v][m].random[stat].mean,2)+'×'))]));
add('## Punteggi e linee',
'',
'Le partite più brevi lasciano meno occasioni di concatenare linee. Un record della versione precedente resta memorizzato, ma la distribuzione dei punteggi è cambiata. Qui ogni riga riassume 3.000 partite. I percentili usano l’osservazione ordinata di indice intero inferiore a (n−1) × p, arrotondato per difetto a partire da zero.');
table(['Livello · agente · versione','Media','P10','P25','Mediana','P75','P90','P95','ES media','Linee medie'],compare((m,k,v,a)=>[modes[m]+' · '+agents[k]+' · '+v,f(a.score.mean),...['p10','p25','median','p75','p90','p95'].map(s=>f(a.score[s],0)),f(a.score.se,2),f(a.lines.mean,2)]));
add('## Quando non resta una mossa',
'',
'La colonna «Almeno uno» conta le terne che al momento della consegna hanno almeno un pezzo bloccato. «Tutti» misura la fine immediata per terna. L’ultima percentuale usa come denominatore le partite concluse, quindi può essere molto più alta. Una terna ancora giocabile può non avere una soluzione completa. I conteggi per uno, due e tre pezzi indicano quanti pezzi rimanevano nel vassoio al termine.');
table(['Livello · agente · versione','Terne','Grandi ≥ 5 celle','Almeno uno','Tutti','Finali con 1 / 2 / 3','Partite finite a terna piena'],compare((m,k,v,a)=>[modes[m]+' · '+agents[k]+' · '+v,f(a.trays,0),pct(a.large,2),pct(a.anyBlocked,2),pct(a.dead[3]/a.trays,3),a.dead.slice(1).join(' / '),pct(a.dead[3]/(3000-a.capCount),2)]));
add('## Dal generatore precedente a quello attuale',
'',
'La 1.22.0 inizializzava Mulberry32 da un seme e conservava lo stato. La pressione di base partiva da 0,05, 0,34 o 0,63, con un incremento progressivo fino a 0,30. Le frazioni iniziali delle categorie seguivano le formule 0,56 − 0,43 × pressione per i piccoli e 0,065 + 0,33 × pressione per i grandi.',
'',
'Poi il motore simulava mosse sulla griglia, privilegiava famiglie diverse e limitava l’area totale a 15 celle. Al massimo un pezzo poteva richiedere prima una cancellazione. Una forma presente nella terna precedente aveva peso moltiplicato per 0,28. Gli incastri obbligati o sbloccati avevano fattori 0,25, 0,45 o 0,70. Era un aiuto strutturale. Nell’implementazione esaminata non emerge un meccanismo per forzare la sconfitta.',
'',
'Nella 1.23.0 ogni nuova partita usa interi Web Crypto con scarto dei valori eccedenti il multiplo utile. Le estrazioni delle forme avvengono con reinserimento. Solo i colori sono distinti nel vassoio. Gli stati salvati con seme numerico mantengono il generatore deterministico Mulberry32 con scarto, utile anche per le prove ripetibili. La terna in corso viene recuperata com’è, mentre dal ricambio successivo valgono i nuovi pesi. Tre orientamenti storici restano leggibili solo nei salvataggi.',
'',
'### Come cambiare la curva',
'',
'Il file [prisma-balance.mjs](app/src/main/assets/www/prisma-balance.mjs) contiene le percentuali iniziali e limite e i pesi relativi delle 17 famiglie. Per m mosse la frazione di progressione è 1 − exp(−m / 220). Il 50% della transizione si raggiunge attorno alla mossa 153. La terna si rinnova ogni tre mosse. Le probabilità delle classi piccola e grande sono interpolate e arrotondate al milionesimo. La classe media prende il resto.');
table(['Livello','Piccoli 1–3, inizio → limite','Medi 4, inizio → limite','Grandi 5–9, inizio → limite'],MODES.map(m=>{const c=BALANCE.curves[m];return[modes[m],...[0,1,2].map(i=>[c.start,c.end].map(([s,l])=>f([s,100-s-l,l][i])+'%').join(' → '))]}));
add('Per la singola forma orientata si moltiplica la probabilità della classe per il peso della famiglia diviso per la somma dei pesi di quella classe e si divide per le rotazioni distinte. Così una forma con quattro orientamenti non riceve automaticamente quattro volte il peso di un quadrato. Gli ID rappresentano le righe della figura separate da una barra, con 1 per ciascuna cella piena.');
const families=Object.keys(BALANCE.families),rotations=id=>catalogue.filter(c=>c.family===id).map(c=>c.shape.id);
table(['Famiglia','Celle','Rotazioni','Peso F','Peso N','Peso D'],families.map(id=>[id,id.replace(/[^1]/g,'').length,rotations(id).length,...BALANCE.families[id].slice(1)]));
add('## Campionamento delle forme',
'',
'Per ogni versione, livello e fase ho estratto 1.000.002 pezzi, pari a 333.334 terne. Sono 9.000.018 estrazioni sulla 1.22, altrettante con il nuovo generatore nativo e altrettante per la compatibilità con i salvataggi. Per isolare la fase la vecchia versione riparte a ogni terna da una griglia vuota mantenendo memoria della terna precedente. In una partita l’occupazione influenzava ulteriormente i risultati. La tabella sulle partite sopra indica la quota di pezzi grandi incontrata durante il gioco.',
'',
'Il parametro r₁ confronta l’area di pezzi consecutivi, anche fra due terne. Nella 1.22 varia da −0,1551 a −0,0866, coerente con i vincoli. Con il nuovo generatore nativo il massimo assoluto è 0,00226 arrotondato per eccesso. «Ripete» conta la stessa figura orientata del pezzo immediatamente precedente. «Doppia» conta le terne con almeno due figure orientate identiche.');
const phaseRows=cb=>MODES.flatMap(m=>stages.map(t=>cb(m,t,draws[old][m][t],draws[cur][m][t],draws[saved][m][t])));
table(['Livello · mossa · versione','1–3','4','≥ 5','Area media','Ripete','Doppia','r₁'],phaseRows((m,t,a,b)=>[a,b].map((d,i)=>[modes[m]+' · '+t+' · '+[old,cur][i],...d.tiers.map(n=>pct(n/1000002,2)),f(d.meanArea,3),pct(d.adjacentRepeat,2),pct(d.withinTrayDuplicates,2),f(d.areaLag1,5)])).flat());
add('### Verifica delle probabilità dichiarate',
'',
'Confronto χ² di Pearson tra osservati e attesi per i 45 orientamenti (44 gradi di libertà) e per le 9 coppie ordinate di classi di area (8 gradi di libertà, coppie consecutive non sovrapposte). Per le partite nuove il minimo p sui 18 controlli è circa 0,0723. La frequenza teorica delle ripetizioni esatte è la somma dei quadrati delle probabilità per orientamento. Il controllo sulle coppie non copre tutte le dipendenze possibili.');
table(['Livello · mossa','χ² forme','p forme','χ² coppie','p coppie','Ripete atteso','p forme con seme','p coppie con seme'],phaseRows((m,t,a,b,c)=>[modes[m]+' · '+t,f(b.chiSquare,2),f(b.shapeP,5),f(b.pairChiSquare,2),f(b.pairP,5),pct(b.expectedRepeat,2),f(c.shapeP,5),f(c.pairP,5)]));
const suspect=draws[saved].normal[153],rep=read('distribution-new-normal-seeded-rep1').phases[153];
add('Sulla sola serie con seme, a Normale alla mossa 153, le coppie hanno dato p = '+f(suspect.pairP,6)+'. È inferiore a 0,05, ma supera la soglia 0,05 / 18 nella famiglia di controlli con seme. Ho ripetuto le tre fasi di Normale su altri 3.000.006 pezzi con semi diversi. Per le stesse coppie a 153 mosse il nuovo p è '+f(rep.pairP,5)+'. Il segnale non si è ripetuto. Una replica da sola non esclude un problema più piccolo.',
'',
'### Percentuali per famiglia',
'',
'Ogni cella indica in percentuale la frequenza osservata nella 1.22, quella osservata nella 1.23 nativa e il valore teorico nella 1.23, in quest’ordine. Le tre colonne sono tre fasi distinte. I JSON di ciascuna serie includono anche i singoli orientamenti (hist ed expected) e le singole dimensioni (sizes).');
for(const m of MODES){
 add('#### '+modes[m]);
 table(['Famiglia','0 mosse','153 mosse','600 mosse'],families.map(id=>[id,...stages.map(t=>{
   const a=draws[old][m][t],b=draws[cur][m][t],exp=rotations(id).reduce((s,k)=>s+b.expected[k],0);
   return [(a.families[id]||0)/1000002,(b.families[id]||0)/1000002,exp].map(n=>f(n*100,3)).join(' / ');
 })]));
}
add('## Come ho calibrato e verificato il gioco',
'',
'Ho eseguito otto tornate di ricerca con il seme base 9288691 e un limite di 1.500 mosse. Le 348 configurazioni valutate comprendono ripetizioni e confronti fra curve. Le 472.050 partite di calibrazione restano separate dalle stime finali. Le prime prove hanno mostrato quanto la rimozione dell’aiuto riducesse la sopravvivenza. Ho quindi aumentato la quota di pezzi piccoli, variato separatamente il peso delle barre e degli angoli e conservato in Difficile più forme grandi e irregolari.');
const passes=Array.from({length:8},(_,i)=>read('calibration-'+(i+1)));
table(['Passaggio','Profili','Partite per agente e profilo','Partite','Mosse medie avanzato, min–max'],passes.map(({rounds,data},i)=>{const a=data.map(x=>x.metrics[2].moves);return[i+1,data.length,rounds,f(rounds*3*data.length,0),f(Math.min(...a))+'–'+f(Math.max(...a))]}));
add('Nell’ultima tornata il profilo linker con l’80% iniziale di piccoli superava 154 mosse circa per il tattico, contro 151 nella vecchia modalità Facile. Ho scelto il 78% per ottenere un incremento moderato della difficoltà per chi inizia. Per Normale il profilo finalNormal al 64% è un compromesso fra strategie. A parità di curva, il comportamento dipende anche dai pesi delle famiglie.');
table(['Profilo, passaggio 8','Piccoli / grandi iniziali','Casuale','Tattico','Avanzato'],passes[7].data.map(x=>[x.name,x.curve.start.map(s=>f(s)+'%').join(' / '),...x.metrics.map(q=>f(q.moves))]));
add('### Validazione separata',
'',
'Ho svolto 81.000 partite. Per ciascuno dei tre livelli e ciascuno dei tre agenti ho giocato 3.000 partite della 1.22, 3.000 della 1.23 con estrazioni native e 3.000 della 1.23 con seme. Il seme base delle prove ripetibili è 27377877. Nelle partite native la sequenza dei pezzi cambia a ogni esecuzione. Solo due partite della vecchia modalità Facile con l’agente avanzato raggiungono il limite di 3.600 mosse. Sono incluse fino a quel punto, con possibile lieve sottostima della coda superiore.',
'',
'- **Casuale** sceglie fra tutte le coppie legali di pezzo e posizione.',
'- **Tattico** sceglie la mossa con la migliore valutazione immediata di spazio, area e linee.',
'- **Avanzato** esamina una seconda mossa fra i pezzi rimasti per ciascuna delle quattro migliori mosse immediate. Non vede la terna successiva.',
'',
'Il simulatore usa direttamente la funzione di gioco per le mosse confermate e verifica a campione la corrispondenza fra previsione e griglia risultante. Non modella errori di trascinamento, tempi umani, apprendimento, abbandono o pianificazione più profonda. I rapporti fra versioni sono stime di questi tre stili di gioco.');
table(['Livello · agente','Mosse native','Mosse con seme','Punti nativi','Punti con seme'],across((m,k,a,b)=>{const c=results[saved][m][k];return[modes[m]+' · '+agents[k],f(b.moves.mean),f(c.moves.mean),f(b.score.mean),f(c.score.mean)]}));
add('### Riproduzione',
'',
'In una copia dei sorgenti, dalla radice con Node 24, questi comandi rifanno una parte delle prove e sovrascrivono i corrispondenti dati di lavoro. Ripetere per easy, normal e hard. Il confronto storico usa [il motore della versione precedente](tools/prisma/baseline-122.mjs). I parametri dei singoli passaggi e i dati completi si trovano in [tools/prisma](tools/prisma/).',
'',
'~~~text',
'node tools/prisma/distribution.mjs old easy',
'node tools/prisma/distribution.mjs new easy',
'node tools/prisma/distribution.mjs new easy 1000002 seeded',
'node tools/prisma/distribution.mjs new normal 1000002 seeded 1',
'node tools/prisma/bench.mjs old easy 3000 3600 all 27377877',
'node tools/prisma/bench.mjs new easy 3000 3600 all 27377877 native',
'node tools/prisma/bench.mjs new easy 3000 3600 all 27377877',
'node tools/prisma/calibrate.mjs 8 1300',
'node tools/prisma/report.mjs',
'~~~',
'',
'Il generatore del rapporto ricalcola le tabelle dai JSON. Le osservazioni e le scelte di calibrazione descrivono il campione archiviato con questa versione. Analisi e prove svolte con assistenza di intelligenza artificiale.');
writeFileSync(new URL('../../PRISMA-BILANCIAMENTO.md',import.meta.url),lines.join('\n')+'\n');
