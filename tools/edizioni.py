"""Build reproducible source and portable editions with local source recovery."""
import argparse
import base64
import difflib
import hashlib
import json
import subprocess
import sys
import textwrap
import zlib
from pathlib import Path
from tempfile import NamedTemporaryFile

sys.dont_write_bytecode = True
from portable import Distribution
from sorgenti_portatili import ARCHIVE, archive_bytes, package_content, restore_files

PROJECT = Path(__file__).resolve().parents[1]
TOOLS = PROJECT/'tools'
DIST = PROJECT/'dist'


def write_atomic(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent,delete=False) as out:
        out.write(content)
        temp = Path(out.name)
    temp.replace(path)
    path.chmod(0o644)


def project_files():
    files = {}
    for item in DIST.rglob('*'):
        if item.is_file() and 'download' not in item.relative_to(DIST).parts and not item.name.startswith('qa-'):
            files[item.relative_to(PROJECT).as_posix()] = item.read_bytes()
    for name in ('Leggimi.txt','SVILUPPO.md','tools/edizioni.py','tools/portable.py',
                 'tools/offline.py','tools/sala-locale.py','tools/carte-sala.py','tools/sorgenti_portatili.py'):
        files[name] = (PROJECT/name).read_bytes()
    for item in (PROJECT/'tests').glob('*.mjs'):
        files[item.relative_to(PROJECT).as_posix()] = item.read_bytes()
    return files


def recovery_plan(files, parts):
    plan = {}
    for name, content in files.items():
        relative = name.partition('dist/')[2]
        candidates = [k+'/'+relative for k in ('asset','data','module','credit')]
        if relative.endswith('.css'):
            candidates.append('css')
        key = next((candidate for candidate in candidates if candidate in parts),'')
        base = parts.get(key,b'')
        edits = []
        if base != content:
            before = base.decode().splitlines(keepends=True)
            after = content.decode().splitlines(keepends=True)
            for tag,a,b,c,d in difflib.SequenceMatcher(None,before,after,autojunk=False).get_opcodes():
                if tag != 'equal':
                    edits.append((a,b,''.join(after[c:d])))
        plan[name] = (key,edits,hashlib.sha256(content).hexdigest())
    return plan


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=PROJECT/'edizioni')
    out = parser.parse_args().output.resolve()
    subprocess.run([sys.executable,str(TOOLS/'offline.py')],check=True)
    files = project_files()
    source = archive_bytes(files)
    write_atomic(DIST/'download'/ARCHIVE,source)
    html = Distribution(DIST).build()
    parts = package_content(html)
    plan = recovery_plan(files,parts)
    if restore_files(plan,parts) != files:
        raise ValueError('La verifica dei sorgenti ricostruiti non è riuscita.')
    meta = json.dumps(plan,separators=(',',':'),ensure_ascii=False).encode()
    encoded = base64.b85encode(zlib.compress(meta,9)).decode()
    quoted = '\n'.join('        b'+repr(chunk) for chunk in textwrap.wrap(encoded,96,break_on_hyphens=False))
    extractor = files['tools/sorgenti_portatili.py'].decode() + "\n\nif __name__ == '__main__':\n    export_with(\n" + quoted + "\n    )\n"
    portable = {'Lunaria-Arcade.html':html.encode(),'Esporta-sorgenti.py':extractor.encode(),
                'Leggimi.txt':files['Leggimi.txt'],'sala-locale.py':files['tools/sala-locale.py'],'carte-sala.py':files['tools/carte-sala.py']}
    write_atomic(out/'Lunaria-Arcade-portatile.zip',archive_bytes(portable))
    print(f'{len(files)} file modificabili, {len(source):,} byte. Sorgenti verificati. Edizione portatile in {out}.')


if __name__ == '__main__':
    main()
