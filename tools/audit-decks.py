"""Analyse JSON results with scipy and produce a human-readable report in Italian."""
import json, math, sys
from pathlib import Path
from scipy.stats import chi2, norm
folder=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('deck-results')
data=sorted([json.loads(f.read_text('utf8')) for f in folder.glob('*.json')],key=lambda d:d['n'])
assert len(data)==35 and all(d['samples']>=1_000_000 for d in data)
pvalues=[]
def add(n,metric,p):
    assert math.isfinite(p) and 0<=p<=1
    pvalues.append([float(p),n,metric])
def two(z):return 2*norm.sf(abs(z))
parts=[]
for d in data:
    n,s=d['n'],d['samples']
    assert d['repeats']==0 and len(d['positions'])==len(d['cards'])==n
    df=(n-1)**2
    d['p']=chi2.sf(d['all'],df)
    add(n,'matrice',d['p'])
    for k in ('positions','cards'):
        for i,p in enumerate(chi2.sf(d[k],n-1)):
            add(n,k+' '+str(i),p)
    add(n,'distanza',chi2.sf(d['gaps'],n-2))
    add(n,'uguali',two((d['same']-(s-1))/math.sqrt(s-1)))
    add(n,'prima uguale',two((d['firstRepeat']-(s-1)/n)/math.sqrt((s-1)*(n-1)/n**2)))
    for i,r in enumerate(d['serial']):
        add(n,'lag 1 '+str(i),two(r*math.sqrt(s-1)))
    for row in d['seats']:
        assert sum(row['counts'])<=s
        add(n,'posti '+str(len(row['counts'])),chi2.sf(row['chi'],len(row['counts'])-1))
x=json.loads(Path(__file__).with_name('audit-exchange.json').read_text('utf8'))
add(40,'cambi Poker italiano',chi2.sf(x['chi'],x['df']))
pvalues.sort()
running=0.
for i,row in enumerate(pvalues):
    running=max(running,min(1.,row[0]*(len(pvalues)-i)));row.append(running)
assert len({(n,metric) for p,n,metric,adj in pvalues})==len(pvalues)
m=len(pvalues);flag=[r for r in pvalues if r[3]<.05]
nominal=sum(p<.05 for p,*_ in pvalues)
tot=sum(d['n']*d['samples'] for d in data)
lagmax=max((abs(r),d['n']) for d in data for r in d['serial'])
def it(v):return f'{v:,}'.replace(',','.')
print('tests',m,'nominal',nominal,'adjusted',len(flag),'lag max',lagmax,'first',pvalues[:2])
print('exchange',x['fromSixth'],x['chi'],chi2.sf(x['chi'],x['df']))
parts.append(f"""# Distribuzione delle carte in Lunaria Arcade 1.23.0

## Campione

Ho eseguito {it(sum(d['samples'] for d in data))} mescolamenti con il modulo di produzione in Node {data[0]['node']}, usando la sorgente nativa Web Crypto. Le 35 dimensioni coprono i mazzi incorporati, le combinazioni dei pacchetti, i temi e alcuni limiti delle importazioni personalizzate. Ogni dimensione ha un campione indipendente di almeno un milione di permutazioni. Una stessa dimensione può rappresentare più giochi perché una rietichettatura fissa degli ID fisici lascia invariata la distribuzione. Le mani specifiche dei giochi sono esaminate a parte in [MANI.md](MANI.md).

Ho verificato {it(tot)} posizioni singolarmente. Nessun ID mancante, fuori intervallo o duplicato nella stessa permutazione. Nessuna coppia di mazzi consecutivi interamente identici. Correlazione massima in valore assoluto sui tre indicatori a ritardo uno pari a {lagmax[0]:.6f} (mazzo da {lagmax[1]}).

## Come leggere i risultati

- **Posizioni.** Per ciascuna dimensione controllo l’intera matrice posizione × ID. Ogni riga e colonna somma al numero di mescolamenti. Per una permutazione uniforme la covarianza sul sottospazio a margini fissi ha autovalore 1/(n−1). Correggo quindi la statistica di Pearson moltiplicandola per (n−1)/n e uso (n−1)² gradi di libertà. Verifico anche ogni riga e ogni colonna separatamente con n−1 gradi di libertà. La colonna min–max riporta gli estremi osservati sulle n² celle. La colonna atteso è il numero medio teorico di occorrenze per cella.
- **Dipendenza.** Verifico anche la distanza modulare fra le prime due carte (n−1 esiti), i tre coefficienti di Pearson tra mescolamenti consecutivi (prima carta, posizione della carta 0, carta centrale), il numero di volte in cui si ripete la prima carta e i punti fissi tra permutazioni adiacenti. Le coincidenze fra tutte le posizioni hanno media e varianza teoriche pari a uno per coppia. Uso approssimazioni normali bilaterali per ritardo e coincidenze. Gli ID sono etichette numeriche arbitrarie.
- **Posti.** Seguo la carta 0 distribuendo a giro per 2, 4 e 8 posti, limitatamente ai giri completi. Calcolo un χ² con k−1 gradi di libertà. È una prova dell’ordine del mazzo, distinta dalle regole speciali e dai limiti dei tavoli reali. La tabella riporta il p minore dei tre.
- **Decisione.** Test χ² di coda superiore, asintotici. Soglia complessiva 0,05 con correzione di Holm su {it(m)} test, incluso il controllo separato sui cambi. {it(nominal)} p grezzi sotto 0,05. Dopo correzione restano {len(flag)} segnali. Il p corretto minimo è {pvalues[0][3]:.6g}. Un p elevato non dimostra l’uniformità perfetta. I test possono non cogliere dipendenze più complesse o bias molto piccoli.

| n | Impiego | Atteso | Min–max | χ² globale | gdl | p grezzo | max ∣r₁∣ | p posti min | Coincidenze per coppia |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|""")
for d in data:
    n=d['n'];s=d['samples']
    seats=min(chi2.sf(r['chi'],len(r['counts'])-1) for r in d['seats'])
    parts.append(f"| {n} | {d['label']} | {s/n:.1f} | {d['min']}–{d['max']} | {d['all']:.2f} | {(n-1)**2} | {d['p']:.5g} | {max(map(abs,d['serial'])):.6f} | {seats:.5g} | {d['same']/(s-1):.6f} |")
parts.append(f"""
## I dieci valori p grezzi più bassi

Gli indici partono da zero, dalla prima carta estratta. Anche i risultati sotto soglia grezza restano nel campione.

| n | Controllo | p grezzo | p corretto |
|---:|---|---:|---:|""")
for p,n,k,a in pvalues[:max(10,len(flag))]:
    parts.append(f'| {n} | {k} | {p:.7g} | {a:.7g} |')
parts.append(f"""
## Cambi nel Poker italiano

Con sei giocatori, 40 carte, 30 già distribuite e cambi di 3, 3, 3, 1, 1, 1 carte, le prime dieci sostituzioni esauriscono il mazzo coperto. Ne restano due da assegnare al quinto e al sesto posto. I dodici scarti sono già stati dichiarati. Le coppie ordinate consentite sono 11 × 11 − 10 = 111, escluse le restituzioni al proprietario e l’uso della stessa carta due volte.

Prima della modifica il quinto giocatore non poteva ricevere lo scarto del sesto in questo scenario. Il riciclo avveniva prima di inserirlo nel gruppo degli scarti. Ora tutti gli scarti partecipano al sorteggio e si rigetta l’intera assegnazione se riporta una carta al proprietario. Ogni sequenza ammissibile ha lo stesso numero di completamenti.

Su {it(x['samples'])} cambi simulati, il quinto ha ricevuto lo scarto del sesto {it(x['fromSixth'])} volte, contro {x['expected']:.1f} attese (11/111). Per tutte le 111 coppie χ² = {x['chi']:.3f}, 110 gdl, p = {chi2.sf(x['chi'],110):.6f}. Nessuna violazione del vincolo, perdita o duplicazione. La fase di cambio è avviata direttamente per isolare il fenomeno dal comportamento dei giocatori.

## Riproduzione

Nei sorgenti, dalla cartella principale con Node 22 o successivo e Python con SciPy disponibile, esegui in ordine i seguenti comandi.

```text
node tools/audit-decks.mjs
node tools/audit-exchange.mjs
python tools/audit-decks.py
```

I file in `tools/deck-results/` conservano le statistiche per posizione, carta, posti, correlazioni e coincidenze. I conteggi dei cambi sono in `tools/audit-exchange.json`. Le permutazioni intere e i valori casuali non sono archiviati. Le repliche con il generatore nativo producono naturalmente valori diversi.

I campioni rappresentano le dimensioni elencate. Mazzi personalizzati di lunghezza arbitraria e ricicli intermedi utilizzano lo stesso algoritmo. Non sono state provate tutte le possibili lunghezze o tutte le sequenze di mosse. Per i mazzi multipli sono identificabili più copie della stessa faccia, ciascuna con il proprio indice nella permutazione. Si vedano il [test χ²](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35f.htm) e l’[autocorrelazione](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35c.htm) nel manuale NIST.
""")
Path(__file__).parent.parent.joinpath('DISTRIBUZIONI.md').write_text('\n'.join(parts),encoding='utf8')
