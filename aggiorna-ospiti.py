"""Aggiorna la pagina che gli invitati ricevono quando si collegano al tavolo Wi-Fi."""
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
from tools.portable import Distribution
from tools.risorse_web import ASSETS, prepara_sito

if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        dist = Path(temp) / "dist"
        prepara_sito(dist)
        content = Distribution(dist).build().encode("utf-8")
    (ASSETS / "cards-guest.html").write_bytes(content)
