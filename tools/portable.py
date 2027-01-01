#!/usr/bin/env python3
"""Build a self-contained browser edition of Lunaria Arcade from its static distribution."""

import argparse
import base64
import json
import mimetypes
import posixpath
import re
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

JS_QUOTED = r"""(?P<q>["'])(?P<path>[^"'\r\n]+)(?P=q)"""
IMPORT = re.compile(r"(?P<prefix>\bfrom\s*|\bimport\s*(?:\(\s*)?)" + JS_QUOTED)
META_URL = re.compile(r"\bnew\s+URL\(\s*" + JS_QUOTED + r"\s*,\s*import\.meta\.url\s*\)")
WORKER = re.compile(r"(?P<prefix>\bnew\s+Worker\(\s*)" + JS_QUOTED)
FETCH = re.compile(r"\bfetch\(\s*" + JS_QUOTED + r"(?=\s*[,\)])")
REGISTER = re.compile(r"\bnavigator\.serviceWorker\.register\s*\(")
CSS_URL = re.compile(r"""url\(\s*(?P<q>["']?)(?P<path>[^)"'\r\n]+?)(?P=q)\s*\)""", re.I)
ASSET_ATTR = re.compile(r"""(?<![\w-])(?P<name>src|href)=(?P<q>["'])(?:\./)?(?P<folder>art/|fonts/)""",re.I)
FILE_ATTR = re.compile(r"""(?<![\w-])(?P<name>src|href)=(?P<q>["'])(?P<path>(?:\./)?[\w./-]+\.(?:txt|json))(?P=q)""",re.I)
LINK = re.compile(r"<link\b[^>]*>", re.I)
MODULE_TAG = re.compile(r"<script\b(?=[^>]*\btype=[\"']module[\"'])(?=[^>]*\bsrc=[\"'](?P<path>[^\"']+)[\"'])[^>]*>\s*</script\s*>",re.I)
MARKER = "@@lunaria:module:"

BOOT = r"""
(() => {
  'use strict';
  const node = document.getElementById('lunaria-package');
  const pack = JSON.parse(node.textContent);
  node.remove();

  const assets = new Map();
  function assetURL(name) {
    if (!assets.has(name)) {
      const item = pack.assets[name];
      if (!item) throw new Error('Missing asset: ' + name);
      // Avoid materialising a JS array of every byte in a soundtrack.
      let bytes;
      if (typeof Uint8Array.fromBase64 === 'function') {
        bytes = Uint8Array.fromBase64(item[1]);
      } else {
        const bin = atob(item[1]);
        bytes = new Uint8Array(bin.length);
        for (let i=0; i<bin.length; i++) bytes[i] = bin.charCodeAt(i);
      }
      assets.set(name, URL.createObjectURL(new Blob([bytes], {type:item[0]})));
      delete pack.assets[name]; // Subsequent visits reuse the same Blob URL.
    }
    return assets.get(name);
  }
  function hydrate(node) {
    if (node.nodeType !== 1) return;
    for (const el of [node, ...node.querySelectorAll('[data-lunaria-src],[data-lunaria-href]')]) {
      for (const key of ['src','href']) {
        const attribute = 'data-lunaria-' + key;
        const name = el.getAttribute(attribute);
        if (!name) continue;
        el.removeAttribute(attribute);
        el.setAttribute(key, assetURL(name));
      }
    }
  }
  new MutationObserver(records => {
    for (const record of records) for (const child of record.addedNodes) hydrate(child);
  }).observe(document.documentElement, {childList:true,subtree:true});
  hydrate(document.documentElement);

  const resource = key => {
    if (!(key in pack.resources)) return Promise.resolve(new Response(null,{status:404}));
    const [mime, contents] = pack.resources[key];
    return Promise.resolve(new Response(contents, {headers:{'Content-Type':mime + ';charset=utf-8'}}));
  };
  globalThis.LunariaPortable = Object.freeze({
    response:resource,
    register:() => Promise.resolve(null),
    assetURL
  });

  const sheet = document.createElement('style');
  sheet.textContent = pack.css.replace(/@@lunaria:asset:([^@]+)@@/g, (_, key) => assetURL(key));
  document.head.append(sheet);

  const sources = new Map();
  for (const [key, source] of pack.modules) {
    const body = source.replace(/@@lunaria:module:([^@]+)@@/g, (_, dep) => {
      if (!sources.has(dep)) throw new Error('Unresolved module: '+dep);
      return sources.get(dep);
    });
    sources.set(key, URL.createObjectURL(new Blob([body],{type:'text/javascript'})));
  }
  const entry = document.createElement('script');
  entry.type = 'module';
  entry.src = sources.get(pack.entry);
  document.body.append(entry);
})();
"""


def inline_json(value):
    # Android content providers sometimes open local HTML with a legacy character set.
    # Keep embedded code, translations and dictionary entries identical under either decoding.
    return json.dumps(value, ensure_ascii=True, separators=(',', ':')).replace('<', r'\u003c')


class Distribution:
    def __init__(self, directory):
        self.directory = directory.resolve()
        self.assets = {}
        self.resources = {}
        self.modules = {}
        self.parents = []
        self.styles = []

    @staticmethod
    def relative(owner, ref):
        parts = urlsplit(ref)
        if parts.scheme or parts.netloc or ref.startswith(('/', '#')):
            raise ValueError(f'Expected a local relative path in {owner}: {ref!r}')
        path = posixpath.normpath(posixpath.join(posixpath.dirname(owner), parts.path))
        if path == '..' or path.startswith('../'):
            raise ValueError(f'Path escapes the distribution: {ref!r}')
        return path

    def asset(self, path):
        if path not in self.assets:
            # Keep audio Blob types stable even when local MIME associations differ.
            mime = {'mp3':'audio/mpeg', 'wav':'audio/wav'}.get(path.rsplit('.',1)[-1].lower())
            mime = mime or mimetypes.guess_type(path)[0] or 'application/octet-stream'
            data = (self.directory / path).read_bytes()
            self.assets[path] = [mime, base64.b64encode(data).decode('ascii')]
        return path

    def resource(self, path):
        if path not in self.resources:
            self.resources[path] = [mimetypes.guess_type(path)[0] or 'text/plain',
                                    (self.directory / path).read_text(encoding='utf-8')]
        return path

    def image_attributes(self, source):
        # This also preserves HTML built from concatenation, e.g. src="./art/'+name+'.webp".
        # Image elements acquire their local Blob URLs on insertion into the document.
        source = ASSET_ATTR.sub(lambda m: 'data-lunaria-'+m['name']+'='+m['q']+m['folder'],source)

        def text_link(match):
            path = self.relative('index.html', match['path'])
            self.asset(path)
            return f'data-lunaria-{match["name"]}={match["q"]}{path}{match["q"]}'
        return FILE_ATTR.sub(text_link, source)

    def css(self, path):
        css = (self.directory / path).read_text(encoding='utf-8')

        def substitute(match):
            url = match['path'].strip()
            if url.startswith(('data:', '#')):
                return match[0]
            name = self.asset(self.relative(path, url))
            return f'url("@@lunaria:asset:{name}@@")'
        return CSS_URL.sub(substitute, css)

    def module(self, path):
        if path in self.modules:
            return path
        if path in self.parents:
            raise ValueError('Circular ES imports in the portable edition: ' + ' → '.join(self.parents + [path]))
        self.parents.append(path)
        source = (self.directory / path).read_text(encoding='utf-8')

        def module_token(ref):
            name = self.relative(path, ref)
            if not name.endswith(('.mjs','.js')):
                raise ValueError(f'Unknown module type imported by {path}: {ref}')
            self.module(name)
            return f'{MARKER}{name}@@'

        def static_import(match):
            if not match['path'].startswith('.'):
                return match[0]
            return f'{match["prefix"]}{match["q"]}{module_token(match["path"])}{match["q"]}'

        def meta_url(match):
            ref = match['path']
            if not ref.startswith('.'):
                return match[0]
            if ref.endswith(('.mjs', '.js')):
                return f'new URL("{module_token(ref)}")'
            name = self.asset(self.relative(path,ref))
            return f'new URL(globalThis.LunariaPortable.assetURL({json.dumps(name)}))'

        def fetch(match):
            if not match['path'].startswith('.'):
                return match[0]
            name = self.resource(self.relative(path,match['path']))
            return 'globalThis.LunariaPortable.response('+json.dumps(name)

        source = IMPORT.sub(static_import,source)
        source = META_URL.sub(meta_url,source)
        source = WORKER.sub(static_import,source)
        source = FETCH.sub(fetch,source)
        source = REGISTER.sub('globalThis.LunariaPortable.register(',source)
        source = self.image_attributes(source)
        self.parents.pop()
        self.modules[path] = source
        return path

    def build(self):
        html = (self.directory / 'index.html').read_text(encoding='utf-8')
        # Standalone browsing uses the PWA on its HTTPS origin; the portable file runs inline.
        def link(match):
            tag = match[0]
            if re.search(r"""\brel=["']manifest["']""",tag,re.I):
                return ''
            if re.search(r"""\brel=["']stylesheet["']""",tag,re.I):
                ref = re.search(r"""\bhref=["']([^"']+)["']""",tag,re.I)
                self.styles.append(self.css(self.relative('index.html',ref[1])))
                return ''
            return tag

        module = MODULE_TAG.search(html)
        if not module or len(MODULE_TAG.findall(html)) != 1:
            raise ValueError('Expected exactly one ES module entry in index.html')
        entry = self.module(self.relative('index.html',module['path']))
        html = MODULE_TAG.sub('',html)
        html = LINK.sub(link,html)
        # The app creates certain artwork paths at runtime from names selected by the launcher.
        for folder in ('art','fonts'):
            for item in sorted((self.directory / folder).rglob('*')):
                if item.is_file():
                    self.asset(item.relative_to(self.directory).as_posix())
        html = self.image_attributes(html)
        licenses = {}
        for item in sorted(self.directory.rglob('*')):
            if not item.is_file():
                continue
            logical = item.relative_to(self.directory)
            if logical.parts[0] == 'legal' or any(s in item.name.lower() for s in ('credit','license','licence','notice','copying')):
                if item.suffix.lower() in {'.md','.txt','.html',''}:
                    licenses[logical.as_posix()] = item.read_text(encoding='utf-8')
        package = {'assets':self.assets, 'resources':self.resources, 'modules':list(self.modules.items()),
                   'css':'\n'.join(self.styles), 'entry':entry, 'credits':licenses}
        help_text = ('<noscript><p lang="it">Apri questo file HTML in un browser con JavaScript attivo per giocare.</p>'
                     '<p lang="en">Open this HTML file in a browser with JavaScript enabled to play.</p></noscript>')
        content = help_text+'<script type="application/json" id="lunaria-package">'+inline_json(package)+'</script>\n<script>'+BOOT+'</script>\n'
        if '</body>' not in html:
            raise ValueError('Missing closing body')
        return html.replace('</body>',content+'</body>',1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dist_dir', type=Path)
    parser.add_argument('output_html', type=Path)
    opts = parser.parse_args()
    if opts.output_html.suffix.lower() not in {'.html','.htm'}:
        parser.error('output_html must be an HTML file')
    dist = Distribution(opts.dist_dir)
    html = dist.build()
    dest = opts.output_html.resolve()
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile('w',encoding='utf-8',dir=dest.parent,delete=False) as out:
        out.write(html)
        temp_path = Path(out.name)
    temp_path.replace(dest)
    print(f'{dest.name}: {dest.stat().st_size:,} bytes, {len(dist.modules)} modules, '
          f'{len(dist.assets)} assets, {len(dist.resources)} data files')


if __name__ == '__main__':
    main()
