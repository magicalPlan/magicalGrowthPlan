/* 자동 생성. 고치지 말 것. scripts/pack-craft.js 가 배포 직전에 다시 만든다.
   출처: data/craft.js (RCP · CRAFT_SEASON · CRAFT_C_BONUS · MAT_VIL · MAT_DROP · PROD_MAT_DROP) */

"use strict";
const RCP = [
  {
    "id": "r_mana",
    "out": "mana",
    "n": 1,
    "need": {
      "m_shard": 3
    },
    "gold": 10,
    "workshop": 0,
    "note": "파편에 남은 마력을 모아 굳힌다."
  },
  {
    "id": "r_charm",
    "out": "charm",
    "n": 1,
    "need": {
      "m_herb": 1,
      "m_shard": 3
    },
    "gold": 0,
    "workshop": 0,
    "note": "부적에는 희망이 담겨 있다."
  },
  {
    "id": "r_flag",
    "out": "flag",
    "n": 1,
    "need": {
      "m_shard": 2,
      "m_ore": 1
    },
    "gold": 0,
    "workshop": 0,
    "note": "우리 함께 나아가니 두려울 것 없다."
  },
  {
    "id": "r_g2",
    "out": "g2",
    "n": 1,
    "need": {
      "m_herb": 1,
      "m_dew": 1
    },
    "gold": 0,
    "workshop": 0,
    "note": "이 쿠키에는 분명 애정이 있다."
  },
  {
    "id": "r_g4",
    "out": "g4",
    "n": 1,
    "need": {
      "m_dew": 5,
      "m_herb": 2,
      "m_ore": 2
    },
    "gold": 18,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_prism",
    "out": "prism",
    "n": 1,
    "need": {
      "m_shard": 50,
      "m_dew": 30,
      "m_ash": 30,
      "m_ore": 20,
      "m_herb": 20
    },
    "gold": 5000,
    "workshop": 0,
    "note": "이는 당신의 또 다른 가능성."
  },
  {
    "id": "r_vtown",
    "out": "vtown",
    "n": 1,
    "need": {
      "m_ash": 50,
      "m_shard": 30,
      "m_herb": 20,
      "m_crown": 5
    },
    "gold": 0,
    "workshop": 0,
    "note": "시즌마다 한 번만 만들 수 있다."
  },
  {
    "id": "r_license",
    "out": "license",
    "n": 1,
    "need": {
      "bond": 5,
      "m_shard": 60,
      "m_herb": 40,
      "m_ore": 40,
      "m_dew": 30,
      "m_ash": 20
    },
    "gold": 3000,
    "workshop": 0,
    "note": "보내 준 사역마들이 남긴 유대의 증거를 엮어, 더 많은 마수와 계약할 수 있다는 여왕의 허가를 새긴다."
  },
  {
    "id": "r_milk",
    "out": "milk",
    "n": 1,
    "need": {
      "bond": 3,
      "m_shard": 100,
      "m_dew": 30,
      "mana": 30,
      "m_crown": 10
    },
    "gold": 0,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_petcan",
    "out": "petcan",
    "n": 1,
    "need": {
      "m_shard": 30,
      "m_dew": 10
    },
    "gold": 60,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_petfeast",
    "out": "petfeast",
    "n": 1,
    "need": {
      "m_shard": 30,
      "m_dew": 10,
      "m_crown": 3
    },
    "gold": 100,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_trcyan",
    "out": "trcyan",
    "n": 1,
    "need": {
      "m_forest": 20,
      "m_abyss": 3
    },
    "gold": 1000,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_trblue",
    "out": "trblue",
    "n": 1,
    "need": {
      "m_coast": 20,
      "m_abyss": 3
    },
    "gold": 1000,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_trcast",
    "out": "trcast",
    "n": 1,
    "need": {
      "m_valley": 20,
      "m_abyss": 6,
      "bond": 5
    },
    "gold": 1000,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_world",
    "out": "m_world",
    "n": 1,
    "need": {
      "m_forest": 60,
      "m_coast": 60,
      "m_valley": 30,
      "m_abyss": 20,
      "m_crown": 5
    },
    "gold": 4000,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_crown",
    "out": "m_crown",
    "n": 1,
    "need": {
      "pfcandy": 5,
      "m_shard": 30,
      "m_ash": 100
    },
    "gold": 500,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_aspire",
    "out": "m_aspire",
    "n": 1,
    "need": {
      "m_shard": 50,
      "m_ore": 50,
      "m_ash": 100,
      "m_dew": 100,
      "candle": 10
    },
    "gold": 20000,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_rcp",
    "out": "rcp",
    "n": 1,
    "need": {
      "m_world": 1,
      "m_aspire": 1,
      "seal": 20,
      "candle": 10
    },
    "gold": 10000,
    "workshop": 0,
    "note": ""
  },
  {
    "id": "r_purify",
    "out": "m_dew",
    "n": 1,
    "need": {
      "m_ash": 3
    },
    "gold": 10,
    "workshop": 0,
    "note": "절망의 재를 정화해 꿈의 이슬로 되돌린다."
  },
  {
    "id": "r_ncloth",
    "out": "ncloth",
    "n": 1,
    "need": {
      "m_shard": 10
    },
    "gold": 0,
    "workshop": 0,
    "note": "파편을 풀어 밤하늘처럼 짙은 천으로 직조한다. 사역마 장비 제작에 쓴다. 하루 3개까지."
  },
  {
    "id": "r_whet",
    "out": "whet",
    "n": 1,
    "need": {
      "m_ore": 3,
      "m_shard": 2
    },
    "gold": 0,
    "workshop": 1,
    "note": "철광석을 갈아 강화를 지켜 줄 숫돌을 만든다."
  },
  {
    "id": "r_map",
    "out": "map",
    "n": 1,
    "need": {
      "m_shard": 2,
      "m_ash": 1,
      "m_herb": 1
    },
    "gold": 0,
    "workshop": 1,
    "note": "재로 마수의 흔적을 그린 사냥 지도."
  },
  {
    "id": "r_candle",
    "out": "candle",
    "n": 1,
    "need": {
      "m_ash": 2,
      "m_dew": 1
    },
    "gold": 20,
    "workshop": 2,
    "note": "절망과 희망을 함께 태우는 계약의 촛불."
  },
  {
    "id": "r_seal",
    "out": "seal",
    "n": 1,
    "need": {
      "m_dew": 2,
      "m_ore": 2,
      "m_ash": 1
    },
    "gold": 30,
    "workshop": 3,
    "note": "여왕의 인장은 당신을 보증하는 증표가 된다."
  },
  {
    "id": "r_hope",
    "out": "hope",
    "n": 1,
    "need": {
      "m_dew": 5,
      "m_herb": 2,
      "m_shard": 2
    },
    "gold": 45,
    "workshop": 4,
    "note": "모은 꿈과 희망을 한 알의 결정으로 빚는다."
  }
];
const CRAFT_SEASON = {
  "vtown": 1
};
const CRAFT_C_BONUS = 0.15;
const MAT_VIL = {
  "B": "m_herb",
  "D": "m_ash"
};
const MAT_DROP = {
  "x_ok": [
    [
      "m_shard",
      1,
      1
    ],
    [
      "m_shard",
      1,
      0.4
    ],
    [
      "m_herb",
      1,
      0.2
    ],
    [
      "m_ore",
      1,
      0.2
    ]
  ],
  "x_hi": [
    [
      "m_shard",
      1,
      0.6
    ],
    [
      "m_dew",
      1,
      0.15
    ]
  ],
  "x_ab": [
    [
      "m_dew",
      1,
      0.6
    ],
    [
      "m_ash",
      1,
      1
    ],
    [
      "m_abyss",
      [
        1,
        3
      ],
      0.1
    ]
  ],
  "x_fail": [
    [
      "m_ash",
      1,
      1
    ],
    [
      "m_shard",
      1,
      0.3
    ]
  ],
  "x_s1": [
    [
      "m_forest",
      [
        1,
        3
      ],
      0.6
    ]
  ],
  "x_s2": [
    [
      [
        "m_forest",
        "m_coast"
      ],
      [
        1,
        3
      ],
      0.6
    ]
  ],
  "x_s3": [
    [
      [
        "m_forest",
        "m_coast",
        "m_valley"
      ],
      [
        1,
        3
      ],
      0.6
    ]
  ],
  "lh_hr": [
    [
      "m_herb",
      1,
      0.5
    ],
    [
      "m_ore",
      1,
      0.5
    ],
    [
      "m_shard",
      1,
      0.3
    ]
  ],
  "lh_fail": [
    [
      "m_ash",
      2,
      1
    ]
  ],
  "boss": [
    [
      "m_ore",
      1,
      0.3
    ],
    [
      "m_dew",
      1,
      0.2
    ]
  ]
};
const PROD_MAT_DROP = [
  [
    "d_leather",
    0.5
  ],
  [
    "d_syrup",
    0.5
  ],
  [
    "d_metal",
    0.5
  ],
  [
    "d_thread",
    0.5
  ],
  [
    "d_glitter",
    0.5
  ],
  [
    "d_harmotion",
    0.5
  ],
  [
    "d_bighorn",
    0.5
  ]
];
const RCP_BY_ID = {
  "r_mana": {
    "id": "r_mana",
    "out": "mana",
    "n": 1,
    "need": {
      "m_shard": 3
    },
    "gold": 10,
    "workshop": 0,
    "note": "파편에 남은 마력을 모아 굳힌다."
  },
  "r_charm": {
    "id": "r_charm",
    "out": "charm",
    "n": 1,
    "need": {
      "m_herb": 1,
      "m_shard": 3
    },
    "gold": 0,
    "workshop": 0,
    "note": "부적에는 희망이 담겨 있다."
  },
  "r_flag": {
    "id": "r_flag",
    "out": "flag",
    "n": 1,
    "need": {
      "m_shard": 2,
      "m_ore": 1
    },
    "gold": 0,
    "workshop": 0,
    "note": "우리 함께 나아가니 두려울 것 없다."
  },
  "r_g2": {
    "id": "r_g2",
    "out": "g2",
    "n": 1,
    "need": {
      "m_herb": 1,
      "m_dew": 1
    },
    "gold": 0,
    "workshop": 0,
    "note": "이 쿠키에는 분명 애정이 있다."
  },
  "r_g4": {
    "id": "r_g4",
    "out": "g4",
    "n": 1,
    "need": {
      "m_dew": 5,
      "m_herb": 2,
      "m_ore": 2
    },
    "gold": 18,
    "workshop": 0,
    "note": ""
  },
  "r_prism": {
    "id": "r_prism",
    "out": "prism",
    "n": 1,
    "need": {
      "m_shard": 50,
      "m_dew": 30,
      "m_ash": 30,
      "m_ore": 20,
      "m_herb": 20
    },
    "gold": 5000,
    "workshop": 0,
    "note": "이는 당신의 또 다른 가능성."
  },
  "r_vtown": {
    "id": "r_vtown",
    "out": "vtown",
    "n": 1,
    "need": {
      "m_ash": 50,
      "m_shard": 30,
      "m_herb": 20,
      "m_crown": 5
    },
    "gold": 0,
    "workshop": 0,
    "note": "시즌마다 한 번만 만들 수 있다."
  },
  "r_license": {
    "id": "r_license",
    "out": "license",
    "n": 1,
    "need": {
      "bond": 5,
      "m_shard": 60,
      "m_herb": 40,
      "m_ore": 40,
      "m_dew": 30,
      "m_ash": 20
    },
    "gold": 3000,
    "workshop": 0,
    "note": "보내 준 사역마들이 남긴 유대의 증거를 엮어, 더 많은 마수와 계약할 수 있다는 여왕의 허가를 새긴다."
  },
  "r_milk": {
    "id": "r_milk",
    "out": "milk",
    "n": 1,
    "need": {
      "bond": 3,
      "m_shard": 100,
      "m_dew": 30,
      "mana": 30,
      "m_crown": 10
    },
    "gold": 0,
    "workshop": 0,
    "note": ""
  },
  "r_petcan": {
    "id": "r_petcan",
    "out": "petcan",
    "n": 1,
    "need": {
      "m_shard": 30,
      "m_dew": 10
    },
    "gold": 60,
    "workshop": 0,
    "note": ""
  },
  "r_petfeast": {
    "id": "r_petfeast",
    "out": "petfeast",
    "n": 1,
    "need": {
      "m_shard": 30,
      "m_dew": 10,
      "m_crown": 3
    },
    "gold": 100,
    "workshop": 0,
    "note": ""
  },
  "r_trcyan": {
    "id": "r_trcyan",
    "out": "trcyan",
    "n": 1,
    "need": {
      "m_forest": 20,
      "m_abyss": 3
    },
    "gold": 1000,
    "workshop": 0,
    "note": ""
  },
  "r_trblue": {
    "id": "r_trblue",
    "out": "trblue",
    "n": 1,
    "need": {
      "m_coast": 20,
      "m_abyss": 3
    },
    "gold": 1000,
    "workshop": 0,
    "note": ""
  },
  "r_trcast": {
    "id": "r_trcast",
    "out": "trcast",
    "n": 1,
    "need": {
      "m_valley": 20,
      "m_abyss": 6,
      "bond": 5
    },
    "gold": 1000,
    "workshop": 0,
    "note": ""
  },
  "r_world": {
    "id": "r_world",
    "out": "m_world",
    "n": 1,
    "need": {
      "m_forest": 60,
      "m_coast": 60,
      "m_valley": 30,
      "m_abyss": 20,
      "m_crown": 5
    },
    "gold": 4000,
    "workshop": 0,
    "note": ""
  },
  "r_crown": {
    "id": "r_crown",
    "out": "m_crown",
    "n": 1,
    "need": {
      "pfcandy": 5,
      "m_shard": 30,
      "m_ash": 100
    },
    "gold": 500,
    "workshop": 0,
    "note": ""
  },
  "r_aspire": {
    "id": "r_aspire",
    "out": "m_aspire",
    "n": 1,
    "need": {
      "m_shard": 50,
      "m_ore": 50,
      "m_ash": 100,
      "m_dew": 100,
      "candle": 10
    },
    "gold": 20000,
    "workshop": 0,
    "note": ""
  },
  "r_rcp": {
    "id": "r_rcp",
    "out": "rcp",
    "n": 1,
    "need": {
      "m_world": 1,
      "m_aspire": 1,
      "seal": 20,
      "candle": 10
    },
    "gold": 10000,
    "workshop": 0,
    "note": ""
  },
  "r_purify": {
    "id": "r_purify",
    "out": "m_dew",
    "n": 1,
    "need": {
      "m_ash": 3
    },
    "gold": 10,
    "workshop": 0,
    "note": "절망의 재를 정화해 꿈의 이슬로 되돌린다."
  },
  "r_ncloth": {
    "id": "r_ncloth",
    "out": "ncloth",
    "n": 1,
    "need": {
      "m_shard": 10
    },
    "gold": 0,
    "workshop": 0,
    "note": "파편을 풀어 밤하늘처럼 짙은 천으로 직조한다. 사역마 장비 제작에 쓴다. 하루 3개까지."
  },
  "r_whet": {
    "id": "r_whet",
    "out": "whet",
    "n": 1,
    "need": {
      "m_ore": 3,
      "m_shard": 2
    },
    "gold": 0,
    "workshop": 1,
    "note": "철광석을 갈아 강화를 지켜 줄 숫돌을 만든다."
  },
  "r_map": {
    "id": "r_map",
    "out": "map",
    "n": 1,
    "need": {
      "m_shard": 2,
      "m_ash": 1,
      "m_herb": 1
    },
    "gold": 0,
    "workshop": 1,
    "note": "재로 마수의 흔적을 그린 사냥 지도."
  },
  "r_candle": {
    "id": "r_candle",
    "out": "candle",
    "n": 1,
    "need": {
      "m_ash": 2,
      "m_dew": 1
    },
    "gold": 20,
    "workshop": 2,
    "note": "절망과 희망을 함께 태우는 계약의 촛불."
  },
  "r_seal": {
    "id": "r_seal",
    "out": "seal",
    "n": 1,
    "need": {
      "m_dew": 2,
      "m_ore": 2,
      "m_ash": 1
    },
    "gold": 30,
    "workshop": 3,
    "note": "여왕의 인장은 당신을 보증하는 증표가 된다."
  },
  "r_hope": {
    "id": "r_hope",
    "out": "hope",
    "n": 1,
    "need": {
      "m_dew": 5,
      "m_herb": 2,
      "m_shard": 2
    },
    "gold": 45,
    "workshop": 4,
    "note": "모은 꿈과 희망을 한 알의 결정으로 빚는다."
  }
};
function recipe(id) {
  return RCP_BY_ID[id] || null;
}
module.exports = {RCP, RCP_BY_ID, CRAFT_SEASON, CRAFT_C_BONUS, MAT_VIL, MAT_DROP, PROD_MAT_DROP, recipe};
