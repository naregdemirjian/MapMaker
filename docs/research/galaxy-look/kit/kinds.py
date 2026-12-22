# The proof galaxies: each design made once and kept (pickle in the scratch folder).  python3 kinds.py name [name ...]
import sys, time, pickle, glx
S='/tmp/claude-0/s/220168993641/scratchpad/out/'
K=dict(
 mw=dict(arm_strength=1.5, warp=0.3, seed=7, arms=4, alt=0.45, pitch=13.5, arm_start=3.4, arm_wobble=0.45, bar=1.0, bar_len=3.4, bar_angle=28, minor=0.35, gas_hole=0.85, hR=3.3),
 grand=dict(seed=11, arms=2, pitch=19, arm_start=1.6, arm_wobble=0.4, arm_strength=1.5, minor=0.25, hR=3.2, bulge=0.7, bulge_r=0.45, rmax=14, corot=13),
 fleecy=dict(seed=23, arms=2, pitch=16, arm_start=1.5, arm_strength=0.25, ragged=0.0, minor=0.2, hR=3.4, bulge=1.3, bulge_r=0.8, rmax=14, young=0.9, corot=40),
 barring=dict(seed=31, arms=2, pitch=9, arm_start=5.6, arm_wobble=0.3, bar=1.6, bar_len=5.2, bar_axis=0.3, bar_angle=20, ring=1.0, ring_r=5.6, ring_w=0.5, gas_hole=0.85, minor=0.15, hR=3.6, bulge=1.0, bulge_r=0.5, rmax=14, corot=7.5),
 lens=dict(seed=41, arms=2, pitch=8, arm_start=2.0, arm_strength=0.15, minor=0.0, hR=2.6, bulge=3.0, bulge_r=1.1, bulge_q=0.6, rmax=7, young=0.05, hii=0.2, dust=0.8, hz_old=0.45, corot=40, gas_r=2.2),
 ragged=dict(seed=53, arms=1, pitch=30, arm_start=1.0, arm_strength=0.2, arm_wobble=1.0, minor=0.0, hR=1.6, bulge=0.05, bulge_r=0.4, rmax=5.5, dust=0.45, young=2.5, hz_old=0.5, corot=100, irregular=1.0, disc=0.5),
)
HK=dict(grand=dict(stir=1.0, armpull=0.5, armc=3.0), fleecy=dict(stir=2.0, armpull=0.0, armc=0.3), lens=dict(stir=0.3, feedback=0.0, T=400.0), ragged=dict(stir=2.2, rigid=6.0, feedback=0.25, armc=0.2))
if __name__=='__main__':
    for k in sys.argv[1:]:
        t=time.time(); G=glx.make(glx.design(**K[k]), nparc=6_000_000, log=lambda *a: None, **HK.get(k,{}))
        pickle.dump(G,open(S+'G_%s.pkl'%k,'wb'),protocol=4); print(k,'made in %.0f s'%(time.time()-t), flush=True)
