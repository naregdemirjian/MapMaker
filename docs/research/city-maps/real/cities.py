"""Whole cities to measure: (id, name, family, lat, lon of the centre).

Each is read as a square of 50 km round its centre: the largest city map of the design. The centre is the old or
the business centre, set by hand. The families are how the main roads are laid out as a whole; each is checked by
its picture and its numbers.
"""
HALF = 25000  # metres: half the side of the square

CITIES = [
    # one grid
    ('chicago', 'Chicago', 'One grid', 41.8790, -87.6300),
    ('phoenix', 'Phoenix', 'One grid', 33.4484, -112.0740),
    ('toronto', 'Toronto', 'One grid', 43.6525, -79.3832),
    ('beijing', 'Beijing', 'One grid', 39.9163, 116.3972),
    # rings and spokes
    ('moscow', 'Moscow', 'Rings and spokes', 55.7539, 37.6208),
    ('paris', 'Paris', 'Rings and spokes', 48.8566, 2.3470),
    ('milan', 'Milan', 'Rings and spokes', 45.4642, 9.1900),
    ('houston', 'Houston', 'Rings and spokes', 29.7604, -95.3698),
    # grown along old roads
    ('london', 'London', 'Grown along old roads', 51.5080, -0.1280),
    ('tokyo', 'Tokyo', 'Grown along old roads', 35.6812, 139.7671),
    ('sao_paulo', 'São Paulo', 'Grown along old roads', -23.5505, -46.6340),
    ('rome', 'Rome', 'Grown along old roads', 41.8960, 12.4830),
    # shaped by the land
    ('rio', 'Rio de Janeiro', 'Shaped by the land', -22.9068, -43.1800),
    ('hong_kong', 'Hong Kong', 'Shaped by the land', 22.2850, 114.1580),
    ('istanbul', 'Istanbul', 'Shaped by the land', 41.0130, 28.9750),
    ('dubai', 'Dubai', 'Shaped by the land', 25.2000, 55.2740),
    # planned as a whole
    ('brasilia', 'Brasília', 'Planned as a whole', -15.7940, -47.8825),
    ('canberra', 'Canberra', 'Planned as a whole', -35.2930, 149.1270),
    ('washington', 'Washington', 'Planned as a whole', 38.8950, -77.0365),
    ('islamabad', 'Islamabad', 'Planned as a whole', 33.7000, 73.0500),
    # several forms at once
    ('buenos_aires', 'Buenos Aires', 'Several forms at once', -34.6083, -58.3712),
    ('melbourne', 'Melbourne', 'Several forms at once', -37.8136, 144.9631),
    ('barcelona', 'Barcelona', 'Several forms at once', 41.3870, 2.1700),
    ('los_angeles', 'Los Angeles', 'Several forms at once', 34.0500, -118.2500),
]
