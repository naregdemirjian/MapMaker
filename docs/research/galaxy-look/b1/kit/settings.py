# The settings of a galaxy the kit has made, as K_<name>.json:  python3 settings.py <name> ...
import sys, os, pickle, json, numpy as np
S=os.environ['B1_DATA']+'/'; Q=os.path.dirname(os.path.abspath(__file__))+'/../../'; sys.path[:0]=[Q+'kit5',Q+'kit4',Q+'kit3']; os.makedirs(S+'ref',exist_ok=True)
for n in sys.argv[1:]:
    G=pickle.load(open(S+'glx/G3_%s.pkl'%n,'rb'))
    K=G['K']; own=G['own']
    def j(v):
        if isinstance(v,(np.floating,np.integer)): return v.item()
        if isinstance(v,(tuple,list)): return [j(x) for x in v]
        if isinstance(v,np.ndarray): return v.tolist()
        if isinstance(v,dict): return {a:j(b) for a,b in v.items()}
        return v
    json.dump(dict(K=j(K),own=j(own),d=j(G['d'])),open(S+'ref/K_%s.json'%n,'w'),indent=0,default=str)
