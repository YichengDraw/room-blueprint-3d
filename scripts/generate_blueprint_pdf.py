#!/usr/bin/env python3
"""Export the SVG drawing as an A3 vector PDF and a high-resolution PNG."""
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "downloads"
svg = (OUT / "blueprint.svg").read_text(encoding="utf-8")
with tempfile.TemporaryDirectory(prefix="blueprint-") as temp:
    tmp = Path(temp)
    if shutil.which("inkscape") and shutil.which("pdftoppm"):
        source = tmp / "print.svg"
        source.write_text(svg.replace('width="1800" height="1273"', 'width="420mm" height="297mm"', 1), encoding="utf-8")
        subprocess.run(["inkscape", str(source), "--export-type=pdf", "--export-filename=" + str(OUT / "blueprint.pdf")], check=True)
        subprocess.run(["pdftoppm", "-scale-to", "2700", "-png", "-singlefile", str(OUT / "blueprint.pdf"), str(OUT / "blueprint")], check=True)
    else:
        chrome = shutil.which("google-chrome") or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        source = tmp / "print.html"
        source.write_text('<!doctype html><meta charset="utf-8"><style>@page{size:A3 landscape;margin:0}html,body{margin:0;padding:0;overflow:hidden;background:#fcfaf5}svg{display:block;width:1800px;height:1273px}@media print{svg{width:420mm;height:297mm}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>'+svg, encoding="utf-8")
        base = [chrome, "--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--user-data-dir="+str(tmp/"profile"), "--no-pdf-header-footer", "--hide-scrollbars"]
        subprocess.run(base+["--print-to-pdf="+str(OUT/"blueprint.pdf"),source.as_uri()],check=True)
        subprocess.run(base+["--window-size=1800,1273","--force-device-scale-factor=1.5","--screenshot="+str(OUT/"blueprint.png"),source.as_uri()],check=True)
print("Created blueprint.pdf and blueprint.png")
