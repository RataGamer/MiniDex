const SPRITE_BOUNDS = {
  'absol-megaz': { front: [97, 97, 7, 3, 88, 94], back: [97, 103, 8, 6, 90, 102] },
  'barbaracle-mega': { front: [162, 184, 16, 4, 146, 160], back: [160, 182, 19, 1, 142, 161] },
  'baxcalibur-mega': { front: [174, 234, 27, 5, 147, 177], back: [174, 242, 24, 2, 149, 179] },
  'chandelure-mega': { front: [208, 246, 38, 2, 170, 206], back: [192, 256, 34, 2, 158, 195] },
  'chesnaught-mega': { front: [140, 136, 1, 11, 138, 120], back: [145, 145, 8, 21, 137, 126] },
  'chimecho-mega': { front: [136, 136, 8, 5, 129, 127] },
  'crabominable-mega': { back: [144, 144, 7, 4, 137, 142] },
  'darkrai-mega': { front: [165, 203, 2, 32, 163, 131], back: [164, 204, 3, 40, 160, 131] },
  'delphox-mega': { front: [177, 209, 1, 1, 173, 160], back: [192, 192, 13, 22, 182, 178] },
  'dragalge-mega': { back: [171, 159, 3, 9, 169, 155] },
  'drampa-mega': { front: [162, 194, 26, 2, 137, 167], back: [159, 187, 20, 19, 139, 185] },
  'eelektross-mega': { front: [203, 167, 1, 10, 202, 117], back: [187, 223, 2, 50, 185, 135] },
  'excadrill-mega': { front: [172, 180, 7, 28, 165, 114], back: [177, 187, 1, 15, 176, 132] },
  'falinks-mega': { front: [163, 205, 2, 20, 161, 125], back: [162, 218, 2, 31, 160, 132] },
  'floette-mega': { front: [180, 240, 4, 38, 176, 142], back: [209, 253, 2, 41, 207, 152] },
  'garchomp-megaz': { front: [160, 144, 1, 9, 159, 135], back: [152, 144, 3, 20, 149, 125] },
  'glimmora-mega': { front: [169, 169, 4, 4, 165, 164] },
  'golisopod-mega': { front: [107, 127, 2, 2, 105, 105] },
  'golurk-mega': { front: [153, 193, 3, 1, 151, 159], back: [155, 219, 4, 2, 151, 156] },
  'greninja-mega': { front: [169, 129, 19, 10, 160, 99], back: [159, 135, 12, 14, 144, 100] },
  'hawlucha-mega': { front: [126, 132, 3, 15, 123, 99], back: [119, 135, 2, 14, 117, 101] },
  'heatran-mega': { front: [164, 164, 6, 33, 158, 136], back: [155, 195, 11, 27, 144, 126] },
  'lucario-megaz': { front: [110, 114, 7, 2, 103, 112], back: [110, 116, 6, 8, 104, 110] },
  'magearna-mega': { front: [132, 116, 2, 12, 130, 103], back: [129, 119, 2, 20, 127, 109] },
  'malamar-mega': { front: [163, 163, 9, 19, 154, 143], back: [150, 146, 2, 5, 149, 140] },
  'pyroar-mega': { front: [136, 180, 25, 1, 111, 140], back: [144, 150, 27, 2, 117, 144] },
  'raichu-megax': { front: [168, 138, 1, 15, 167, 137], back: [152, 126, 2, 10, 151, 111] },
  'raichu-megay': { front: [139, 175, 3, 26, 136, 109], back: [131, 123, 2, 25, 129, 101] },
  'salamence-mega': { back: [243, 84, 8, 0, 236, 84] },
  'scolipede-mega': { front: [145, 203, 3, 3, 142, 156], back: [160, 198, 1, 8, 159, 168] },
  'scovillain-mega': { back: [106, 106, 7, 10, 99, 97] },
  'scrafty-mega': { front: [86, 92, 14, 2, 72, 89], back: [97, 103, 17, 5, 80, 101] },
  'staraptor-mega': { front: [158, 136, 3, 6, 156, 133], back: [158, 140, 2, 2, 156, 129] },
  'zeraora-mega': { front: [97, 97, 5, 12, 92, 88], back: [98, 96, 2, 12, 96, 84] },
  'zygarde-mega': { front: [198, 306, 22, 2, 176, 198], back: [198, 218, 20, 14, 178, 214] },
};

export function spriteBounds(spriteId, side, width, height) {
  const data = SPRITE_BOUNDS[spriteId]?.[side];
  if (!data || data[0] !== width || data[1] !== height) return { left: 0, top: 0, right: width, bottom: height };
  const [, , left, top, right, bottom] = data;
  return { left, top, right, bottom };
}
