#!/usr/bin/env python3
"""
Custom SVG icon generator for Ashish Jadhav's portfolio.
Generates developer-focused icons in a neobrutalist style:
- Thick strokes, geometric shapes, monochrome with accent color
- Pure Python string generation (no external deps)
- Outputs individual .svg files plus a sprite sheet
"""

import os
import html

ICON_DIR = "static/icons"
ACCENT = "#2563eb"   # electric blue
STROKE = "#e5e7eb"   # off-white
BG = "#0a0a0a"       # near-black

os.makedirs(ICON_DIR, exist_ok=True)


def svg_template(viewbox, paths, width=32, height=32, stroke=STROKE, stroke_width=4):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {viewbox} {viewbox}" fill="none" stroke="{stroke}" stroke-width="{stroke_width}" stroke-linecap="round" stroke-linejoin="round">{paths}</svg>'''


# ── Hardware: CPU/chip icon ──
hardware = svg_template(
    24,
    '<rect x="3" y="3" width="18" height="18" rx="2" stroke-width="4" />'
    '<circle cx="6" cy="6" r="1.5" fill="' + ACCENT + '" />'
    '<circle cx="18" cy="6" r="1.5" fill="' + ACCENT + '" />'
    '<circle cx="6" cy="18" r="1.5" fill="' + ACCENT + '" />'
    '<circle cx="18" cy="18" r="1.5" fill="' + ACCENT + '" />'
    '<path d="M12 3v4M12 17v4M3 12h4M17 12h4" stroke-width="3" />'
    '<path d="M6 10h12M10 6v12" stroke-width="2" stroke-opacity="0.5" />',
)

# ── MLOps: gear with neural nodes ──
mlops = svg_template(
    24,
    '<circle cx="12" cy="12" r="6" stroke-width="4" />'
    '<circle cx="8" cy="8" r="1" fill="' + ACCENT + '" />'
    '<circle cx="16" cy="8" r="1" fill="' + ACCENT + '" />'
    '<circle cx="12" cy="16" r="1" fill="' + ACCENT + '" />'
    '<line x1="8" y1="8" x2="12" y2="12" stroke="' + ACCENT + '" stroke-width="2" />'
    '<line x1="16" y1="8" x2="12" y2="12" stroke="' + ACCENT + '" stroke-width="2" />'
    '<line x1="12" y1="16" x2="12" y2="12" stroke="' + ACCENT + '" stroke-width="2" />'
    '<path d="M12 2a10 10 0 0 0-7.07 2.93M12 22a10 10 0 0 0 7.07-2.93M2 12h2M20 12h2" stroke-width="3" stroke-opacity="0.5" />',
)

# ── Python: snake logo stylized ──
python_icon = svg_template(
    24,
    '<path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2Z" fill="' + ACCENT + '" />'
    '<circle cx="12" cy="12" r="2" fill="none" stroke="' + STROKE + '" stroke-width="3" />'
    '<circle cx="12" cy="12" r="0.5" fill="' + STROKE + '" />',
)

# ── Web: browser window ──
web = svg_template(
    24,
    '<rect x="2" y="2" width="20" height="14" rx="2" stroke-width="4" />'
    '<line x1="8" y1="6" x2="8" y2="6.01" stroke-width="3" />'
    '<line x1="12" y1="6" x2="12" y2="6.01" stroke-width="3" />'
    '<line x1="16" y1="6" x2="16" y2="6.01" stroke-width="3" />'
    '<path d="M4 10h16v6H4z" fill="none" stroke-width="3" />',
)

# ── Crypto: Bitcoin ₿ ──
crypto = svg_template(
    24,
    '<path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2Z" fill="' + ACCENT + '" />'
    '<path d="M8 12h8" stroke="none" fill="#0a0a0a" stroke-width="3" />'
    '<path d="M8 15h8" stroke="none" fill="#0a0a0a" stroke-width="3" />'
    '<path d="M8 9h8" stroke="none" fill="#0a0a0a" stroke-width="3" />',
)

# ── Video: play button ──
video = svg_template(
    24,
    '<rect x="2" y="2" width="20" height="20" rx="2" stroke-width="4" />'
    '<polygon points="8,6 18,12 8,18" fill="' + ACCENT + '" />',
)

# ── DevSearch: magnifying glass ──
search = svg_template(
    24,
    '<circle cx="10" cy="10" r="5" stroke-width="4" />'
    '<line x1="15" y1="15" x2="19.5" y2="19.5" stroke-width="4" />'
    '<rect x="2" y="2" width="20" height="20" rx="2" fill="none" stroke-width="2" stroke-opacity="0.3" />',
)

# ── Wallet: credit card/wallet ──
wallet = svg_template(
    24,
    '<rect x="1" y="4" width="22" height="16" rx="2" stroke-width="4" />'
    '<line x1="1" y1="10" x2="23" y2="10" stroke-width="2" stroke-opacity="0.5" />'
    '<circle cx="7" cy="8" r="1.5" fill="' + ACCENT + '" />'
    '<circle cx="12" cy="8" r="1.5" fill="' + ACCENT + '" />'
    '<circle cx="17" cy="8" r="1.5" fill="' + ACCENT + '" />',
)

# ── Agent/robot ──
agent = svg_template(
    24,
    '<rect x="7" y="4" width="10" height="6" rx="1" stroke-width="4" />'
    '<circle cx="10" cy="6" r="1.5" fill="' + ACCENT + '" />'
    '<circle cx="14" cy="6" r="1.5" fill="' + ACCENT + '" />'
    '<rect x="7" y="10" width="10" height="10" rx="3" stroke-width="4" />'
    '<line x1="10" y1="14" x2="10" y2="14" stroke-width="3" fill="' + ACCENT + '" />'
    '<line x1="14" y1="14" x2="14" y2="14" stroke-width="3" fill="' + ACCENT + '" />',
)

# ── Scissors (clipping) ──
scissors = svg_template(
    24,
    '<circle cx="6" cy="6" r="3" stroke-width="4" />'
    '<circle cx="18" cy="6" r="3" stroke-width="4" />'
    '<line x1="6" y1="9" x2="6" y2="17" stroke-width="4" />'
    '<line x1="18" y1="9" x2="18" y2="17" stroke-width="4" />'
    '<path d="M6 17L8 21M18 17L16 21" stroke-width="4" stroke-linecap="round" />',
)

# ── Chart (funding arb) ──
chart = svg_template(
    24,
    '<line x1="4" y1="20" x2="20" y2="20" stroke-width="2" stroke-opacity="0.3" />'
    '<line x1="20" y1="20" x2="20" y2="4" stroke-width="2" stroke-opacity="0.3" />'
    '<polyline points="6,14 10,10 15,18 19,6" fill="none" stroke="' + ACCENT + '" stroke-width="4" stroke-linecap="round" />',
)

# ── Save all icons ──
ICONS = {
    "hardware": hardware,
    "mlops": mlops,
    "python": python_icon,
    "web": web,
    "crypto": crypto,
    "video": video,
    "search": search,
    "wallet": wallet,
    "agent": agent,
    "scissors": scissors,
    "chart": chart,
}

for name, content in ICONS.items():
    path = os.path.join(ICON_DIR, f"{name}.svg")
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)
    print(f"Wrote {path} ({len(content)} bytes)")

# ── Sprite sheet ──
sprite = '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden;">\n'
for name, content in ICONS.items():
    # Extract inner paths from svg_template output
    inner = content.split('>', 1)[1].rsplit('<', 1)[0]
    sprite += f'  <symbol id="icon-{name}" viewBox="0 0 24 24">{inner}</symbol>\n'
sprite += '</svg>'

with open(os.path.join(ICON_DIR, "sprite.svg"), "w", encoding="utf-8") as f:
    f.write(sprite)
print(f"Wrote sprite.svg ({len(sprite)} bytes)")
print("\nDone. Generated", len(ICONS), "custom SVG icons.")
