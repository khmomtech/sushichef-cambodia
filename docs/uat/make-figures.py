#!/usr/bin/env python3
"""Draw the two guide figures as plain SVG.

Mermaid's PNG exports kept clipping wide graphs and losing the state diagram, so
the figures are laid out here instead: absolute coordinates, no scaling, exact
type sizes. Output is XML that Chrome prints crisply at any size.
"""
import html
import os

OUT = os.path.join(os.path.dirname(__file__), "img")
PLUM = "#7A345E"
INK = "#23201f"
LINE = "#c8b6c1"
FILL = "#fdfbfc"
FONT = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"


def esc(text: str) -> str:
    return html.escape(text, quote=True)


def actor(x, y, w, label):
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="28" rx="14" fill="{PLUM}"/>'
        f'<text x="{x + w / 2}" y="{y + 19}" text-anchor="middle" font-family="{FONT}" '
        f'font-size="12.5" font-weight="600" fill="#ffffff">{esc(label)}</text>'
    )


def usecase(x, y, w, label):
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="28" rx="14" fill="{FILL}" '
        f'stroke="{PLUM}" stroke-width="1.1"/>'
        f'<text x="{x + 12}" y="{y + 19}" font-family="{FONT}" font-size="12.5" '
        f'fill="{INK}">{esc(label)}</text>'
    )


def column(x, w, groups):
    """groups = [(actor label, [use cases])] laid out vertically with a spine."""
    out, y = [], 6
    for actor_label, cases in groups:
        out.append(actor(x, y, w, actor_label))
        spine_top = y + 28
        spine_x = x + 13
        cy = y + 46
        out.append(
            f'<line x1="{spine_x}" y1="{spine_top}" x2="{spine_x}" y2="{cy + 14 * (len(cases) - 1)}" '
            f'stroke="{LINE}" stroke-width="1"/>'
        )
        for case in cases:
            out.append(f'<line x1="{spine_x}" y1="{cy + 14}" x2="{x + 24}" y2="{cy + 14}" '
                       f'stroke="{LINE}" stroke-width="1"/>')
            out.append(usecase(x + 24, cy, w - 24, case))
            cy += 44
        y = cy + 34
    return out


def usecase_figure():
    w = 236
    cols = [
        column(8, w, [("Customer", [
            "Browse the menu and hours",
            "Sign in with Telegram",
            "Place a delivery order",
            "Place a pickup order",
            "Follow the order",
            "Cancel before the kitchen starts",
            "Redeem a reward",
            "Delete the account",
        ])]),
        column(8 + w + 16, w, [
            ("Branch staff", ["See the order card", "Move the order on"]),
            ("Branch manager", ["See own branch's orders", "Cancel an order"]),
        ]),
        column(8 + 2 * (w + 16), w, [
            ("Owner", ["Edit menu and prices", "Manage branches and groups",
                       "Manage staff accounts", "Read the activity log"]),
            ("Telegram bot", ["Posts cards to the branch", "Notifies the customer"]),
        ]),
    ]
    height = 500
    body = "\n".join(sum(cols, []))
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {8 * 2 + 3 * w + 32} {height}" '
        f'width="{8 * 2 + 3 * w + 32}" height="{height}">'
        f'<rect width="100%" height="100%" fill="#ffffff"/>'
        f"{body}</svg>"
    )


def status_figure():
    steps = [
        ("Order confirmed", "CONFIRMED"),
        ("In the kitchen", "PREPARING"),
        ("Ready / Packed", "READY"),
        ("On the way", "DELIVERING"),
        ("Delivered / Collected", "COMPLETED"),
    ]
    bw, bh, gap, x0, y0 = 118, 54, 16, 6, 26
    parts = [
        f'<text x="{x0}" y="16" font-family="{FONT}" font-size="11.5" font-weight="600" '
        f'fill="{PLUM}">CUSTOMER SEES</text>'
    ]
    for i, (label, code) in enumerate(steps):
        x = x0 + i * (bw + gap)
        parts.append(
            f'<rect x="{x}" y="{y0}" width="{bw}" height="{bh}" rx="6" fill="{FILL}" '
            f'stroke="{PLUM}" stroke-width="1.2"/>'
            f'<text x="{x + bw / 2}" y="{y0 + 22}" text-anchor="middle" font-family="{FONT}" '
            f'font-size="12.5" fill="{INK}">{esc(label)}</text>'
            f'<text x="{x + bw / 2}" y="{y0 + 40}" text-anchor="middle" font-family="{FONT}" '
            f'font-size="10" fill="#8d7f86">{code}</text>'
        )
        if i < len(steps) - 1:
            ax = x + bw + 3
            parts.append(
                f'<line x1="{ax}" y1="{y0 + bh / 2}" x2="{ax + gap - 8}" y2="{y0 + bh / 2}" '
                f'stroke="{PLUM}" stroke-width="1.3"/>'
                f'<path d="M{ax + gap - 8} {y0 + bh / 2} l-5 -3.2 v6.4 z" fill="{PLUM}"/>'
            )
    total_w = x0 + len(steps) * (bw + gap)
    parts.append(
        f'<line x1="{x0}" y1="{y0 + bh + 16}" x2="{total_w - gap}" y2="{y0 + bh + 16}" '
        f'stroke="{LINE}" stroke-width="1" stroke-dasharray="4 3"/>'
        f'<text x="{x0}" y="{y0 + bh + 32}" font-family="{FONT}" font-size="11" fill="#6d6663">'
        f'Cancellable only at “Order confirmed”; afterwards the kitchen has started and the '
        f'order stays.</text>'
        f'<text x="{x0}" y="{y0 + bh + 48}" font-family="{FONT}" font-size="11" fill="#6d6663">'
        f'A cancelled order ends at “Cancelled” — points are returned.</text>'
    )
    height = y0 + bh + 56
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w} {height}" '
        f'width="{total_w}" height="{height}">'
        f'<rect width="100%" height="100%" fill="#ffffff"/>'
        + "".join(parts) + "</svg>"
    )


os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "fig-usecases.svg"), "w", encoding="utf-8") as fh:
    fh.write(usecase_figure())
with open(os.path.join(OUT, "fig-statuses.svg"), "w", encoding="utf-8") as fh:
    fh.write(status_figure())
print("wrote fig-usecases.svg and fig-statuses.svg")
