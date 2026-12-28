"""Crea i file del sito partendo dalle risorse comuni del progetto Android."""
from pathlib import Path
import shutil

PROJECT = Path(__file__).resolve().parents[1]
ASSETS = PROJECT / "app/src/main/assets"
SHELL = '  <script src="./android-shell.js"></script>\n'
BROWSER_FLAG = 'const browserEdition = !globalThis.LunariaPortable && !globalThis.LunariaAndroid;\n'

def prepara_sito(dest):
    shutil.copytree(ASSETS / "www", dest, ignore=shutil.ignore_patterns("android-shell.js"))
    html = dest / "index.html"
    html.write_bytes(html.read_text(encoding="utf-8").replace(SHELL, "").encode("utf-8"))
    app = dest / "app.mjs"
    script = app.read_text(encoding="utf-8").replace(BROWSER_FLAG, "")
    app.write_bytes(script.replace("browserEdition", "!globalThis.LunariaPortable").encode("utf-8"))
