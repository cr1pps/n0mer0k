// Each entry is measured from the actual square sprite, as percentages:
// [vertical visual center, front bumper x, front bumper y, plate width, rotation].
type CarPlateAnchor=readonly [number,number,number,number,number];
export const carPlateAnchors:Record<string,CarPlateAnchor>={
  "lada_niva": [
    59.4,
    27.9,
    71.9,
    17.2,
    4
  ],
  "uaz_bukhanka": [
    57.4,
    25.2,
    71.7,
    14.8,
    4
  ],
  "vw_transporter_t1": [
    57.8,
    23.6,
    79.7,
    14.1,
    3
  ],
  "bmw_e30": [
    63.7,
    24.4,
    75.4,
    12.7,
    4
  ],
  "ford_mustang_gt": [
    64.5,
    26,
    76,
    16,
    4
  ],
  "toyota_supra_mk4": [
    65,
    25,
    77.5,
    15,
    5
  ],
  "tesla_cybertruck": [
    62.5,
    25.4,
    73,
    14.6,
    4
  ],
  "chevrolet_impala_1967": [
    66.6,
    28.3,
    78.1,
    8.4,
    5
  ],
  "toyota_corolla": [
    49.8,
    23.4,
    62.9,
    15,
    5
  ],
  "vw_golf": [
    49.8,
    23.8,
    65.2,
    15.6,
    5
  ],
  "lada_granta": [
    50,
    23.6,
    63.1,
    17,
    5
  ],
  "mercedes_w124": [
    50,
    24.6,
    61.7,
    15.2,
    4
  ],
  "mazda_mx5_na": [
    50,
    23.4,
    61.9,
    13.7,
    4
  ],
  "audi_rs2": [
    50,
    21.1,
    62.5,
    14.5,
    5
  ],
  "nissan_skyline_r34": [
    50,
    23,
    63.1,
    14.5,
    5
  ],
  "porsche_911_gt3_rs": [
    49.8,
    23.8,
    62.5,
    14.8,
    4
  ],
  "honda_nsx_na1": [
    50,
    22.5,
    63.1,
    14.1,
    4
  ],
  "ferrari_f40": [
    49.8,
    23,
    64.8,
    14.5,
    4
  ],
  "mclaren_f1": [
    50,
    22.3,
    62.1,
    13.7,
    4
  ],
  "porsche_918": [
    50,
    21.3,
    62.1,
    13.1,
    4
  ],
  "lada_vesta": [
    50,
    24.1,
    61.4,
    13.2,
    4
  ],
  "kia_rio": [
    50,
    24.6,
    59.6,
    12.3,
    4
  ],
  "hyundai_solaris": [
    50,
    24.1,
    61.4,
    11.8,
    4
  ],
  "renault_logan": [
    50,
    21.5,
    62.3,
    12.7,
    4
  ],
  "lada_2107": [
    50,
    27.6,
    61,
    12.7,
    3
  ],
  "lada_kalina": [
    50,
    23.7,
    61.4,
    12.7,
    4
  ],
  "volkswagen_polo": [
    50,
    23.7,
    60.5,
    12.7,
    4
  ],
  "skoda_octavia": [
    50,
    24.1,
    61.4,
    13.6,
    4
  ],
  "renault_duster": [
    50,
    25,
    63.6,
    13.6,
    3
  ],
  "toyota_camry_xv70": [
    50,
    24.6,
    62.7,
    13.2,
    4
  ],
  "bmw_e34": [
    50,
    26.3,
    62.7,
    14.5,
    3
  ],
  "mercedes_benz_w140": [
    50,
    27.6,
    62.3,
    14.9,
    4
  ],
  "toyota_mark_ii_jzx90": [
    50,
    25,
    60.1,
    11.8,
    3
  ],
  "honda_civic_ek9": [
    50,
    24.6,
    60.5,
    12.3,
    3
  ],
  "subaru_impreza_wrx": [
    50,
    25.4,
    61.8,
    12.7,
    4
  ],
  "mitsubishi_lancer_evo_ix": [
    50,
    27.6,
    64,
    14.5,
    4
  ],
  "toyota_land_cruiser_100": [
    50,
    25.4,
    60.1,
    13.6,
    3
  ],
  "mazda_rx_7_fd": [
    50,
    24.1,
    61.8,
    13.2,
    4
  ],
  "nissan_gt_r_r35": [
    50,
    26.8,
    63.2,
    12.7,
    4
  ],
  "bmw_m3_e46": [
    50,
    25.4,
    62.7,
    12.3,
    4
  ],
  "bmw_m5_f90": [
    50,
    23.7,
    62.7,
    12.3,
    4
  ],
  "mercedes_amg_g63": [
    50,
    26.3,
    64.9,
    14,
    3
  ],
  "audi_rs6_c8": [
    50,
    24.6,
    63.2,
    14,
    4
  ],
  "dodge_challenger": [
    50,
    28.5,
    61.8,
    14.9,
    3
  ],
  "lamborghini_huracan": [
    50,
    21.1,
    63.6,
    12.3,
    4
  ],
  "chevrolet_corvette_c8": [
    50,
    26.3,
    61.8,
    13.6,
    4
  ],
  "audi_r8": [
    50,
    26.3,
    63.6,
    13.2,
    4
  ],
  "bugatti_chiron": [
    50,
    26.3,
    66.2,
    10.5,
    3
  ],
  "ferrari_laferrari": [
    50,
    25.9,
    62.7,
    11.4,
    4
  ],
  "mclaren_p1": [
    50,
    25.4,
    64.5,
    12.7,
    4
  ],
  "koenigsegg_jesko": [
    50,
    31.1,
    66.2,
    12.3,
    4
  ],
  "mercedes_benz_300_sl": [
    50,
    29.4,
    67.1,
    12.7,
    3
  ],
  "lamborghini_countach": [
    50,
    25.4,
    63.2,
    13.2,
    4
  ],
  "pagani_zonda": [
    50,
    28.9,
    66.2,
    11.4,
    4
  ],
  "porsche_carrera_gt": [
    50,
    26.3,
    64.5,
    12.7,
    4
  ],
  "lamborghini_miura": [
    50,
    26.3,
    61.4,
    13.2,
    4
  ]
};
