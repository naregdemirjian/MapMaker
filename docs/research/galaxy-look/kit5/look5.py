# Round 4: way F photographed by kit4's camera, unchanged.   python3 look5.py <galaxy> <tag>  -> <tag>.jpg in GLX_OUT
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit4'))
import look4
if __name__ == '__main__':
    g, tag = sys.argv[1], sys.argv[2]
    W, H = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1916, 1118)
    look4.expose(g, W=W, H=H); im, I = look4.dev(g, tag, dict(hii=1.6)); print(tag, look4.rings(im), 'white %.4f' % (im.min(2) > 250).mean())
