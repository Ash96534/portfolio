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


def svg_template(viewbox, paths, width=32, height=32):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {viewbox} {viewbox}" fill="none" stroke="{STROKE}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">{paths}</svg>'''


# ── Hardware: CPU/chip icon ──
hardware = svg_template(
    24,
    '<rect x="3" y="3" width="18" height="18" rx="2" />'
    '<circle cx="6" cy="6" r="1" />'
    '<circle cx="18" cy="6" r="1" />'
    '<circle cx="6" cy="18" r="1" />'
    '<circle cx="18" cy="18" r="1" />'
    '<path d="M12 3v2M12 19v2M3 12h2M19 12h2" />',
)

# ── MLOps: gear with neural nodes ──
mlops = svg_template(
    24,
    '<circle cx="12" cy="12" r="5" />'
    '<path d="M12 2a10 10 0 0 0-7.07 2.93L11 5.41M12 22a10 10 0 0 0 7.07-2.93L13 18.59M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />'
    '<circle cx="8" cy="8" r="0.8" fill="#2563eb" />'
    '<circle cx="16" cy="8" r="0.8" fill="#2563eb" />'
    '<circle cx="12" cy="16" r="0.8" fill="#2563eb" />'
    '<line x1="8" y1="8" x2="12" y2="12" stroke="#2563eb" stroke-width="1.5" />'
    '<line x1="16" y1="8" x2="12" y2="12" stroke="#2563eb" stroke-width="1.5" />'
    '<line x1="12" y1="16" x2="12" y2="12" stroke="#2563eb" stroke-width="1.5" />',
)

# ── Python: snake logo stylized ──
python_icon = svg_template(
    24,
    '<path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2Z" fill="#2563eb" />'
    '<path d="M6 12c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke="none" fill="#0a0a0a" />'
    '<circle cx="12" cy="12" r="1" fill="#e5e7eb" />',
)

# ── Web: browser window ──
web = svg_template(
    24,
    '<rect x="2" y="2" width="20" height="14" rx="2" />'
    '<line x1="8" y1="6" x2="8" y2="6.01" />'
    '<line x1="12" y1="6" x2="12" y2="6.01" />'
    '<line x1="16" y1="6" x2="16" y2="6.01" />'
    '<path d="M4 10h16v6H4z" />',
)

# ── Crypto: Bitcoin ₿ ──
crypto = svg_template(
    24,
    '<path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2Z" fill="#2563eb" />'
    '<path d="M8 12h8" stroke="#0a0a0a" stroke-width="2.5" stroke-linecap="butt" />'
    '<path d="M8 15h8" stroke="#0a0a0a" stroke-width="2.5" stroke-linecap="butt" />'
    '<path d="M8 9h8" stroke="#0a0a0a" stroke-width="2.5" stroke-linecap="butt" />',
)

# ── Video: play button ──
video = svg_template(
    24,
    '<polygon points="7,5 19,12 7,19" />'
    '<rect x="2" y="2" width="20" height="20" rx="2" fill="none" />',
)

# ── DevSearch: magnifying glass ──
search = svg_template(
    24,
    '<circle cx="11" cy="11" r="4" />'
    '<line x1="14.5" y1="14.5" x2="19" y2="19" />'
    '<rect x="2" y="2" width="20" height="20" rx="2" fill="none" stroke-width="1" />',
)

# ── Wallet: credit card/wallet ──
wallet = svg_template(
    24,
    '<rect x="1" y="4" width="22" height="16" rx="2" ry="2" />'
    '<line x1="1" y1="10" x2="23" y2="10" stroke-width="1" />'
    '<circle cx="8" cy="8" r="1" fill="#2563eb" />'
    '<circle cx="12" cy="8" r="1" fill="#2563eb" />'
    '<circle cx="16" cy="8" r="1" fill="#2563eb" />',
)

# ── Agent/robot ──
agent = svg_template(
    24,
    '<rect x="7" y="4" width="10" height="6" rx="1" />'
    '<circle cx="10" cy="6" r="1" fill="#2563eb" />'
    '<circle cx="14" cy="6" r="1" fill="#2563eb" />'
    '<rect x="7" y="10" width="10" height="10" rx="2" />'
    '<line x1="9" y1="14" x2="11" y2="14" stroke-width="1" />'
    '<line x1="13" y1="14" x2="15" y2="14" stroke-width="1" />',
)

# ── Scissors (clipping) ──
scissors = svg_template(
    24,
    '<circle cx="6" cy="6" r="3" />'
    '<circle cx="18" cy="6" r="3" />'
    '<line x1="6" y1="9" x2="6" y2="17" />'
    '<line x1="18" y1="9" x2="18" y2="17" />'
    '<path d="M6 17L8 21M18 17L16 21" stroke-linecap="round" />',
)

# ── Chart (funding arb) ──
chart = svg_template(
    24,
    '<line x1="4" y1="20" x2="20" y2="20" stroke-width="1" />'
    '<line x1="20" y1="20" x2="20" y2="4" stroke-width="1" />'
    '<polyline points="6,14 10,10 15,18 19,6" fill="none" stroke="#2563eb" stroke-width="2" />',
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
