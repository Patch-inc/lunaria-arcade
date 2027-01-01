"""Build the standalone Italian report. Requires Python-Markdown (pip install markdown)."""
from pathlib import Path
import base64, json, re, sys, markdown
root=Path(__file__).resolve().parents[1]
folder=root/'tools/prisma'
def file(path):
    return 'data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode('ascii')
def data(name):
    return json.loads((folder/(name+'.json')).read_text('utf8'))
def read(n):
    return (root/(n+'.md')).read_text('utf8')
modes=['easy','normal','hard']
decks=[]
for s in read('DISTRIBUZIONI').splitlines():
    if re.match(r'^\| \d+ \|',s) and len(s.split('|'))==12:
        decks.append([x.strip() for x in s.split('|')[1:-1]])
assert len(decks)==35
sims={}
for mode in modes:
    stats=[]
    for version in ['old','new']:
        run=data('bench-'+version+'-'+mode+('-native' if version=='new' else ''))
        shapes=data('distribution-'+version+'-'+mode)
        assert shapes['count']==1000002 and run['rounds']==3000
        stats.append({'agents':{k:{s:v[s] for s in ['moves','score','immediateLoss','dead']} for k,v in run['agents'].items()},
                    'phases':{t:{s:v[s] for s in ['tiers','meanArea','adjacentRepeat','areaLag1']} for t,v in shapes['phases'].items()}})
    sims[mode]=stats
docs={'AUDIT-CARTE':'Carte e multiplayer','DISTRIBUZIONI':'Tutti i mazzi','MANI':'Mani e combinazioni','PRISMA-BILANCIAMENTO':'Difficoltà e simulazioni','PRISMA-TOCCO':'Controlli e geometrie'}
def fixlink(m):
    href,txt=m.groups()
    if href.startswith('https://'):return m.group(0)
    if href.removesuffix('.md') in docs:return '<a href="#'+href[:-3]+'">'+txt+'</a>'
    return '<span title="Percorso nei sorgenti">'+txt+'</span>'
def doc(n):
    s=markdown.markdown(read(n),extensions=['tables','fenced_code','sane_lists'])
    s=re.sub('<a href="([^"]+)">(.*?)</a>',fixlink,s)
    s=s.replace('<table>', '<div class="scroll" tabindex="0" role="region" aria-label="Tabella scorrevole"><table>').replace('</table>', '</table></div>')
    return '<details id="'+n+'"><summary>'+docs[n]+'</summary><article>'+s+'</article><a class="up" href="#metodo">Torna ai rapporti ↑</a></details>'
s=(root/'tools/report-123.html.in').read_text('utf8')
for k,v in [('icon',file(root/'app/src/main/assets/www/art/icon-192.png')),('datasets',json.dumps([decks,sims],ensure_ascii=False)),('docs',''.join(doc(n) for n in docs))]+[(n,file(folder/'preview'/(n+'.png'))) for n in ['line','blocked','snap']]:
    s=s.replace('@@'+k+'@@',v)
assert '@@' not in s
dest=Path(sys.argv[1] if len(sys.argv)>1 else 'Lunaria-Arcade-1.23.0-rapporto.html')
dest.write_bytes(s.encode('utf8'))
print(dest,dest.stat().st_size)
