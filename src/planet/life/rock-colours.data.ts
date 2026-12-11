// Bare ground's colours, measured from the real Earth (D280): written by scripts/fit-rock-colours.ts from the Earth's
// photograph (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0) where NASA's MODIS land cover of 2016 says the land is bare,
// with the Global Lithological Map (Hartmann and Moosdorf 2012, CC BY 3.0) for its rock; and inland water where it says
// water (D281). Picture colours (sRGB, 0-255).
import type { BareGroundColours } from './rock-colours.ts';

export const BARE_GROUND: BareGroundColours = {
  mean: [233, 215, 149],
  slope: [
    { slope: 0.000632, colour: [249, 237, 161], share: 0.497 },
    { slope: 0.00316, colour: [240, 219, 148], share: 0.207 },
    { slope: 0.00707, colour: [221, 191, 135], share: 0.122 },
    { slope: 0.0141, colour: [206, 176, 128], share: 0.096 },
    { slope: 0.0283, colour: [190, 164, 125], share: 0.059 },
    { slope: 0.0566, colour: [170, 151, 119], share: 0.019 },
  ],
  rock: {
    su: [236, 220, 153],
    vb: [201, 175, 125],
    ss: [233, 213, 142],
    pb: [223, 196, 140],
    sm: [229, 212, 152],
    sc: [240, 226, 158],
    va: [213, 187, 131],
    mt: [228, 208, 145],
    pa: [214, 195, 142],
    vi: [219, 192, 137],
    py: [225, 202, 145],
    pi: [220, 201, 147],
    ev: [235, 221, 168],
  },
};

/** (D281) Open inland water as photographed: where NASA's land cover says water on land (lakes, wide rivers), away from its shores. */
export const INLAND_WATER: readonly number[] = [53, 65, 71];
