# The two study sheets of real photographs (pieces only; the whole photographs stay in the scratch folder).
from sheet import sheet
O='/home/user/MapMaker/docs/research/galaxy-look/'
P=lambda id,sc,cx=0.5,cy=0.5:('photo',id,sc,cx,cy)
foot='Pieces of public photographs for study only: ESA/Hubble, ESO, ESA/Webb (CC BY 4.0); credits in README.md. Nothing of them goes into the app.'
sheet(O+'study-1-from-above.jpg','What real galaxies look like, 1: from above, whole and close','Each piece shows one fact a made galaxy must show. Whole views are at the map\'s scale (a galaxy about 1,100 pixels across).',[
 (P('heic0506a',0.16,0.36,0.5),'M51, whole','A dust lane on the inner edge of each arm; spurs leave it and cross to the next arm; pink knots on the lane; smooth cream light under all.'),
 (P('heic0506a',0.5,0.43,0.38),'M51, close','The lane is a band of ragged threads, not a line. Pink knots are ragged, unequal, with white hearts. Grain everywhere.'),
 (P('heic0602a',0.09),'M101, whole','Arms fork, kink and fade. Outer arms are only patches of blue grain. Dust shows only where bright light lies behind.'),
 (P('heic0602a',0.4,0.3,0.72),'M101, outer arm close','Young stars are grains, never blobs: a star cloud is a denser patch of points. Dust here is just a lack of stars.'),
 (P('heic1403a',0.13),'M83, whole','A bar with two dust lanes that curve into the middle; thick ragged lanes; pink and blue side by side along them.'),
 (P('heic1403a',0.45,0.62,0.72),'M83, close','Pink clouds in loose groups of very unequal size, blue grain beside them, dark wisps across them.'),
 (P('opo0501a',0.25),'NGC 1300, whole','A long bar: smooth cream light, thin straight-ish lanes that still wander and fray; arms start at the bar\'s ends.'),
 (P('weic2403c',0.9),'NGC 628 in infrared (Webb)','The dust itself: a foam of holes with bright rims, stretched along the turning. Dark lanes in visible light are this foam\'s walls.'),
 (P('heic0719a',0.42),'M74, middle','Lanes wind right into the middle; the middle climbs smoothly to a small bright heart.'),
 (P('heic1803a',0.42),'NGC 3344','A fleecy inner disc, a ring of young stars, faint ragged outer arms.'),
 (P('potw1542a',1.3),'M94, middle','A ring of blue knots round a smooth cream middle with fine dust spirals.'),
 (P('heic0706a',0.3,0.52,0.5),'NGC 1672','Bar lanes, a bright little ring at the heart, pink knots where the arms begin.'),
],4,T=(470,470),foot=foot)
sheet(O+'study-2-tilted-edge-kinds.jpg','What real galaxies look like, 2: tilted, edge on, and the other kinds','Near side and far side differ; edge on, the dust is a lumpy lane thinner than the stars; not every galaxy is a spiral.',[
 (P('potw1535a',0.25),'M63, tilted','Dust is dark brown fibres on the near side (right and below), almost unseen on the far side.'),
 (P('heic1104a',0.3),'NGC 2841, tilted','A fleecy disc: hundreds of short dusty arcs, no long arm. The smooth middle shines through the near side\'s dust.'),
 (P('opo9925a',0.6),'NGC 4414, tilted','Brown dust patches over cream light; blue-white knots on the rim.'),
 (P('heic1302a',0.14),'M106, tilted','The middle\'s glare; dust lanes strongest just in front of it.'),
 (P('eso0525a',0.6),'NGC 4565, edge on','A thin dark lumpy lane; a boxy glow above and below; the lane ends before the stars do.'),
 (P('opo0107a',0.9),'NGC 4013, edge on, close','The lane is clouds and wisps with brown translucent edges; blue knots peep through.'),
 (P('potw1220a',0.3),'An edge-on spiral (potw1220a), close','Chimneys and wisps rise out of the lane. Nothing is a straight edge.'),
 (P('opo0328a',0.12),'M104, nearly edge on','A ring of dust seen at a low slant: sharp near edge, the far side hidden behind the great glow.'),
 (P('heic0905a',0.8,0.5,0.55),'NGC 7049, lens-shaped','Smooth glow; thin rings of dust fibres, seen on the near side only.'),
 (P('opo0624a',0.45),'NGC 5866, lens-shaped, edge on','A razor lane with fine hairs standing off it; blue light just at the lane.'),
 (P('heic0711a',0.2),'NGC 4449, ragged','Clouds of blue grain and pink knots without order; dark wisps.'),
 (P('heic0604a',0.18),'M82, starburst','Brown fibres across a white disc; red filaments blown out of the plane.'),
 (P('eso0024a',0.9),'NGC 1316, round','A smooth round glow with a few dust wisps near the heart.'),
 (P('opo0221a',0.42),'Hoag\'s Object, ringed','A yellow round middle, a gap, a ring of blue knots.'),
 (P('heic1513a',0.4),'NGC 6503, steeply tilted','Pink and blue knots strung through brown dust at a steep slant; no flat sheet anywhere.'),
 (P('heic1110a',0.35),'Centaurus A, close','Dust seen from the side against a glow: ragged, layered, with lit edges.'),
],4,T=(470,400),foot=foot)
