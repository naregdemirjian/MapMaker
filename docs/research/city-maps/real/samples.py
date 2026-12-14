"""Real places to measure: (id, name, kind, lat, lon, half-size in metres).

Kinds: a fabric (a part of a city filled with streets and buildings) or a front (a seafront strip).
The centres were chosen by hand for places known for one manner of building; each is checked by its picture.
"""
FABRICS = [
    # id, name, family, lat, lon, half
    ('nyc_ues', 'New York, Upper East Side', 'Row houses and flats, long blocks', 40.7740, -73.9565, 500),
    ('nyc_midtown', 'New York, Midtown', 'Towers on a grid', 40.7549, -73.9840, 500),
    ('chicago_loop', 'Chicago, the Loop', 'Towers on a grid', 41.8810, -87.6300, 500),
    ('hk_mongkok', 'Hong Kong, Mong Kok', 'Towers on a grid', 22.3190, 114.1700, 400),
    ('barcelona', 'Barcelona, Eixample', 'Blocks round courtyards', 41.3915, 2.1630, 500),
    ('paris', 'Paris, 9th', 'Blocks round courtyards', 48.8760, 2.3400, 500),
    ('berlin_pb', 'Berlin, Prenzlauer Berg', 'Blocks round courtyards', 52.5400, 13.4150, 500),
    ('amsterdam_zuid', 'Amsterdam, Rivierenbuurt', 'Blocks round courtyards', 52.3460, 4.9030, 500),
    ('madrid', 'Madrid, Salamanca', 'Blocks round courtyards', 40.4280, -3.6820, 500),
    ('amsterdam_canal', 'Amsterdam, canal belt', 'Old centre', 52.3700, 4.8870, 400),
    ('rome', 'Rome, centre', 'Old centre', 41.8990, 12.4730, 400),
    ('philly_rows', 'Philadelphia, South', 'Row houses', 39.9260, -75.1650, 500),
    ('london_terraces', 'London, Fulham', 'Row houses', 51.4775, -0.2080, 500),
    ('amsterdam_rows', 'Amsterdam, Tuindorp Oostzaan', 'Row houses', 52.4125, 4.8870, 400),
    ('tokyo', 'Tokyo, Koenji', 'Small houses, narrow lanes', 35.7050, 139.6490, 400),
    ('kibera', 'Nairobi, Kibera', 'Small houses, narrow lanes', -1.3138, 36.7864, 300),
    ('chicago_bungalow', 'Chicago, Portage Park', 'Houses on lots, grid', 41.9500, -87.7700, 500),
    ('portland', 'Portland, inner south-east', 'Houses on lots, grid', 45.5180, -122.6350, 500),
    ('lakewood', 'Lakewood, California', 'Houses on lots, grid', 33.8480, -118.1200, 500),
    ('pavillons', 'Les Pavillons-sous-Bois, east of Paris', 'Houses on lots, grid', 48.9050, 2.5080, 500),
    ('auckland', 'Auckland, Sandringham', 'Houses on lots, grid', -36.8900, 174.7400, 500),
    ('valencia_ca', 'Santa Clarita, California', 'Houses on lots, closes', 34.4100, -118.5550, 600),
    ('auckland_closes', 'Auckland, Dannemora', 'Houses on lots, closes', -36.9270, 174.9190, 500),
    ('stuy_town', 'New York, Stuyvesant Town', 'Slabs and towers in open ground', 40.7325, -73.9778, 300),
    ('brasilia', 'Brasília, south wing', 'Slabs and towers in open ground', -15.8152, -47.8987, 500),
    ('berlin_marzahn', 'Berlin, Marzahn', 'Slabs and towers in open ground', 52.5450, 13.5650, 600),
    ('singapore', 'Singapore, Toa Payoh', 'Slabs and towers in open ground', 1.3340, 103.8500, 500),
    ('moscow', 'Moscow, Yasenevo', 'Slabs and towers in open ground', 55.6050, 37.5350, 600),
    ('vernon', 'Los Angeles, Vernon', 'Sheds and yards', 34.0050, -118.2150, 700),
    ('lakewood_mall', 'Lakewood Center, California', 'Big stores and car parks', 33.8500, -118.1410, 350),
    ('del_amo', 'Torrance, Del Amo', 'Big stores and car parks', 33.8310, -118.3500, 400),
]

FRONTS = [
    # id, name, lat, lon, half
    ('nice', 'Nice, Promenade des Anglais', 43.6945, 7.2580, 500),
    ('barceloneta', 'Barcelona, Barceloneta', 41.3780, 2.1920, 500),
    ('copacabana', 'Rio de Janeiro, Copacabana', -22.9710, -43.1830, 500),
    ('miami', 'Miami Beach, South Beach', 25.7810, -80.1300, 500),
    ('brighton', 'Brighton', 50.8200, -0.1450, 500),
    ('santa_monica', 'Santa Monica', 34.0080, -118.4950, 600),
    ('tel_aviv', 'Tel Aviv', 32.0800, 34.7670, 500),
    ('bondi', 'Sydney, Bondi', -33.8910, 151.2760, 500),
    ('havana', 'Havana, Malecón', 23.1435, -82.3660, 500),
    ('mumbai', 'Mumbai, Marine Drive', 18.9400, 72.8235, 500),
    ('vancouver', 'Vancouver, English Bay', 49.2870, -123.1430, 500),
    ('san_sebastian', 'San Sebastián, La Concha', 43.3170, -1.9880, 500),
    ('venice_la', 'Los Angeles, Venice', 33.9870, -118.4740, 500),
    ('gold_coast', 'Gold Coast, Surfers Paradise', -28.0010, 153.4310, 500),
]
