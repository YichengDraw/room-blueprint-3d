#!/usr/bin/env python3
"""Export the SVG drawing as an A3 vector PDF and a high-resolution PNG."""
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "downloads"
svg = (OUT / "blueprint.svg").read_text(encoding="utf-8")
svg = svg.replace('width="1800" height="1273"', 'width="420mm" height="297mm"', 1)
with tempfile.TemporaryDirectory(prefix="blueprint-") as tmp:
    source = Path(tmp) / "print.svg"
    source.write_text(svg, encoding="utf-8")
    subprocess.run(["inkscape", str(source), "--export-type=pdf",
                    "--export-filename=" + str(OUT / "blueprint.pdf")], check=True)
subprocess.run(["pdftoppm", "-scale-to", "2700", "-png", "-singlefile",
                str(OUT / "blueprint.pdf"), str(OUT / "blueprint")], check=True)
print("Created blueprint.pdf and blueprint.png")
