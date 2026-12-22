# Round 2: round 1's sheet helper with this round's photographs folder (GLX_PHOTOS).
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import sheet as _s
_s.PH = os.environ.get('GLX_PHOTOS', '/tmp/claude-0/s/875860600972/scratchpad/photos/')
sheet = _s.sheet; piece = _s.piece
PCPX = dict(heic0506a=2.09, heic1403a=0.89)      # parsecs a pixel of the full photographs (M51 at 8.6 Mpc, M83 at 4.6 Mpc)
def photo(id, pc_per_px, cx, cy): return ('photo', id, PCPX[id] / pc_per_px, cx, cy)
