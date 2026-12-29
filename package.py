"""Packs the game into one offline page. The game itself opens straight from index.html."""

import argparse
from base64 import b64encode
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
MIME = {".woff2": "font/woff2", ".mp3": "audio/mpeg"}
LICENSES = ["fonts/shrikhand-LICENSE.txt", "fonts/barlow-semi-condensed-LICENSE.txt", "peerjs-LICENSE.txt"]


def uri(name):
    file = ROOT / name
    return f"data:{MIME[file.suffix]};base64,{b64encode(file.read_bytes()).decode('ascii')}"


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def package(out):
    html = read("index.html")
    css = re.sub(r"url\(([^)]+)\)", lambda m: f"url({uri(m[1])})", read("style.css"))
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{css}</style>")
    html = re.sub(r'(<script id="voices"[^>]*>)(.*?)(</script>)',
                  lambda m: m[1] + json.dumps({k: uri(v) for k, v in json.loads(m[2]).items()}) + m[3], html)
    tag = re.compile(r'<script defer src="([^"]+)"></script>\n')
    code = "".join(f"<script>\n{read(name)}</script>\n" for name in tag.findall(html))
    notes = escape("\n\n".join(read(name) for name in LICENSES))
    html = tag.sub("", html).replace("</body>", f'<template id="licenses">{notes}</template>\n{code}</body>')
    out.mkdir(parents=True, exist_ok=True)
    file = out / "Jumper.html"
    file.write_text(html, encoding="utf-8")
    print(f"{file}  {file.stat().st_size / 1_048_576:.1f} MiB")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT)
    package(parser.parse_args().output)
