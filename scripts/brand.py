"""Rebuild PlanCheck artwork with Python 3 and rsvg-convert. No fonts required."""
from pathlib import Path
import struct
import subprocess

DEST = Path(__file__).resolve().parents[1] / "public" / "brand"
INK, PAPER, SIGNAL = "#191918", "#F5F4EF", "#FF8853"
WORD = (DEST / "wordmark.svg").read_text().split(">", 1)[1].split("</svg>")[0]
GRID = [
    "............",
    "..#######...",
    "..########..",
    "..##....###.",
    "..##....###.",
    "..##....###.",
    "..########..",
    "..#######...",
    "..##........",
    "..##........",
    "..##........",
    "..##........",
]
SMALL = ["####.", "##..#", "##..#", "####.", "##...", "##..."]


def matrix(rows, mode="full"):
    result = []
    for y, row in enumerate(rows):
        dots = []
        for x, cell in enumerate(row):
            if cell == "." and mode in ("ink", "small"):
                continue
            if cell == "#":
                radius = 4.85 if mode == "small" else 4.65
                fade = ""
            else:
                radius = 2.55
                edge = min(x, y, 11-x, 11-y)
                fade = f' opacity="{[0.045, 0.12, 0.19][min(edge, 2)]}"'
            dots.append(f'<circle cx="{x*10+5}" cy="{y*10+5}" r="{radius}"{fade}/>')
        delay = f' style="animation-delay:{y*80}ms"' if mode == "scan" else ""
        result.append(f'<g{delay}>{"".join(dots)}</g>')
    return "\n".join(result)


def svg(body, width=120, height=120, color=INK):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
            f'fill="{color}" role="img" aria-label="PlanCheck">{body}</svg>\n')


def png(art, width):
    return subprocess.run(["rsvg-convert", "-w", str(width)], input=art.encode(),
                          stdout=subprocess.PIPE, check=True).stdout


def save(name, art, width=None):
    (DEST / f"{name}.svg").write_text(art)
    if width:
        (DEST / f"{name}.png").write_bytes(png(art, width))


mark = matrix(GRID)
small = '<g transform="translate(10 0) scale(2)">' + matrix(SMALL, "small") + '</g>'
for suffix, color in [("", INK), ("-signal", SIGNAL), ("-ink", "#000000")]:
    symbol = matrix(GRID, "ink") if suffix == "-ink" else mark
    if not suffix:
        symbol = f"<style>@media (prefers-color-scheme: dark) {{ svg {{ fill: {PAPER} }} }}</style>" + symbol
    save("mark" + suffix, svg(symbol, color=color), 960 if not suffix else None)
    label = f'<g transform="translate(132 0)">{WORD}</g>'
    save("lockup" + suffix, svg(symbol + label, 696, 122, color), 1392 if not suffix else None)
save("small", svg(small), 192)
save("stacked", svg(f'<g transform="translate(162 0) scale(2)">{mark}</g>'
                    f'<g transform="translate(0 256)">{WORD}</g>', 564, 362))
save("scan", svg("""<style>
@media (prefers-color-scheme: dark) { svg { fill: #F5F4EF } }
@media (prefers-reduced-motion: no-preference) {
  g { animation: scan 1.44s linear infinite }
  @keyframes scan { 0%, 24%, 100% { opacity: 1 } 12% { opacity: .25 } }
}
</style>""" + matrix(GRID, "scan")))

tile = f'<rect width="120" height="120" fill="{INK}"/>'
app = svg(tile + f'<g transform="translate(12 8) scale(.8)">{mark}</g>', color=SIGNAL)
save("app", app)
for size in [180, 192, 512]:
    name = "apple-touch-icon" if size == 180 else f"icon-{size}"
    (DEST / f"{name}.png").write_bytes(png(app, size))

# ICO entries use a dedicated 5 by 6 glyph to avoid subpixel ghost dots.
favicon = svg(tile + f'<g transform="translate(7.5 7.5) scale(.875)">{small}</g>', color=SIGNAL)
save("favicon", favicon)
sizes = [16, 32, 48]
offset = 6 + 16 * len(sizes)
header = struct.pack("<HHH", 0, 1, len(sizes))
data = b""
for size in sizes:
    image = png(favicon, size)
    header += struct.pack("<BBBBHHII", size, size, 0, 0, 1, 32, len(image), offset + len(data))
    data += image
(DEST / "favicon.ico").write_bytes(header + data)

# Place the cutaway at the right bleed. The drawing has its own coordinate system.
# The social card always uses graphite. Apply the SVG's dark rules unconditionally.
drawing = (DEST / "house.svg").read_text()
drawing = drawing.replace("@media (prefers-color-scheme: dark) {", "").replace("}\n</style>", "</style>")
drawing = drawing.replace("<svg ", '<svg x="505" y="0" width="855" height="630" ', 1)
sheet = f'<rect width="1200" height="630" fill="{INK}"/>'
sheet += drawing
sheet += f'<g transform="translate(65 257) scale(.69)">{mark}<g transform="translate(132 0)">{WORD}</g></g>'
sheet += f'<path d="M67 390H542" stroke="{SIGNAL}" stroke-width="3"/>'
(DEST / "social.png").write_bytes(png(svg(sheet, 1200, 630, PAPER), 1200))
