# The 3D's march near the plane (the rules of galaxy-glsl.ts, D380-D382), one ray at a time, against exact sums (D386):
# how the step that crosses the plane dims the thin sheet of young stars, the young stars' layer and the old disc.
# Run: python3 sheet_sim.py (numpy). It found the 3D dims the sheet 2 to 20 % more than the dust truly in front of it.
import numpy as np
th=1000.; hx,hy,hz_,hw = th*1.8, th*0.48, th*0.4, th*0.76
def sech2n(z,h):
    e=np.exp(-2*abs(z)/h); return 4*e/((1+e)**2)/(2*h)
def march(rz, D, sheet=0.7, steps=40, xi=0.5, zMax=12000., inDiscFrac=None):
    # ray from z=+zMax down through the plane at slant rz; t along the ray, z = zMax - t*rz
    t0, t1 = 0., 2*zMax/rz
    zd = hx*3
    s0 = (zMax-zd)/rz; s1 = (zMax+zd)/rz
    inDisc = s1-s0
    dtMax = max(inDisc/(0.7*steps), 12.)
    dtOut = max(dtMax, (t1-t0-inDisc)/steps)
    tc = zMax/rz
    L=0.; T=1.; t=t0; crossed=False
    for i in range(steps*2):
        if t>=t1: break
        z0 = zMax - t*rz
        dt = min(dtOut if abs(z0)>zd else dtMax, (hw*0.7+abs(z0)*0.35)/rz)
        dt = min(dt, 1e9)  # (|p| limit ignored: far from the middle)
        dt = min(max(dt,6.), t1-t+1e-3)
        tm = t+dt*xi; z = zMax - tm*rz
        e = sech2n(z,hy)*(1-sheet)
        ext = D*sech2n(z,hw)
        tau = ext*dt; Ts=np.exp(-tau)
        w = (1-Ts)/ext if tau>1e-5 else dt
        L += T*e*w
        if not crossed and tc < t+dt:
            crossed=True
            L += T*np.sqrt(Ts)*sheet/rz
        T*=Ts; t+=dt
    return L, T
def exact(rz, D, sheet=0.7):
    z=np.linspace(-6*hy,6*hy,20001); dz=z[1]-z[0]
    # dust in front of z (camera above: in front = above)
    cum = D*0.5*(1-np.tanh(z/hw))/rz   # dust above z, along the slanted ray
    layer = np.sum(sech2n(z,hy)*np.exp(-cum))*dz*(1-sheet)/rz
    sh = sheet/rz*np.exp(-D*0.5/rz)
    return layer+sh, np.exp(-D/rz)
for rz in (1.0, 0.47):
    for D in (0.05,0.3,1.0,2.0,4.0):
        Ls=[march(rz,D,xi=x)[0] for x in np.linspace(0.01,0.99,99)]
        e=exact(rz,D)[0]
        print(f'rz {rz} D {D}: 3D mean {np.mean(Ls):.4f}  exact {e:.4f}  ratio exact/3D {e/np.mean(Ls):.3f}')

print('--- the sheet alone: where the 3D loses light')
def sheet_parts(rz, D, xi, zMax=12000., steps=40):
    t0, t1 = 0., 2*zMax/rz; zd = hx*3
    s0 = (zMax-zd)/rz; s1 = (zMax+zd)/rz; inDisc = s1-s0
    dtMax = max(inDisc/(0.7*steps), 12.); dtOut = max(dtMax, (t1-t0-inDisc)/steps)
    tc = zMax/rz; T=1.; t=t0
    for i in range(steps*2):
        z0 = zMax - t*rz
        dt = min(dtOut if abs(z0)>zd else dtMax, (hw*0.7+abs(z0)*0.35)/rz)
        dt = min(max(dt,6.), t1-t+1e-3)
        tm = t+dt*xi; z = zMax - tm*rz
        ext = D*sech2n(z,hw); Ts=np.exp(-ext*dt)
        if tc < t+dt:
            za = zMax - t*rz
            exactBefore = np.exp(-D*0.5*(1-np.tanh(za/hw))/rz)
            exactStep = np.exp(-D*0.5*(np.tanh(za/hw)-0)/rz)
            return T, exactBefore, np.sqrt(Ts), exactStep, za, dt*rz
        T*=Ts; t+=dt
for rz in (1.0,):
    for D in (1.0,2.0,4.0):
        r=np.array([sheet_parts(rz,D,x)[:4] for x in np.linspace(0.01,0.99,99)])
        za=sheet_parts(rz,D,0.5)[4:]
        print(f'D {D}: T before 3D {r[:,0].mean():.4f} exact {r[:,1].mean():.4f}; in-step 3D {r[:,2].mean():.4f} exact {r[:,3].mean():.4f}; step starts z={za[0]:.0f}, dz={za[1]:.0f}; sheet 3D {np.mean(r[:,0]*r[:,2]):.4f} exact {np.exp(-D*0.5/rz):.4f}')

print('--- the layer alone (sheet 0)')
def exact_layer(rz, D):
    z=np.linspace(-6*hy,6*hy,20001); dz=z[1]-z[0]
    cum = D*0.5*(1-np.tanh(z/hw))/rz
    return np.sum(sech2n(z,hy)*np.exp(-cum))*dz/rz
for rz in (1.0,0.47):
    for D in (0.3,1.0,2.0,4.0):
        Ls=[march(rz,D,sheet=0.0,xi=x)[0] for x in np.linspace(0.01,0.99,99)]
        e=exact_layer(rz,D)
        print(f'rz {rz} D {D}: layer 3D {np.mean(Ls):.4f} exact {e:.4f} ratio {e/np.mean(Ls):.3f}')
print('--- old thin disc alone')
def march_old(rz, D, xi, zMax=12000., steps=40):
    t0, t1 = 0., 2*zMax/rz; zd = hx*3
    s0 = (zMax-zd)/rz; s1 = (zMax+zd)/rz; inDisc = s1-s0
    dtMax = max(inDisc/(0.7*steps), 12.); dtOut = max(dtMax, (t1-t0-inDisc)/steps)
    L=0.;T=1.;t=t0
    for i in range(steps*2):
        if t>=t1: break
        z0 = zMax - t*rz
        dt = min(dtOut if abs(z0)>zd else dtMax, (hw*0.7+abs(z0)*0.35)/rz)
        dt = min(max(dt,6.), t1-t+1e-3)
        tm=t+dt*xi; z=zMax-tm*rz
        e=sech2n(z,hx); ext=D*sech2n(z,hw); tau=ext*dt; Ts=np.exp(-tau)
        w=(1-Ts)/ext if tau>1e-5 else dt
        L+=T*e*w; T*=Ts; t+=dt
    return L
for rz in (1.0,0.47):
    for D in (1.0,4.0):
        Ls=[march_old(rz,D,x) for x in np.linspace(0.01,0.99,99)]
        z=np.linspace(-8*hx,8*hx,40001); dz=z[1]-z[0]; cum=D*0.5*(1-np.tanh(z/hw))/rz
        e=np.sum(sech2n(z,hx)*np.exp(-cum))*dz/rz
        print(f'rz {rz} D {D}: old 3D {np.mean(Ls):.4f} exact {e:.4f} ratio {e/np.mean(Ls):.3f}')
