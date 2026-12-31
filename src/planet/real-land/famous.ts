// Land from the real Earth (Map Studio, D4040): places left out, because they are known at a glance: a planet with
// Italy's boot on it, turned or not, is no invented planet (the user's wish, D4039). A first list: the great shapes, and of
// the largest the parts that are known by themselves (half of Britain is still Scotland).

/** How much of an outline's round may lie on one piece, and how much of a landmark's. */
export const OUTLINE_SHARE = 0.4, LANDMARK_SHARE = 0.3;
/** An outline: its middle (degrees) and how far it reaches (km). Left out where more than that share of it would lie on one piece. */
export const OUTLINES: ReadonlyArray<readonly [name: string, lon: number, lat: number, km: number]> = [
  // Europe and the lands round the Mediterranean
  ['Italy', 13, 41.8, 480], ['Sicily', 14.2, 37.5, 170], ['Italy’s heel and toe', 16.8, 39.8, 210], ['Sardinia and Corsica', 9.1, 41, 260], ['Britain and Ireland', -4, 54.5, 480], ['Ireland', -8, 53.4, 210], ['Scotland', -4.6, 57.3, 220], ['Wales and Cornwall', -4, 51.4, 200], ['Iceland', -18.7, 65, 240],
  ['Iberia', -4, 40, 520], ['Denmark', 10.5, 56, 200], ['the Netherlands', 5.3, 52.5, 170], ['Greece', 23, 38.3, 280], ['Crete', 24.9, 35.2, 140], ['Cyprus', 33.2, 35, 130],
  ['the Alps', 9.8, 46, 340], ['the Carpathians’ ring', 21.5, 47.2, 360], ['the Baltic’s gulfs', 22, 60, 420], ['the Gulf of Bothnia', 20.5, 63, 300], ['the lakes Ladoga and Onega', 33.3, 61.3, 220], ['the lakes Vänern and Vättern', 13.8, 58.6, 130], ['the Peloponnese', 22.3, 37.6, 130], ['Brittany', -2.3, 48.6, 230], ['Chalkidiki’s three fingers', 23.8, 40.2, 100], ['the White Sea', 38, 65.6, 260], ['Kola', 36, 67.6, 260],
  ['Crimea', 34.3, 45.3, 180], ['the Black Sea', 35, 43.2, 480], ['the Bosporus and Marmara', 28.3, 40.7, 150], ['Gibraltar', -5.5, 35.8, 200],
  // Asia
  ['the Himalaya and the Ganges plain', 84, 28.6, 560], ['the Tarim basin', 82.5, 39, 460], ['Malaya', 102, 4.2, 380], ['Malaya’s end', 103, 2.4, 230], ['Sumatra', 101.5, -0.7, 520], ['Java', 110, -7.3, 460], ['the west of Java', 107.3, -6.9, 200], ['the east of Java and Bali', 113.4, -7.9, 220], ['Luzon', 121.2, 16.4, 300], ['Mindanao', 124.9, 7.8, 250], ['the Bohai', 120.3, 38.4, 330], ['Sakhalin', 143, 50, 420], ['the south of Sakhalin', 142.8, 47.2, 180],
  ['the Caspian Sea', 51, 42, 450], ['Baku’s cape', 50, 40.4, 130], ['the Aral Sea', 60, 45, 220], ['the Sea of Azov', 36.8, 46, 180], ['Lake Balkhash', 75, 46.2, 250], ['Issyk-Kul', 77.3, 42.4, 110], ['Lake Van', 43, 38.6, 70], ['Lake Urmia', 45.4, 37.6, 90], ['Sinai', 34, 29, 200], ['the Dead Sea', 35.5, 31.8, 110], ['the Persian Gulf', 52, 26.8, 380], ['Qatar', 51.2, 25.3, 110], ['Hormuz', 56.4, 26.3, 160], ['Kathiawar and Kutch', 70.4, 22.2, 250],
  ['the south of India', 78, 12, 420], ['India’s end', 77.8, 9.6, 220], ['Sri Lanka', 80.7, 7.7, 190], ['Korea', 127.5, 37.3, 340], ['Honshu', 138, 36.5, 480], ['Tokyo Bay and Izu', 139.4, 35.2, 130], ['Shikoku and the Inland Sea', 133.8, 34, 220], ['Hokkaido', 143, 43.4, 220], ['Kyushu', 131, 32.8, 170],
  ['Taiwan', 121, 23.7, 180], ['Hainan', 109.8, 19.2, 130], ['Sulawesi', 121.3, -2, 380], ['Borneo', 114, 1, 520], ['Halmahera', 128, 1, 170], ['the Bird’s Head of New Guinea', 133, -2, 230], ['the tail of New Guinea', 148.4, -8.8, 300],
  ['Kamchatka', 159, 55.5, 480], ['Kamchatka’s end', 157.6, 52.6, 220], ['Lake Baikal', 108, 53.5, 300], ['the Gulf of Ob', 73.5, 68.5, 380], ['the Lena’s delta', 126.4, 72.8, 150], ['the Gulf of Thailand', 100.8, 11, 340], ['Shandong', 121, 37, 220], ['Novaya Zemlya', 58, 74, 420],
  // Africa
  ['the Nile’s delta', 31, 30.8, 150], ['the Niger’s delta', 6, 4.9, 180], ['the Cape of Good Hope', 18.8, -34, 130],
  ['the Horn of Africa', 49, 9.5, 280], ['Madagascar', 46.7, -19, 480], ['the Red Sea’s mouth', 43, 13, 180], ['the Red Sea', 38, 21.5, 500], ['its north', 35.4, 25.8, 260], ['its south', 40.2, 18.2, 280], ['Lake Turkana', 36, 3.6, 150], ['Lake Victoria', 33, -1, 220], ['Lake Tanganyika', 29.7, -6.3, 300], ['Lake Malawi', 34.5, -12, 260],
  // Oceania
  ['Spencer Gulf', 137, -34.4, 250],
  ['Tasmania', 146.6, -42, 200], ['Cape York', 142.5, -13.5, 320], ['Arnhem Land', 134, -13, 300], ['the Gulf of Carpentaria', 139.3, -14.5, 480], ['New Zealand, north', 175.7, -38.8, 320], ['New Zealand, south', 170.5, -44, 360], ['Cook Strait', 174.2, -41.2, 150], ['Auckland’s neck', 174.7, -36.4, 160], ['New Caledonia', 165.5, -21.3, 200],
  // The Americas
  ['California’s great valley', -120.6, 37.6, 380], ['its south', -119.6, 36.2, 180], ['its north', -122, 39.4, 160], ['the Mississippi’s delta', -90, 29.6, 160], ['James Bay', -80.5, 53, 260], ['the Bering Strait', -168, 65.6, 260], ['Panama', -80, 8.7, 250], ['Lake Nicaragua', -85.4, 11.6, 130],
  ['Maracaibo', -71.4, 10, 220], ['the Amazon’s mouth', -50, -0.6, 230], ['the River Plate', -57.5, -35, 220],
  ['Florida', -81.7, 28, 330], ['Florida’s end', -81, 26.2, 180], ['Baja California', -112.5, 27, 520], ['Baja California’s end', -110.3, 24, 220], ['the head of its gulf', -114.2, 31, 170], ['Cuba', -79, 21.7, 450], ['the west of Cuba', -82, 22.4, 210], ['the east of Cuba', -76.4, 20.8, 190], ['Hispaniola', -71, 19, 290], ['Jamaica', -77.3, 18.1, 110], ['Puerto Rico', -66.5, 18.2, 90], ['Yucatan', -89, 20, 330],
  ['Newfoundland', -56, 48.7, 270], ['Nova Scotia', -63.3, 45.3, 230], ['the Great Lakes', -84.5, 45, 480], ['Lake Superior', -87.6, 47.8, 260], ['Lake Michigan', -87, 43.9, 230], ['Lake Huron', -82, 44.8, 210], ['Lake Erie and Lake Ontario', -79.8, 42.9, 250], ['Cape Cod and Long Island', -71.3, 41.4, 150], ['the Chesapeake', -76.2, 38, 150],
  ['Vancouver Island', -125.8, 49.7, 230], ['Puget Sound', -122.6, 47.8, 110], ['San Francisco Bay', -122.2, 37.8, 80], ['Tierra del Fuego', -69.5, -54, 260], ['the Great Salt Lake', -112.5, 41.1, 110], ['Lake Titicaca', -69.4, -15.8, 130],
  ['Lake Winnipeg', -97.8, 52.3, 230], ['the Great Bear Lake', -121, 66, 170], ['the Great Slave Lake', -114, 61.8, 220], ['the Manicouagan ring', -68.7, 51.4, 60], ['the Grand Canyon', -112.3, 36.2, 110],
  ['Hawaii', -157.5, 20.7, 300], ['the Galapagos', -91, -0.5, 150],
];

/** Single mountains and marks known by themselves: left out wherever they would lie on a piece. */
export const LANDMARKS: ReadonlyArray<readonly [name: string, lon: number, lat: number, km: number]> = [
  ['Fuji', 138.73, 35.36, 30], ['Kilimanjaro', 37.35, -3.07, 45], ['Etna', 15, 37.75, 30], ['Vesuvius', 14.43, 40.82, 20], ['Teide', -16.64, 28.27, 45], ['Ararat', 44.3, 39.7, 30],
  ['Rainier', -121.76, 46.85, 30], ['Saint Helens', -122.19, 46.2, 20], ['Shasta', -122.2, 41.41, 30], ['Crater Lake', -122.1, 42.94, 20], ['Cotopaxi', -78.44, -0.68, 25], ['Elbrus', 42.44, 43.35, 25],
  ['Taranaki', 174.06, -39.3, 30], ['Uluru', 131.04, -25.34, 12], ['Lake Toba', 98.8, 2.65, 55], ['Ngorongoro', 35.58, -3.2, 25], ['the Eye of the Sahara', -11.4, 21.12, 35], ['Mount Erebus', 167.17, -77.53, 40],
];
