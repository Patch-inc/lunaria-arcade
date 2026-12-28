"""Rigenera il sito, il file HTML offline e la pagina degli ospiti Wi-Fi."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
from tools.risorse_web import PROJECT, ASSETS, prepara_sito

def main():
    out = PROJECT / "edizioni"
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as temp:
        stage = Path(temp)
        prepara_sito(stage / "dist")
        for name in ("Leggimi.txt", "SVILUPPO.md"):
            shutil.copyfile(PROJECT / "guide-web" / name, stage / name)
        (stage / "tools").mkdir()
        for name in ("edizioni.py", "offline.py", "portable.py", "sorgenti_portatili.py", "carte-sala.py", "sala-locale.py"):
            shutil.copyfile(PROJECT / "tools" / name, stage / "tools" / name)
        (stage / "tests").mkdir()
        for path in (PROJECT / "tests").glob("*.mjs"):
            source = path.read_text(encoding="utf-8").replace("../app/src/main/assets/www/", "../dist/")
            (stage / "tests" / path.name).write_bytes(source.encode("utf-8"))
        subprocess.run([sys.executable, str(stage / "tools/edizioni.py"), "--output", str(stage / "edizioni")],
                       check=True, env=dict(os.environ, PYTHONUTF8="1", PYTHONDONTWRITEBYTECODE="1"))
        with zipfile.ZipFile(stage / "edizioni/Lunaria-Arcade-portatile.zip") as archive:
            html = archive.read("Lunaria-Arcade.html")
        shutil.copytree(stage / "dist", out / "sito", dirs_exist_ok=True)
        for target in (out / "Lunaria-Arcade.html", ASSETS / "cards-guest.html"):
            with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as handle:
                handle.write(html)
                pending = Path(handle.name)
            pending.replace(target)
    print("Sito e file HTML in edizioni/. Aggiornata anche la pagina degli ospiti Android.")

if __name__ == "__main__":
    main()
