#!/usr/bin/env python3
"""Riepiloga i tempi di Nearby da logcat, un file per client e per prova."""
import argparse
import csv
from math import ceil
from pathlib import Path
import re
import sys


# Android logcat -v threadtime o -v brief. Accetta solo il tag e le metriche
# previste. Non copia messaggi o identificativi di processo nel CSV.
METRICS = ("join", "move", "sync", "move_ack", "reconnected")
LINE = re.compile(
    r"(?:^|\s)(?:D/|D\s+)LunariaNearby(?:\(\s*\d+\))?\s*:\s*"
    r"(?:rpc=(join|move|sync) rtt_ms=|(move_ack|reconnected) ms=)(\d{1,10})\s*$"
)


def read_samples(path):
    samples = {key: [] for key in METRICS}
    with path.open(encoding="utf-8", errors="replace") as stream:
        for line in stream:
            match = LINE.search(line)
            if match:
                key = match[1] or match[2]
                samples[key].append(int(match[3]))
    return samples


def summary(samples):
    if not samples:
        return 0, "", "", ""
    ordered = sorted(samples)
    n = len(ordered)
    return n, ordered[ceil(n * .50) - 1], ordered[ceil(n * .95) - 1], ordered[-1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", nargs="+", type=Path, help="File da adb logcat -v threadtime")
    args = parser.parse_args()
    if len({path.stem for path in args.log}) != len(args.log):
        parser.error("Dai a ogni file un nome distinto per identificare client e prova.")
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(("dispositivo", "metrica", "campioni", "p50_ms", "p95_ms", "max_ms"))
    status = 0
    for path in args.log:
        try:
            samples = read_samples(path)
        except OSError as exc:
            print(f"{path.name} — {exc.strerror}", file=sys.stderr)
            status = 1
            continue
        if not any(samples.values()):
            print(f"{path.name} — nessuna misura LunariaNearby riconosciuta.", file=sys.stderr)
            status = 1
        for key in METRICS:
            out.writerow((path.stem, key, *summary(samples[key])))
    return status


if __name__ == "__main__":
    sys.exit(main())
