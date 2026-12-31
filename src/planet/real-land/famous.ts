// Land from the real Earth (Map Studio, D4040): places left out, because they are known at a glance: a planet with
// Italy's boot on it, turned or not, is no invented planet (the user's wish, D4039). A first short list.

/** An outline: its middle (degrees) and how far it reaches (km). Left out where most of it would lie on one piece. */
export const OUTLINES: ReadonlyArray<readonly [name: string, lon: number, lat: number, km: number]> = [
  // Europe and the lands round the Mediterranean
  ['Italy', 13, 41.8, 480], ['Sicily', 14.2, 37.5, 170], ['Sardinia and Corsica', 9.1, 41, 260], ['Britain and Ireland', -4, 54.5, 480], ['Iceland', -18.7, 65, 240],
  ['Iberia', -4, 40, 520], ['Denmark', 10.5, 56, 200], ['the Netherlands', 5.3, 52.5, 170], ['Greece', 23, 38.3, 280], ['Crete', 24.9, 35.2, 140], ['Cyprus', 33.2, 35, 130],
  ['the Alps', 9.8, 46, 340], ['the Carpathians’ ring', 21.5, 47.2, 360], ['the Baltic’s gulfs', 22, 60, 420], ['Brittany', -2.3, 48.6, 230],
  ['Crimea', 34.3, 45.3, 180], ['the Black Sea', 35, 43.2, 480], ['the Bosporus and Marmara', 28.3, 40.7, 150], ['Gibraltar', -5.5, 35.8, 200],
  // Asia
  ['the Himalaya and the Ganges plain', 84, 28.6, 560], ['the Tarim basin', 82.5, 39, 460], ['Malaya', 102, 4.2, 380], ['Java', 110, -7.3, 460], ['Luzon', 121.2, 16.4, 300], ['the Bohai', 120.3, 38.4, 330], ['Sakhalin', 143, 50, 420],
  ['the Caspian Sea', 51, 42, 450], ['the Aral Sea', 60, 45, 220], ['Sinai', 34, 29, 200], ['the Dead Sea', 35.5, 31.8, 110], ['the Persian Gulf', 52, 26.8, 380], ['Qatar', 51.2, 25.3, 110],
  ['the south of India', 78, 12, 420], ['Sri Lanka', 80.7, 7.7, 190], ['Korea', 127.5, 37.3, 340], ['Honshu', 138, 36.5, 480], ['Hokkaido', 143, 43.4, 220], ['Kyushu', 131, 32.8, 170],
  ['Taiwan', 121, 23.7, 180], ['Hainan', 109.8, 19.2, 130], ['Sulawesi', 121.3, -2, 380], ['Borneo', 114, 1, 520], ['Halmahera', 128, 1, 170], ['the Bird’s Head of New Guinea', 133, -2, 230],
  ['Kamchatka', 159, 55.5, 480], ['Lake Baikal', 108, 53.5, 300], ['Novaya Zemlya', 58, 74, 420],
  // Africa
  ['the Nile’s delta', 31, 30.8, 150],
  ['the Horn of Africa', 49, 9.5, 280], ['Madagascar', 46.7, -19, 480], ['the Red Sea’s mouth', 43, 13, 180], ['Lake Victoria', 33, -1, 220], ['Lake Tanganyika', 29.7, -6.3, 300], ['Lake Malawi', 34.5, -12, 260],
  // Oceania
  ['Spencer Gulf', 137, -34.4, 250],
  ['Tasmania', 146.6, -42, 200], ['Cape York', 142.5, -13.5, 320], ['Arnhem Land', 134, -13, 300], ['New Zealand, north', 175.7, -38.8, 320], ['New Zealand, south', 170.5, -44, 360], ['New Caledonia', 165.5, -21.3, 200],
  // The Americas
  ['California’s great valley', -120.6, 37.6, 380], ['the Mississippi’s delta', -90, 29.6, 160], ['James Bay', -80.5, 53, 260], ['the Bering Strait', -168, 65.6, 260], ['Panama', -80, 8.7, 250], ['Lake Nicaragua', -85.4, 11.6, 130],
  ['Maracaibo', -71.4, 10, 220], ['the Amazon’s mouth', -50, -0.6, 230], ['the River Plate', -57.5, -35, 220],
  ['Florida', -81.7, 28, 330], ['Baja California', -112.5, 27, 520], ['Cuba', -79, 21.7, 450], ['Hispaniola', -71, 19, 290], ['Jamaica', -77.3, 18.1, 110], ['Puerto Rico', -66.5, 18.2, 90], ['Yucatan', -89, 20, 330],
  ['Newfoundland', -56, 48.7, 270], ['Nova Scotia', -63.3, 45.3, 230], ['the Great Lakes', -84.5, 45, 480], ['Cape Cod and Long Island', -71.3, 41.4, 150], ['the Chesapeake', -76.2, 38, 150],
  ['Vancouver Island', -125.8, 49.7, 230], ['Puget Sound', -122.6, 47.8, 110], ['San Francisco Bay', -122.2, 37.8, 80], ['Tierra del Fuego', -69.5, -54, 260], ['the Great Salt Lake', -112.5, 41.1, 110], ['Lake Titicaca', -69.4, -15.8, 130],
  ['Lake Winnipeg', -97.8, 52.3, 230], ['the Manicouagan ring', -68.7, 51.4, 60], ['the Grand Canyon', -112.3, 36.2, 110],
  ['Hawaii', -157.5, 20.7, 300], ['the Galapagos', -91, -0.5, 150],
];

/** Single mountains and marks known by themselves: left out wherever they would lie on a piece. */
export const LANDMARKS: ReadonlyArray<readonly [name: string, lon: number, lat: number, km: number]> = [
  ['Fuji', 138.73, 35.36, 30], ['Kilimanjaro', 37.35, -3.07, 45], ['Etna', 15, 37.75, 30], ['Vesuvius', 14.43, 40.82, 20], ['Teide', -16.64, 28.27, 45], ['Ararat', 44.3, 39.7, 30],
  ['Rainier', -121.76, 46.85, 30], ['Saint Helens', -122.19, 46.2, 20], ['Shasta', -122.2, 41.41, 30], ['Crater Lake', -122.1, 42.94, 20], ['Cotopaxi', -78.44, -0.68, 25], ['Elbrus', 42.44, 43.35, 25],
  ['Taranaki', 174.06, -39.3, 30], ['Uluru', 131.04, -25.34, 12], ['Lake Toba', 98.8, 2.65, 55], ['Ngorongoro', 35.58, -3.2, 25], ['the Eye of the Sahara', -11.4, 21.12, 35], ['Mount Erebus', 167.17, -77.53, 40],
];
