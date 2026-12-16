# Schematic galaxy icons (SVG) for the Galaxy Studio mock-ups: drawings, not renders.
import math, json, sys
W, H = 112, 84
CX, CY = W / 2, H / 2

def defs(uid):
    return f'''<defs>
<radialGradient id="b{uid}"><stop offset="0" stop-color="#fff6dc"/><stop offset="0.35" stop-color="#f4d49a" stop-opacity="0.9"/><stop offset="1" stop-color="#c99a5a" stop-opacity="0"/></radialGradient>
<radialGradient id="d{uid}"><stop offset="0" stop-color="#e8d2a8" stop-opacity="0.55"/><stop offset="1" stop-color="#8a7a6a" stop-opacity="0"/></radialGradient>
<radialGradient id="e{uid}"><stop offset="0" stop-color="#fff2d6"/><stop offset="0.25" stop-color="#f1cf96" stop-opacity="0.85"/><stop offset="0.7" stop-color="#b98a58" stop-opacity="0.25"/><stop offset="1" stop-color="#8a6a48" stop-opacity="0"/></radialGradient>
<radialGradient id="f{uid}"><stop offset="0" stop-color="#cfd8ff" stop-opacity="0.35"/><stop offset="1" stop-color="#8090c0" stop-opacity="0"/></radialGradient>
<filter id="s{uid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.1"/></filter>
<filter id="t{uid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4"/></filter>
</defs>'''

def spiral_path(n, pitch, r0, r1, rot=0.0, tilt=0.62, cx=CX, cy=CY, spin=1, phase_step=None):
    out = []
    k = 1 / math.tan(math.radians(pitch))
    for a in range(n):
        ph = rot + (phase_step if phase_step is not None else 2 * math.pi / n) * a
        pts = []
        r = r0
        while r <= r1:
            th = ph + spin * k * math.log(r / r0)
            x = cx + r * math.cos(th); y = cy + r * math.sin(th) * tilt
            pts.append(f"{x:.1f},{y:.1f}")
            r *= 1.04
        out.append("M" + " L".join(pts))
    return out

def arms_svg(u, paths, width=3.2, col="#a9c4ff", op=0.85, knots=True):
    s = ''.join(f'<path d="{p}" fill="none" stroke="{col}" stroke-width="{width}" stroke-linecap="round" opacity="{op}" filter="url(#s{u})"/>' for p in paths)
    s += ''.join(f'<path d="{p}" fill="none" stroke="#3a2618" stroke-width="0.9" opacity="0.55" transform="translate(-0.8,0.6)"/>' for p in paths)
    if knots:
        for p in paths:
            pts = p[1:].split(" L")
            for i in range(3, len(pts), 5):
                x, y = map(float, pts[i].split(","))
                s += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="1.1" fill="#ff8fb4" opacity="0.9"/>'
    return s

def wrap(u, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><rect width="{W}" height="{H}" fill="#050508"/>{defs(u)}{body}</svg>'

def disc(u, rx=40, ry=25, cx=CX, cy=CY, op=1):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#d{u})" opacity="{op}"/>'

def bulge(u, rx=9, ry=7, cx=CX, cy=CY, rot=0):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#b{u})" transform="rotate({rot} {cx} {cy})"/>'

def stars(u, n=14, seed=1):
    import random
    r = random.Random(seed)
    return ''.join(f'<circle cx="{r.uniform(2,W-2):.1f}" cy="{r.uniform(2,H-2):.1f}" r="{r.choice([0.4,0.5,0.7])}" fill="#ffffff" opacity="{r.uniform(0.35,0.9):.2f}"/>' for _ in range(n))

I = {}
u = 0
def add(name, body):
    global u
    u += 1
    I[name] = wrap(u, body(u))

add("milkyway", lambda u: disc(u) + arms_svg(u, spiral_path(4, 13, 9, 40, 0.4)) + bulge(u, 10, 6, rot=25) + stars(u))
add("grand", lambda u: disc(u) + arms_svg(u, spiral_path(2, 17, 6, 42, 0.2), 4.2) + bulge(u) + stars(u, seed=2))
add("many", lambda u: disc(u, 42, 27) + arms_svg(u, spiral_path(6, 24, 8, 42, 1.0), 2.4) + bulge(u, 7, 5) + stars(u, seed=3))
add("barred", lambda u: disc(u) + arms_svg(u, spiral_path(2, 20, 15, 42, 0.0), 3.6) + f'<ellipse cx="{CX}" cy="{CY}" rx="16" ry="4" fill="url(#b{u})" opacity="0.95"/>' + bulge(u, 6, 5) + stars(u, seed=4))
def flocc(u):
    import random
    r = random.Random(7); s = disc(u, 38, 24)
    for i in range(26):
        rr = r.uniform(9, 36); a0 = r.uniform(0, 2 * math.pi); L = r.uniform(0.4, 0.9)
        pts = []
        for j in range(8):
            a = a0 + L * j / 7; rad = rr * (1 + 0.25 * j / 7)
            pts.append(f"{CX + rad * math.cos(a):.1f},{CY + rad * math.sin(a) * 0.62:.1f}")
        s += f'<path d="M{" L".join(pts)}" fill="none" stroke="#a9c4ff" stroke-width="2" opacity="0.6" filter="url(#s{u})"/>'
    return s + bulge(u, 8, 6) + stars(u, seed=5)
add("fluffy", flocc)
add("bigmiddle", lambda u: disc(u, 40, 22) + arms_svg(u, spiral_path(2, 7, 14, 38, 0.5), 2.0, op=0.55) + bulge(u, 17, 12) + stars(u, seed=6))
add("sombrero", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="44" ry="13" fill="url(#d{u})"/>' + bulge(u, 26, 17) + f'<ellipse cx="{CX}" cy="{CY+2}" rx="40" ry="5" fill="none" stroke="#1a0f08" stroke-width="3.2" opacity="0.85"/>' + f'<ellipse cx="{CX}" cy="{CY+2}" rx="42" ry="6.2" fill="none" stroke="#c9b48c" stroke-width="0.9" opacity="0.5"/>' + stars(u, seed=7))
add("smooth", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="42" ry="20" fill="url(#e{u})"/>' + bulge(u, 12, 8) + stars(u, seed=8))
add("round", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="34" ry="31" fill="url(#e{u})"/>' + stars(u, seed=9))
add("flatball", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="40" ry="19" fill="url(#e{u})" transform="rotate(-18 {CX} {CY})"/>' + stars(u, seed=10))
add("ring", lambda u: bulge(u, 12, 11) + f'<ellipse cx="{CX}" cy="{CY}" rx="33" ry="26" fill="none" stroke="#a9c4ff" stroke-width="4.5" opacity="0.8" filter="url(#s{u})"/>' + stars(u, seed=11))
def cart(u):
    import random
    r = random.Random(3)
    s = f'<ellipse cx="{CX+4}" cy="{CY}" rx="36" ry="26" fill="none" stroke="#9fb8ff" stroke-width="4" opacity="0.75" filter="url(#s{u})"/>'
    for i in range(22):
        a = r.uniform(0, 2 * math.pi)
        s += f'<circle cx="{CX + 4 + 36 * math.cos(a):.1f}" cy="{CY + 26 * math.sin(a):.1f}" r="1.3" fill="#ff8fb4" opacity="0.9"/>'
    for i in range(7):
        a = i * 2 * math.pi / 7
        s += f'<line x1="{CX-6}" y1="{CY}" x2="{CX - 6 + 24 * math.cos(a):.1f}" y2="{CY + 17 * math.sin(a):.1f}" stroke="#d8c8a8" stroke-width="1" opacity="0.35"/>'
    s += bulge(u, 7, 6, CX - 6, CY) + bulge(u, 5, 4, CX + 46, CY + 26)
    return s + stars(u, seed=12)
add("collision", cart)
def irr(u):
    import random
    r = random.Random(5)
    s = f'<ellipse cx="{CX}" cy="{CY}" rx="34" ry="22" fill="url(#f{u})" transform="rotate(20 {CX} {CY})"/>'
    for i in range(34):
        x = CX + r.gauss(0, 13) + 5; y = CY + r.gauss(0, 9)
        c = r.choice(["#b8ccff", "#b8ccff", "#ff8fb4", "#ffffff"])
        s += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r.uniform(0.8,2.4):.1f}" fill="{c}" opacity="{r.uniform(0.5,0.95):.2f}" filter="url(#s{u})"/>'
    return s + stars(u, seed=13)
add("irregular", irr)
def burst(u):
    import random
    r = random.Random(9)
    s = f'<ellipse cx="{CX}" cy="{CY}" rx="40" ry="9" fill="url(#e{u})" transform="rotate(-12 {CX} {CY})"/>'
    for i in range(16):
        side = r.choice([-1, 1]); x0 = CX + r.uniform(-8, 8)
        s += f'<path d="M{x0:.1f},{CY} q{r.uniform(-6,6):.1f},{side*10:.1f} {r.uniform(-10,10):.1f},{side*r.uniform(18,32):.1f}" stroke="#ff4f5e" stroke-width="1.4" fill="none" opacity="0.55" filter="url(#s{u})"/>'
    s += f'<ellipse cx="{CX}" cy="{CY}" rx="30" ry="2.4" fill="#1a0f08" opacity="0.7" transform="rotate(-12 {CX} {CY})"/>'
    return s + stars(u, seed=14)
add("starburst", burst)
def pair(u):
    s = disc(u, 22, 14, CX - 20, CY - 6) + arms_svg(u, spiral_path(2, 22, 4, 20, 0.3, cx=CX - 20, cy=CY - 6), 2.6) + bulge(u, 6, 5, CX - 20, CY - 6)
    s += disc(u, 18, 12, CX + 24, CY + 10) + arms_svg(u, spiral_path(2, 22, 4, 16, 2.0, cx=CX + 24, cy=CY + 10), 2.2) + bulge(u, 5, 4, CX + 24, CY + 10)
    s += f'<path d="M{CX-38},{CY-14} C {CX-56},{CY+10} {CX-40},{CY+34} {CX-10},{CY+36}" stroke="#a9c4ff" stroke-width="3" fill="none" opacity="0.45" filter="url(#t{u})"/>'
    s += f'<path d="M{CX+40},{CY+18} C {CX+56},{CY-4} {CX+44},{CY-30} {CX+14},{CY-34}" stroke="#a9c4ff" stroke-width="3" fill="none" opacity="0.45" filter="url(#t{u})"/>'
    return s + stars(u, seed=15)
add("pair", pair)
def tadpole(u):
    s = disc(u, 18, 13, CX - 26, CY - 4) + arms_svg(u, spiral_path(2, 22, 4, 17, 0.3, cx=CX - 26, cy=CY - 4), 2.4) + bulge(u, 5, 4, CX - 26, CY - 4)
    s += f'<path d="M{CX-12},{CY+4} C {CX+8},{CY+14} {CX+30},{CY+4} {CX+52},{CY+8}" stroke="#a9c4ff" stroke-width="5" fill="none" opacity="0.5" filter="url(#t{u})"/>'
    s += ''.join(f'<circle cx="{CX + x}" cy="{CY + y}" r="1.2" fill="#d8e2ff" opacity="0.9"/>' for x, y in [(10, 9), (22, 8), (34, 6), (44, 7)])
    return s + stars(u, seed=16)
add("tadpole", tadpole)
add("polar", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="22" ry="7" fill="url(#e{u})"/>' + f'<ellipse cx="{CX}" cy="{CY}" rx="10" ry="34" fill="none" stroke="#a9c4ff" stroke-width="4" opacity="0.7" filter="url(#s{u})" transform="rotate(8 {CX} {CY})"/>' + f'<ellipse cx="{CX}" cy="{CY}" rx="1.8" ry="30" fill="#1a0f08" opacity="0.6" transform="rotate(8 {CX} {CY})"/>' + stars(u, seed=17))
add("dwarf", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="18" ry="14" fill="url(#f{u})"/>' + ''.join(f'<circle cx="{CX + 8*math.cos(i)*(i%3)/2:.1f}" cy="{CY + 6*math.sin(i*1.7)*(i%4)/3:.1f}" r="0.8" fill="#e8eeff" opacity="0.8"/>' for i in range(14)) + stars(u, seed=18))
add("ghost", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="40" ry="30" fill="url(#f{u})" opacity="0.7"/>' + stars(u, 22, seed=19))
add("shells", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="22" ry="18" fill="url(#e{u})"/>' + ''.join(f'<path d="M{CX + r*math.cos(-1.1):.1f},{CY + r*0.8*math.sin(-1.1):.1f} A {r} {r*0.8} 0 0 1 {CX + r*math.cos(1.1):.1f},{CY + r*0.8*math.sin(1.1):.1f}" stroke="#e8d2a8" stroke-width="1.2" fill="none" opacity="0.35" transform="rotate({180*(i%2)} {CX} {CY})"/>' for i, r in enumerate([24, 30, 35, 40])) + stars(u, seed=20))
add("edgeon", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="48" ry="6" fill="url(#d{u})"/>' + f'<ellipse cx="{CX}" cy="{CY}" rx="46" ry="3.2" fill="#cfd8ff" opacity="0.35" filter="url(#s{u})"/>' + bulge(u, 9, 6) + f'<ellipse cx="{CX}" cy="{CY}" rx="44" ry="0.9" fill="#1a0f08" opacity="0.85"/>' + stars(u, seed=21))
def mice(u):
    s = disc(u, 13, 8, CX - 12, CY - 2) + bulge(u, 5, 3.5, CX - 12, CY - 2) + disc(u, 12, 7, CX + 12, CY + 2) + bulge(u, 4.5, 3, CX + 12, CY + 2)
    s += f'<path d="M{CX-18},{CY-6} C {CX-32},{CY-14} {CX-44},{CY-2} {CX-52},{CY+12}" stroke="#a9c4ff" stroke-width="3.2" fill="none" opacity="0.55" filter="url(#t{u})"/>'
    s += f'<path d="M{CX+18},{CY+2} C {CX+30},{CY-8} {CX+42},{CY-18} {CX+54},{CY-28}" stroke="#a9c4ff" stroke-width="2.6" fill="none" opacity="0.6" filter="url(#s{u})"/>'
    return s + stars(u, seed=22)
add("mice", mice)
def merger(u):
    s = f'<ellipse cx="{CX}" cy="{CY}" rx="26" ry="13" fill="url(#d{u})" transform="rotate(-12 {CX} {CY})"/>'
    s += f'<path d="M{CX-30},{CY+6} C {CX-16},{CY-22} {CX+18},{CY-20} {CX+30},{CY-4}" stroke="#a9c4ff" stroke-width="3" fill="none" opacity="0.45" filter="url(#t{u})"/>'
    s += f'<path d="M{CX+26},{CY+10} C {CX+8},{CY+22} {CX-14},{CY+20} {CX-26},{CY+14}" stroke="#a9c4ff" stroke-width="2.4" fill="none" opacity="0.4" filter="url(#t{u})"/>'
    s += bulge(u, 5, 4, CX - 4, CY - 1) + bulge(u, 4, 3, CX + 5, CY + 2)
    s += f'<path d="M{CX-22},{CY+2} C {CX-8},{CY-6} {CX+6},{CY+6} {CX+22},{CY-3}" stroke="#2a180c" stroke-width="1.6" fill="none" opacity="0.8"/>'
    s += ''.join(f'<circle cx="{CX + x}" cy="{CY + y}" r="1.2" fill="#ff8fb4" opacity="0.9"/>' for x, y in [(-2, -4), (3, 4), (8, -2), (-8, 3)])
    return s + stars(u, seed=23)
add("merger", merger)
def lopsided(u):
    s = disc(u, 36, 22, CX + 4, CY) + arms_svg(u, spiral_path(1, 16, 6, 40, 0.2, cx=CX - 5, cy=CY), 4.4) + arms_svg(u, spiral_path(1, 16, 6, 20, 3.3, cx=CX - 5, cy=CY), 2.0, op=0.5)
    return s + bulge(u, 7, 5, CX - 5, CY) + stars(u, seed=24)
add("lopsided", lopsided)
add("bcd", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="20" ry="14" fill="url(#f{u})"/>' + ''.join(f'<circle cx="{CX + x}" cy="{CY + y}" r="{r}" fill="{c}" opacity="0.95"/>' for x, y, r, c in [(0, 0, 3.2, "#dfe8ff"), (-3, 2, 2.2, "#ff8fb4"), (3, -2, 1.8, "#ff8fb4"), (5, 3, 1.4, "#dfe8ff"), (-5, -3, 1.2, "#dfe8ff")]) + stars(u, seed=25))
add("faintdwarf", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="22" ry="17" fill="url(#d{u})" opacity="0.35"/>' + ''.join(f'<circle cx="{CX + 18*math.cos(i*2.4)*((i*7)%10)/10:.1f}" cy="{CY + 14*math.sin(i*2.4)*((i*3)%10)/10:.1f}" r="0.6" fill="#f2e6cf" opacity="0.7"/>' for i in range(40)) + stars(u, seed=26))
add("faintwide", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="34" ry="26" fill="url(#d{u})" opacity="0.28"/>' + ''.join(f'<circle cx="{CX + x}" cy="{CY + y}" r="0.9" fill="#f6ead2" opacity="0.8"/>' for x, y in [(-12, -6), (8, 10), (15, -9), (-18, 8), (2, -14)]) + stars(u, seed=27))
def ghostgiant(u):
    s = f'<ellipse cx="{CX}" cy="{CY}" rx="50" ry="34" fill="url(#f{u})" opacity="0.45"/>'
    s += arms_svg(u, spiral_path(2, 20, 12, 48, 0.6, tilt=0.68), 5.0, col="#7f93c8", op=0.32, knots=False)
    return s + bulge(u, 6, 5) + stars(u, seed=28)
add("ghostgiant", ghostgiant)
def jellyfish(u):
    s = disc(u, 18, 11, CX - 22, CY - 4) + arms_svg(u, spiral_path(2, 18, 3, 16, 0.4, cx=CX - 22, cy=CY - 4), 2.2) + bulge(u, 5, 4, CX - 22, CY - 4)
    for k, dy in enumerate([-8, -2, 4, 9]):
        s += f'<path d="M{CX-10},{CY-4+dy/2} C {CX+8},{CY+dy} {CX+26},{CY+dy*1.2} {CX+50},{CY+dy*1.5}" stroke="#7fb2ff" stroke-width="1.6" fill="none" opacity="0.6" filter="url(#s{u})"/>'
        s += ''.join(f'<circle cx="{CX + x}" cy="{CY + dy*1.1 + (x % 3) - 1:.1f}" r="1.0" fill="#ff8fb4" opacity="0.85"/>' for x in (14 + k*3, 30 + k*2))
    return s + stars(u, seed=29)
add("jellyfish", jellyfish)
def square(u):
    pts = []
    import math as m
    for a in range(2):
        q = []
        r = 6.0
        th = a * m.pi
        for i in range(14):
            q.append(f"{CX + r*m.cos(th):.1f},{CY + r*m.sin(th)*0.7:.1f}")
            th += m.pi / 2
            r *= 1.27
            if r > 46: break
        pts.append("M" + " L".join(q))
    return disc(u) + arms_svg(u, pts, 3.4) + bulge(u, 7, 5) + stars(u, seed=30)
add("square", square)
def ringring(u):
    s = f'<ellipse cx="{CX}" cy="{CY}" rx="40" ry="26" fill="none" stroke="#a9c4ff" stroke-width="3.4" opacity="0.75" filter="url(#s{u})"/>'
    s += f'<ellipse cx="{CX}" cy="{CY}" rx="20" ry="13" fill="none" stroke="#ff9fc0" stroke-width="2.6" opacity="0.8" filter="url(#s{u})"/>'
    s += f'<path d="M{CX},{CY} L{CX+6},{CY-38}" stroke="#bfe0ff" stroke-width="2" opacity="0.8" filter="url(#s{u})"/><path d="M{CX},{CY} L{CX-6},{CY+38}" stroke="#bfe0ff" stroke-width="2" opacity="0.8" filter="url(#s{u})"/>'
    return s + bulge(u, 6, 5) + stars(u, seed=31)
add("ringring", ringring)
add("bothways", lambda u: disc(u) + arms_svg(u, spiral_path(2, 18, 8, 40, 0.2), 3.0) + arms_svg(u, spiral_path(2, 18, 8, 34, 1.6, spin=-1), 2.2, col="#ffc9a0", op=0.7) + bulge(u) + stars(u, seed=32))
add("emerald", lambda u: f'<ellipse cx="{CX}" cy="{CY}" rx="40" ry="25" fill="#1b3a2a" opacity="0.5"/>' + arms_svg(u, spiral_path(3, 16, 8, 40, 0.5), 3.6, col="#5ff0a8", op=0.85) + ''.join(f'<path d="{p}" fill="none" stroke="#8a3cc8" stroke-width="1.6" opacity="0.9" transform="translate(-1.5,1)"/>' for p in spiral_path(3, 16, 8, 40, 0.5)) + bulge(u, 8, 6) + stars(u, seed=33))
def three(u):
    s = ''
    for (dx, dy, rot, sc) in [(-26, -10, 0.3, 1.0), (22, -14, 2.0, 0.8), (0, 18, 4.0, 0.9)]:
        s += disc(u, 14*sc, 9*sc, CX + dx, CY + dy) + arms_svg(u, spiral_path(2, 22, 3, 13*sc, rot, cx=CX + dx, cy=CY + dy), 1.8) + bulge(u, 4*sc, 3*sc, CX + dx, CY + dy)
    s += f'<path d="M{CX-14},{CY-6} C {CX-4},{CY-16} {CX+8},{CY-16} {CX+14},{CY-12}" stroke="#a9c4ff" stroke-width="2" fill="none" opacity="0.45" filter="url(#t{u})"/>'
    return s + stars(u, seed=34)
add("three", three)
json.dump(I, open(sys.argv[1], "w"))
print(len(I), "icons")
