"""Recover the editable Lunaria project from its standalone HTML, without a network connection."""
import base64
import hashlib
import io
import json
import re
import tempfile
import zlib
from pathlib import Path, PurePosixPath
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

PACKAGE = re.compile(r'<script type="application/json" id="lunaria-package">(.*?)</script>',re.S)
ARCHIVE = 'Lunaria-Arcade-sorgenti.zip'


def package_content(html):
    match = PACKAGE.search(html)
    if not match:
        raise ValueError('Questa edizione HTML non contiene il pacchetto Lunaria.')
    data = json.loads(match[1])
    parts = {'css': data['css'].encode()}
    for name, (_, content) in data['assets'].items():
        parts['asset/'+name] = base64.b64decode(content, validate=True)
    for name, (_, content) in data['resources'].items():
        parts['data/'+name] = content.encode()
    for name, content in data['modules']:
        parts['module/'+name] = content.encode()
    for name, content in data['credits'].items():
        parts['credit/'+name] = content.encode()
    return parts


def archive_bytes(files):
    destination = io.BytesIO()
    with ZipFile(destination, 'w', compression=ZIP_DEFLATED) as archive:
        for name, data in sorted(files.items()):
            path = PurePosixPath(name)
            if path.is_absolute() or '..' in path.parts or '\\' in name:
                raise ValueError('Nome di file non valido.')
            entry = ZipInfo(name, date_time=(2020,1,1,0,0,0))
            entry.compress_type = ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)
    return destination.getvalue()


def restore_files(plan, parts):
    restored = {}
    for name, (key, changes, digest) in plan.items():
        data = parts[key] if key else b''
        if changes:
            lines = data.decode().splitlines(keepends=True)
            for begin, end, replacement in reversed(changes):
                lines[begin:end] = [replacement] if replacement else []
            data = ''.join(lines).encode()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError('Questa copia HTML non corrisponde ai sorgenti per '+name+'.')
        restored[name] = data
    return restored


def export_with(plan_data):
    here = Path(__file__).resolve().parent
    html = (here/'Lunaria-Arcade.html').read_text(encoding='utf-8')
    parts = package_content(html)
    plan = json.loads(zlib.decompress(base64.b85decode(plan_data)).decode())
    data = archive_bytes(restore_files(plan, parts))
    path = here/ARCHIVE
    suffix = 2
    while path.exists() and path.read_bytes() != data:
        path = here/('Lunaria-Arcade-sorgenti-'+str(suffix)+'.zip')
        suffix += 1
    if not path.exists():
        with tempfile.NamedTemporaryFile(dir=here,delete=False) as output:
            output.write(data)
            temp = Path(output.name)
        temp.replace(path)
    print('Sorgenti pronti:', path)
