"""Draw one cover illustration per project into assets/img/covers/<slug>.png.

Run:  python tools/covers.py
"""
import pathlib
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, Rectangle, FancyBboxPatch, Polygon
from matplotlib.collections import LineCollection

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "img" / "covers"
OUT.mkdir(parents=True, exist_ok=True)
BG = "#090c1a"
MED, VIS, MULTI, NLP, STAR, DIM = "#b07ce8", "#5aa8e0", "#2ec4b6", "#8fdc5c", "#fde725", "#2a3157"
W, H = 16, 6.4
rng = np.random.default_rng(7)


def canvas():
    fig = plt.figure(figsize=(W, H), dpi=100, facecolor=BG)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 16); ax.set_ylim(0, 6.4); ax.axis("off"); ax.set_facecolor(BG)
    # faint starfield
    n = 260
    ax.scatter(rng.uniform(0, 16, n), rng.uniform(0, 6.4, n), s=rng.uniform(.2, 2.5, n), c="white", alpha=.25, lw=0)
    return fig, ax


def glow_line(ax, x, y, color, lw=2.5, alpha=1):
    for k, a in ((8, .05), (5, .1), (3, .2)):
        ax.plot(x, y, color=color, lw=lw * k / 2, alpha=a * alpha, solid_capstyle="round")
    ax.plot(x, y, color=color, lw=lw, alpha=alpha, solid_capstyle="round")


def glow_dots(ax, x, y, color, s=20, alpha=1):
    ax.scatter(x, y, s=s * 9, c=color, alpha=.06 * alpha, lw=0)
    ax.scatter(x, y, s=s * 3, c=color, alpha=.15 * alpha, lw=0)
    ax.scatter(x, y, s=s, c=color, alpha=alpha, lw=0)


def save(fig, slug):
    fig.savefig(OUT / f"{slug}.png", facecolor=BG, dpi=100)
    plt.close(fig)
    print("cover:", slug)


def heart():
    fig, ax = canvas()
    # heart made of patient points (303 patients), sampled inside the heart curve
    pts = []
    while len(pts) < 303:
        a, b = rng.uniform(-1.3, 1.3), rng.uniform(-1.2, 1.4)
        if (a * a + b * b - 1) ** 3 - a * a * b ** 3 < 0:
            pts.append((a, b))
    pts = np.array(pts)
    x, y = 11.8 + pts[:, 0] * 1.8, 3.25 + pts[:, 1] * 1.8
    healthy = rng.uniform(size=303) < .54
    glow_dots(ax, x[healthy], y[healthy], VIS, s=16, alpha=.85)
    glow_dots(ax, x[~healthy], y[~healthy], MED, s=16, alpha=.95)
    # ECG trace
    xs = np.linspace(0, 16, 1600)
    ys = np.full_like(xs, 1.1)
    for c in np.arange(.8, 16, 2.6):
        d = xs - c
        ys += .18 * np.exp(-((d + .35) / .07) ** 2) - .25 * np.exp(-((d + .06) / .025) ** 2)
        ys += 1.5 * np.exp(-(d / .03) ** 2) - .45 * np.exp(-((d - .07) / .03) ** 2) + .3 * np.exp(-((d - .45) / .1) ** 2)
    glow_line(ax, xs, ys, MED, lw=2)
    save(fig, "heart-disease-prediction")


def diabetes():
    fig, ax = canvas()
    tt = np.linspace(0, 16, 400)
    for i in range(45):
        peak = rng.uniform(1.2, 3.8); c = rng.uniform(3, 9); wdt = rng.uniform(.8, 2.2)
        base = rng.uniform(.8, 1.6)
        g = base + peak * np.exp(-((tt - c) / wdt) ** 2) + .4 * np.exp(-((tt - c - 6) / 1.4) ** 2)
        col = MED if peak > 3.1 else VIS
        ax.plot(tt, g * .95, color=col, lw=1, alpha=.22)
    g = 1.1 + 3.9 * np.exp(-((tt - 6) / 1.3) ** 2) + .6 * np.exp(-((tt - 12) / 1.4) ** 2)
    glow_line(ax, tt, g * .95, STAR, lw=2.2)
    # droplet of points
    pts = []
    while len(pts) < 420:
        a, b = rng.uniform(-1, 1), rng.uniform(-1, 2.3)
        inside = a * a + b * b < 1 or (b >= 0 and b < 2.2 and abs(a) < (2.2 - b) / 2.2 * np.sqrt(1 - min(b, .99) ** 2 * 0) * (1 if b > .6 else 1) and abs(a) < np.sqrt(max(0, 1 - (b * .45) ** 2)) * (2.2 - b) / 1.6)
        if inside:
            pts.append((a, b))
    pts = np.array(pts)
    glow_dots(ax, 13.4 + pts[:, 0] * .9, 2.0 + pts[:, 1] * .9, MED, s=6, alpha=.85)
    save(fig, "diabetes-prediction")


def misinformation():
    fig, ax = canvas()
    claims = np.c_[np.full(6, 3.2), np.linspace(.9, 5.5, 6)]
    evid = np.c_[rng.uniform(8, 14.8, 40), rng.uniform(.5, 5.9, 40)]
    segs, cols = [], []
    for i, c in enumerate(claims):
        idx = rng.choice(40, 5, replace=False)
        for j in idx:
            e = evid[j]
            segs.append([c, e]); cols.append(NLP if rng.uniform() < .55 else MED)
    ax.add_collection(LineCollection(segs, colors=cols, lw=1.1, alpha=.45))
    glow_dots(ax, evid[:, 0], evid[:, 1], VIS, s=34, alpha=.9)
    for c in claims:
        ax.add_patch(FancyBboxPatch((c[0] - 2.2, c[1] - .2), 2.2, .4, boxstyle="round,pad=.05,rounding_size=.15", fc="#1a2147", ec=STAR, lw=1.2))
        for k in range(rng.integers(3, 6)):
            ax.plot([c[0] - 2.05 + k * .38, c[0] - 1.8 + k * .38], [c[1], c[1]], color="white", lw=2, alpha=.5)
    glow_dots(ax, claims[:, 0], claims[:, 1], STAR, s=30)
    save(fig, "llm-misinformation-detection")


def rumour():
    fig, ax = canvas()
    def grow(x, y, ang, depth, spread, segs, pts):
        if depth == 0:
            return
        for _ in range(rng.integers(2, 4)):
            a = ang + rng.uniform(-spread, spread)
            L = rng.uniform(.5, 1.0) * depth / 4 * 1.2
            nx, ny = x + L * np.cos(a), y + L * np.sin(a)
            segs.append([(x, y), (nx, ny)]); pts.append((nx, ny, depth))
            grow(nx, ny, a, depth - 1, spread * .9, segs, pts)
    for cx, cy, col in ((4.6, 3.2, MED), (11.4, 3.2, NLP)):
        segs, pts = [], []
        for k in range(7):
            grow(cx, cy, k * 2 * np.pi / 7, 4, .7, segs, pts)
        ax.add_collection(LineCollection(segs, colors=col, lw=.9, alpha=.4))
        p = np.array(pts)
        glow_dots(ax, p[:, 0], p[:, 1], col, s=p[:, 2] * 4, alpha=.85)
        glow_dots(ax, [cx], [cy], STAR, s=80)
    save(fig, "bert-rumour-detection")


def image_text():
    fig, ax = canvas()
    # image tiles on the left
    for i in range(4):
        for j in range(3):
            x0, y0 = .9 + i * 1.15, .9 + j * 1.6
            hue = rng.choice([VIS, MULTI, MED, STAR])
            ax.add_patch(Rectangle((x0, y0), 1, 1.3, fc="#141a3a", ec=hue, lw=1.2, alpha=.95))
            ax.scatter(x0 + rng.uniform(.1, .9, 14), y0 + rng.uniform(.1, 1.2, 14), s=rng.uniform(4, 40, 14), c=hue, alpha=.55, lw=0)
    # caption lines on the right
    ys = np.linspace(1.0, 5.4, 8)
    for y in ys:
        L = rng.uniform(1.6, 3.2)
        ax.plot([11.6, 11.6 + L], [y, y], color="white", lw=5, alpha=.35, solid_capstyle="round")
        ax.plot([11.6, 11.6 + L * .35], [y, y], color=MULTI, lw=5, alpha=.9, solid_capstyle="round")
    # shared embedding links through the middle
    t = np.linspace(0, 1, 60)
    for k in range(18):
        sx, sy = 5.6, rng.uniform(1.2, 5.6)
        ex, ey = 11.4, rng.choice(ys)
        mx, my = 8.5, 3.2 + rng.normal(0, .35)
        bx = (1 - t) ** 2 * sx + 2 * (1 - t) * t * mx + t ** 2 * ex
        by = (1 - t) ** 2 * sy + 2 * (1 - t) * t * my + t ** 2 * ey
        good = rng.uniform() < .7
        ax.plot(bx, by, color=MULTI if good else MED, lw=1.2, alpha=.55 if good else .25, ls="-" if good else (0, (3, 3)))
    glow_dots(ax, [8.5], [3.2], STAR, s=60)
    save(fig, "image-text-retrieval")


def splatting():
    fig, ax = canvas()
    # a room in perspective made of Gaussian splats
    vp = np.array([8, 3.6])
    def splats(poly, n, col):
        a, b, c, d = map(np.array, poly)
        for _ in range(n):
            u, v = rng.uniform(), rng.uniform()
            p = (1 - u) * (1 - v) * a + u * (1 - v) * b + u * v * c + (1 - u) * v * d
            depth = 1 - np.linalg.norm(p - vp) / 9
            ax.add_patch(Ellipse(p, rng.uniform(.08, .5) * (1.2 - depth), rng.uniform(.03, .18) * (1.2 - depth),
                                 angle=rng.uniform(0, 180), fc=col, alpha=rng.uniform(.08, .35), lw=0))
    back = [(5.6, 2.2), (10.4, 2.2), (10.4, 5.0), (5.6, 5.0)]
    splats([(0, 0), (16, 0), back[1], back[0]], 900, VIS)          # floor
    splats([(0, 0), back[0], back[3], (0, 6.4)], 700, MULTI)        # left wall
    splats([back[1], (16, 0), (16, 6.4), back[2]], 700, MULTI)      # right wall
    splats(back, 500, MED)                                          # back wall
    splats([(0, 6.4), back[3], back[2], (16, 6.4)], 400, "#3b4a8a")  # ceiling
    # a table
    splats([(6.6, 1.3), (9.4, 1.3), (9.0, 1.8), (7.0, 1.8)], 160, STAR)
    for e in back + [back[0]]:
        pass
    xs = [p[0] for p in back + [back[0]]]; ys = [p[1] for p in back + [back[0]]]
    ax.plot(xs, ys, color="white", lw=.6, alpha=.25)
    save(fig, "gaussian-splatting-indoor")


def cnn():
    fig, ax = canvas()
    layers = [(1.2, 3.6, 1.0, 10), (4.4, 3.0, .8, 7), (7.2, 2.4, .62, 5), (9.6, 1.8, .45, 3.5)]
    cols = [VIS, VIS, MULTI, MULTI]
    for (x, size, step, count), col in zip(layers, cols):
        n = int(count)
        for k in range(n):
            ox, oy = x + k * step * .14, 1.4 + k * step * .1
            ax.add_patch(Polygon([(ox, oy), (ox + size * .55, oy + size * .2), (ox + size * .55, oy + size * 1.05), (ox, oy + size * .85)],
                                 closed=True, fc="#121a3d", ec=col, lw=.8, alpha=.85))
            g = int(np.clip(size * 3, 3, 9))
            for gi in range(g):
                for gj in range(g):
                    if rng.uniform() < .22:
                        u, v = (gi + .5) / g, (gj + .5) / g
                        px = ox + u * size * .55; py = oy + u * size * .2 + v * size * .85
                        ax.scatter(px, py, s=8, c=STAR if rng.uniform() < .2 else col, alpha=.7, lw=0)
    # output classes
    for i, (y, lab) in enumerate(((4.6, 1), (3.5, 1), (2.4, 1))):
        glow_dots(ax, [14.2], [y], [MULTI, STAR, MED][i], s=90)
        ax.plot([12.2, 14.0], [2.6 + i * .2, y], color="white", lw=.7, alpha=.3)
    save(fig, "cnn-image-classification")


def llm_text():
    fig, ax = canvas()
    rows, cols = 9, 26
    for r in range(rows):
        x = .8
        for c in range(cols):
            w = rng.uniform(.22, .6)
            if x + w > 15.2:
                break
            score = rng.uniform()
            col = NLP if score > .8 else (MED if score < .12 else "#2a3360")
            ax.add_patch(FancyBboxPatch((x, 5.7 - r * .6), w, .32, boxstyle="round,pad=0,rounding_size=.08", fc=col, ec="none", alpha=.85 if col != "#2a3360" else .9))
            x += w + .1
    xs = np.linspace(0, 16, 800)
    for k, col in enumerate((NLP, VIS, STAR)):
        ys = .6 + k * .0 + .35 * np.sin(xs * (1.1 + k * .6) + k) * np.exp(-((xs - 8) / 7) ** 2) + .25
        glow_line(ax, xs, ys + k * .05, col, lw=1.4, alpha=.8)
    save(fig, "llm-text-detection")


def ar_storybook():
    fig, ax = canvas()
    # open book lying on a table, seen from the front
    left = Polygon([(3.2, 1.0), (8.0, 1.5), (8.0, 2.9), (3.8, 2.4)], closed=True, fc="#141a3a", ec=VIS, lw=1.4)
    right = Polygon([(8.0, 1.5), (12.8, 1.0), (12.2, 2.4), (8.0, 2.9)], closed=True, fc="#141a3a", ec=VIS, lw=1.4)
    ax.add_patch(left); ax.add_patch(right)
    for k in range(5):
        y = 1.35 + k * .25
        ax.plot([4.1 + k * .05, 7.5], [y + .02, y + .3], color="white", lw=1.6, alpha=.25)
    # image target corners on the right page
    for (x, y) in ((8.6, 1.6), (11.9, 1.3), (11.6, 2.3), (8.6, 2.6)):
        glow_dots(ax, [x], [y], STAR, s=18)
    # 3D scene popping out: vine of grapes and leaves made of points
    t = np.linspace(0, 1, 400)
    vx = 10.2 + 1.3 * np.sin(t * 5) * (1 - t * .4)
    vy = 2.4 + t * 3.4
    glow_line(ax, vx, vy, NLP, lw=2.2)
    for c in np.linspace(.2, .95, 5):
        i = int(c * 399)
        bx, by = vx[i] + rng.normal(0, .25), vy[i] - .2
        gx = bx + rng.normal(0, .18, 22); gy = by - np.abs(rng.normal(0, .35, 22))
        glow_dots(ax, gx, gy, MED, s=26, alpha=.95)
    leaves = 60
    lx = vx[rng.integers(0, 400, leaves)] + rng.normal(0, .5, leaves)
    ly = vy[rng.integers(0, 400, leaves)] + rng.normal(0, .3, leaves)
    for x, y in zip(lx, ly):
        ax.add_patch(Ellipse((x, y), .45, .18, angle=rng.uniform(0, 180), fc=NLP, alpha=.35, lw=0))
    # light rays from the page up into the scene
    for x0 in np.linspace(8.8, 11.6, 7):
        ax.plot([x0, x0 + rng.normal(0, .6)], [2.2, 5.8], color=MULTI, lw=1, alpha=.18)
    # phone frame scanning the page
    ax.add_patch(FancyBboxPatch((1.2, 2.2), 1.6, 3.2, boxstyle="round,pad=.05,rounding_size=.25", fc="none", ec=MULTI, lw=2))
    ax.plot([2.8, 8.6], [3.8, 2.6], color=MULTI, lw=1, alpha=.4, ls=(0, (4, 4)))
    ax.plot([2.8, 11.6], [3.8, 2.3], color=MULTI, lw=1, alpha=.4, ls=(0, (4, 4)))
    save(fig, "ar-storybook")


for f in (heart, diabetes, misinformation, rumour, image_text, splatting, cnn, llm_text, ar_storybook):
    f()
