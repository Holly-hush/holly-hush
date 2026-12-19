import type { CSSProperties } from 'react'

type Kind = 'bulb' | 'win' | 'lantern' | 'body' | 'spark'
/** One light or glint: where it sits in the picture (pixels of the picture), and optionally its width as a share of the picture. */
type Item = { k: Kind; x: number; y: number; s?: number }
/** A part of the picture that rocks gently: the same picture cut out around it with a soft edge, turned about a pivot. Pixels of the picture. */
type Sway = { x: number; y: number; rx: number; ry: number; ox: number; oy: number; deg: number; dur: number; delay?: number; solid?: number }
type Scene = { w: number; h: number; items: Item[]; sway?: Sway[]; snow?: { x: number; y: number; w: number; h: number; round?: boolean } | 'all'; snowCount?: number; river?: { x: number; y: number; w: number; h: number } }

const bulbs = (pts: [number, number][], s?: number): Item[] => pts.map(([x, y]) => ({ k: 'bulb', x, y, s }))
const wins = (pts: [number, number][], s?: number): Item[] => pts.map(([x, y]) => ({ k: 'win', x, y, s }))
const sparks = (pts: [number, number][], s?: number): Item[] => pts.map(([x, y]) => ({ k: 'spark', x, y, s }))

/** The pictures that come alive, by file. Positions were read off each picture. */
export const SCENES: Record<string, Scene> = {
  '/art/light/welcome-santa.webp': {
    w: 1672,
    h: 941,
    items: [
      ...bulbs([[1555, 74], [1633, 117], [1662, 150], [1630, 179], [1646, 277], [1620, 315]], 7),
      ...wins([[924, 406], [902, 452]], 7),
    ],
  },
  '/art/light/home-village.webp': {
    w: 510,
    h: 863,
    snow: 'all',
    snowCount: 16,
    items: [
      ...wins([[138, 247], [119, 310], [155, 311], [209, 389], [78, 465], [113, 466], [157, 492], [298, 497], [352, 492]], 8),
      { k: 'lantern', x: 432, y: 348, s: 26 },
      ...sparks([[298, 590], [376, 598], [338, 556]], 7),
    ],
    sway: [{ x: 335, y: 612, rx: 100, ry: 90, ox: 335, oy: 665, deg: 4, dur: 3.4 }],
  },
  '/art/light/my-groups-snowmen.webp': {
    w: 1672, h: 869,
    items: bulbs([[1247, 118], [1322, 135], [1408, 121], [1446, 176], [1527, 150], [1603, 121]], 2.4),
    sway: [
      { x: 1262, y: 480, rx: 150, ry: 235, ox: 1275, oy: 695, deg: 1.2, dur: 4.2 },
      { x: 1520, y: 500, rx: 150, ry: 215, ox: 1510, oy: 695, deg: 1.2, dur: 4.2, delay: -2.1 },
    ],
  },
  '/art/dark/bg-market.webp': {
    w: 1403,
    h: 736,
    items: [
      { k: 'lantern', x: 993, y: 170, s: 18 },
      { k: 'lantern', x: 1165, y: 640, s: 9 },
      { k: 'lantern', x: 1255, y: 650, s: 9 },
      ...bulbs([[1030, 395], [990, 455], [1070, 500], [1010, 545], [1050, 590], [960, 520]], 3),
      ...sparks([[940, 118], [1062, 96], [1040, 232], [1200, 430]], 2.2),
    ],
  },
  '/art/dark/bg-gift.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'lantern', x: 122, y: 525, s: 9 },
      { k: 'lantern', x: 560, y: 565, s: 7 },
      { k: 'lantern', x: 850, y: 575, s: 6 },
      { k: 'lantern', x: 995, y: 625, s: 10 },
      { k: 'lantern', x: 1440, y: 170, s: 11 },
      { k: 'lantern', x: 1600, y: 270, s: 14 },
      ...bulbs([[240, 50], [150, 25], [60, 15], [20, 150]], 2.6),
      ...wins([[740, 470], [830, 445], [690, 492], [780, 500]], 1.8),
      ...sparks([[1250, 345], [1400, 335], [1130, 425], [1060, 360]], 2),
    ],
  },
  '/art/light/bg-globe.jpg': {
    w: 1672,
    h: 941,
    items: [
      { k: 'lantern', x: 1655, y: 590, s: 10 },
      { k: 'body', x: 1327, y: 262, s: 26 },
      ...wins([[1243, 409], [1149, 415], [1447, 404], [1416, 440]], 2.2),
      ...bulbs([[1160, 452], [1644, 185], [1662, 140], [1546, 842]], 2.4),
      ...sparks([[1290, 330], [1230, 360], [1390, 330], [1180, 300], [1440, 250]], 2.2),
    ],
  },
  '/art/light/bg-check.jpg': {
    w: 1344,
    h: 756,
    items: [
      { k: 'lantern', x: 1032, y: 212, s: 9 },
      ...bulbs([[1050, 68], [1118, 56], [1193, 47], [1269, 39], [1319, 31], [1218, 224], [1303, 258], [1261, 308], [1336, 274]], 2),
      ...wins([[1202, 152], [1286, 165]], 2.4),
      ...sparks([[900, 190], [960, 120], [1000, 470], [1100, 520]], 2),
    ],
  },
  '/art/light/bg-village.jpg': {
    w: 1672,
    h: 941,
    items: [
      { k: 'body', x: 1073, y: 284, s: 22 },
      { k: 'lantern', x: 1585, y: 347, s: 11 },
      ...bulbs([[1045, 522], [1087, 415], [1055, 362], [1557, 96], [1609, 70], [1656, 133]], 2.4),
      ...wins([[1207, 425], [1309, 477], [1358, 474], [1212, 482], [967, 575], [1191, 570]], 2.2),
      ...sparks([[1130, 300], [1500, 200], [1030, 460]], 2),
    ],
  },
  '/art/dark/bg-draw.webp': {
    w: 1403,
    h: 736,
    items: [
      { k: 'lantern', x: 1140, y: 159, s: 12 },
      ...bulbs([[982, 27], [1035, 39], [1105, 23], [1175, 14], [1246, 10], [1316, 18], [1386, 23], [1360, 60]], 2.2),
      ...wins([[1085, 120], [1130, 135]], 2.4),
      ...sparks([[1030, 200], [1250, 120], [1180, 330], [1300, 420]], 2.2),
    ],
  },
  '/art/dark/bg-wrap.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'body', x: 1541, y: 478, s: 40 },
      ...wins([[1416, 305], [1473, 305]], 2.4),
      ...bulbs([[780, 80], [900, 100], [1020, 90]], 2.4),
      ...sparks([[1254, 174], [1390, 122], [1567, 226], [1470, 600]], 2.2),
    ],
  },
  '/art/dark/bg-sleigh.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'lantern', x: 1280, y: 651, s: 14 },
      ...bulbs([[1599, 29], [1630, 103], [1641, 150], [1593, 228], [1536, 40], [1180, 540], [1149, 531]], 2.2),
      ...wins([[1447, 390], [1259, 474], [1300, 525]], 2.2),
      ...sparks([[1473, 484], [1560, 485], [1100, 115], [1400, 65]], 2.2),
    ],
  },
  '/art/dark/bg-desk.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'body', x: 1087, y: 515, s: 34 },
      { k: 'lantern', x: 888, y: 101, s: 12 },
      ...sparks([[1380, 500], [1290, 370], [1500, 360], [1160, 640]], 2.2),
    ],
  },
  '/art/light/bg-draw.jpg': {
    w: 1344,
    h: 756,
    items: [
      { k: 'lantern', x: 1032, y: 212, s: 9 },
      ...bulbs([[1050, 68], [1118, 56], [1193, 47], [1269, 39], [1319, 31], [1218, 224], [1303, 258], [1261, 308], [1336, 274]], 2),
      ...wins([[1202, 152], [1286, 165]], 2.4),
      ...sparks([[900, 190], [960, 120], [1000, 470], [1100, 520]], 2),
    ],
  },
  '/art/light/bg-desk.jpg': {
    w: 1672,
    h: 941,
    items: [
      { k: 'body', x: 1437, y: 263, s: 36 },
      ...bulbs([[794, 49], [946, 60], [1097, 62], [1285, 44], [63, 122], [193, 65], [136, 206]], 2.4),
      ...wins([[1196, 326], [1188, 279], [1139, 312]], 2.2),
      ...sparks([[392, 707], [1327, 759], [1400, 480], [900, 300]], 2),
    ],
  },
  '/art/light/bg-note.jpg': {
    w: 1672,
    h: 941,
    items: [
      { k: 'body', x: 1578, y: 520, s: 34 },
      { k: 'lantern', x: 1317, y: 284, s: 9 },
      ...wins([[1273, 308]], 2.4),
      ...sparks([[1180, 430], [1340, 520], [1100, 200], [1450, 330]], 2),
    ],
  },
  '/art/dark/bg-square.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'lantern', x: 1597, y: 317, s: 12 },
      { k: 'lantern', x: 1547, y: 374, s: 9 },
    ],
  },
  '/art/light/bg-square.jpg': {
    w: 1672,
    h: 941,
    items: [
      { k: 'lantern', x: 1596, y: 463, s: 11 },
    ],
  },
  '/art/signin-scene-2.webp': {
    w: 1671,
    h: 869,
    items: [
      { k: 'body', x: 1028, y: 275, s: 24 },
      ...bulbs([[1099, 53], [1170, 14], [1205, 50], [1267, 68], [1313, 14], [1358, 31], [1390, 12], [24, 494], [39, 558], [14, 600], [850, 579], [830, 608]], 2.2),
    ],
  },
  '/art/light/signin-mailbox.jpg': {
    w: 869,
    h: 941,
    items: [
      { k: 'lantern', x: 199, y: 475, s: 11 },
      ...wins([[146, 291], [146, 380], [262, 380], [188, 179], [207, 179]], 2.4),
      ...bulbs([[726, 120], [770, 90]], 2.4),
    ],
  },
  '/art/light/post-office.jpg': {
    w: 910,
    h: 941,
    items: [
      { k: 'lantern', x: 793, y: 341, s: 9 },
      ...wins([[380, 393], [574, 83], [81, 383], [78, 305]], 2.4),
      ...bulbs([[443, 124], [396, 160], [362, 202], [331, 253], [253, 284], [786, 196], [858, 248]], 2.2),
    ],
  },
  '/art/dark/bg-book.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'body', x: 1085, y: 590, s: 46 },
      { k: 'lantern', x: 885, y: 105, s: 14 },
      ...wins([[118, 295], [205, 322], [262, 300], [145, 380]], 2.4),
      ...sparks([[1380, 440], [1290, 310], [1500, 300], [1230, 600], [1180, 690]], 2.2),
    ],
  },
  '/art/dark/bg-globe.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'body', x: 1295, y: 420, s: 36 },
      { k: 'lantern', x: 885, y: 110, s: 11 },
      { k: 'lantern', x: 985, y: 590, s: 11 },
      ...wins([[118, 296], [205, 322], [262, 300], [160, 380]], 2.4),
      ...sparks([[1230, 300], [1400, 335], [1310, 205], [1180, 430], [1440, 250]], 2.2),
    ],
  },
  '/art/dark/bg-village.webp': {
    w: 1672,
    h: 941,
    items: [
      { k: 'lantern', x: 1172, y: 95, s: 13 },
      { k: 'lantern', x: 1073, y: 198, s: 9 },
      { k: 'lantern', x: 98, y: 628, s: 8 },
      { k: 'lantern', x: 410, y: 640, s: 5 },
      { k: 'lantern', x: 1520, y: 835, s: 10 },
      ...bulbs([[190, 100], [290, 50], [400, 20], [60, 235], [1140, 580]], 2.4),
      ...wins([[1175, 522], [1218, 520], [1510, 455], [1515, 552], [365, 520], [115, 515], [650, 585], [1568, 540]], 2.2),
      ...sparks([[1130, 130], [1230, 150], [1090, 230]], 2),
    ],
  },
  '/art/dark/bg-workshop.webp': {
    w: 1344,
    h: 756,
    items: [
      { k: 'lantern', x: 1117, y: 100, s: 16 },
      ...bulbs([[1200, 28], [1250, 18], [1305, 38], [1335, 68], [1138, 252], [1152, 215], [1162, 188], [1334, 250]], 3),
      ...sparks([[1088, 62], [1150, 92], [1108, 148], [1030, 270]], 2.2),
    ],
  },
  '/art/dark/bg-snowmen.webp': {
    w: 1403,
    h: 736,
    items: [],
    sway: [
      { x: 1045, y: 450, rx: 140, ry: 210, ox: 1045, oy: 640, deg: 1.2, dur: 4.2 },
      { x: 1265, y: 470, rx: 140, ry: 200, ox: 1265, oy: 630, deg: 1.2, dur: 4.2, delay: -2.1 },
    ],
  },
  '/art/light/bg-snowmen.jpg': {
    w: 1672,
    h: 940,
    items: bulbs([[1247, 188], [1320, 205], [1409, 192], [1446, 244], [1526, 218], [1603, 190]], 2.4),
    sway: [
      { x: 1255, y: 545, rx: 150, ry: 240, ox: 1275, oy: 760, deg: 1.2, dur: 4.2 },
      { x: 1520, y: 580, rx: 150, ry: 215, ox: 1510, oy: 760, deg: 1.2, dur: 4.2, delay: -2.1 },
    ],
  },
  '/art/light/bg-market.jpg': {
    w: 1600,
    h: 900,
    snow: 'all',
    snowCount: 20,
    items: [
      ...bulbs([[1366, 56], [1432, 36], [1480, 72], [1000, 270], [1090, 240], [1135, 205]], 2.4),
      ...sparks([[1478, 398], [1440, 440], [1510, 440], [1472, 360]], 2.6),
      { k: 'lantern', x: 1272, y: 450, s: 6 },
      { k: 'lantern', x: 1563, y: 358, s: 6 },
    ],
    sway: [
      { x: 1474, y: 415, rx: 90, ry: 95, ox: 1474, oy: 290, deg: 2.2, dur: 3.6 },
      { x: 1384, y: 480, rx: 45, ry: 60, ox: 1384, oy: 380, deg: 2.5, dur: 3.2, delay: -1 },
      { x: 1438, y: 545, rx: 45, ry: 55, ox: 1438, oy: 440, deg: 2.5, dur: 3.8, delay: -2 },
      { x: 1535, y: 555, rx: 45, ry: 55, ox: 1535, oy: 440, deg: 2.5, dur: 3.4, delay: -0.5 },
    ],
  },
  '/art/light/exclusions-snowmen.jpg': {
    w: 536, h: 865, snow: 'all',
    items: bulbs([[71, 49], [163, 79], [267, 95], [375, 130], [477, 149]], 8),
  },
  '/art/light/market.jpg': {
    w: 565, h: 864, snow: 'all',
    items: bulbs([[230, 246], [310, 211], [410, 175], [515, 130]], 10),
  },
  '/art/light/group-square.webp': {
    w: 1602, h: 912,
    items: [
      ...bulbs([[1402, 126], [1386, 240], [1429, 324], [1368, 423], [1453, 482]], 2.8),
      ...wins([[1541, 417], [1536, 167]], 2.4),
    ],
  },
  '/art/light/snow-globe.jpg': {
    w: 558, h: 865,
    snow: { x: 33, y: 129, w: 487, h: 470, round: true },
    items: wins([[261, 421], [291, 450]], 10),
  },
  '/art/light/group-ready.jpg': { w: 134, h: 332, snow: 'all', items: [] },
  '/art/light/train.jpg': { w: 690, h: 864, snow: 'all', items: [] },
  '/art/light/balcony.jpg': { w: 535, h: 867, snow: 'all', items: [] },
  '/art/light/integrity-book.jpg': {
    w: 242, h: 361,
    items: [{ k: 'lantern', x: 201, y: 97, s: 40 }],
  },
  '/art/light/clock-tower.jpg': { w: 123, h: 358, snow: 'all', items: [] },
  '/art/light/workshop.jpg': {
    w: 1672, h: 941, snow: 'all', snowCount: 8,
    items: [{ k: 'lantern', x: 1356, y: 439, s: 7 }],
  },
  '/art/light/workshop-room.jpg': { w: 527, h: 865, items: sparks([[255, 91], [418, 87], [436, 205]]) },
  '/art/light/roulette-workshop.jpg': { w: 533, h: 865, items: sparks([[255, 91], [417, 109], [441, 204]]) },
  '/art/light/draw-workshop.jpg': {
    w: 264, h: 810,
    items: [{ k: 'lantern', x: 130, y: 436, s: 34 }],
  },
  '/art/snowmen-lights.webp': {
    w: 1154,
    h: 1736,
    snow: 'all',
    items: [
      { k: 'body', x: 383, y: 1164, s: 40 },
      { k: 'body', x: 906, y: 1164, s: 40 },
      { k: 'lantern', x: 113, y: 1282, s: 22 },
      ...bulbs([[172, 361], [344, 316], [456, 381], [616, 266], [801, 320], [959, 389], [1091, 351], [150, 140]], 7),
      ...sparks([[300, 700], [560, 640], [700, 540], [850, 700], [260, 900], [700, 940], [520, 1100], [1000, 1000], [180, 1450], [450, 1500], [760, 1520], [980, 1450], [640, 1330], [330, 1340], [1050, 1300], [500, 200]], 3),
    ],
  },
  '/art/dash-tree.webp': {
    w: 736,
    h: 952,
    snow: 'all',
    items: [
      { k: 'spark', x: 367, y: 80, s: 12 },
      { k: 'lantern', x: 90, y: 365, s: 20 },
      { k: 'lantern', x: 186, y: 525, s: 12 },
      { k: 'lantern', x: 563, y: 555, s: 10 },
      { k: 'lantern', x: 707, y: 530, s: 14 },
      ...bulbs([[300, 215], [435, 275], [335, 355], [455, 470], [255, 565], [520, 570], [300, 635], [410, 625], [215, 655], [370, 150], [395, 420], [340, 520]], 5),
      ...wins([[620, 415], [556, 420], [676, 415], [622, 600], [125, 250], [155, 255], [125, 330], [155, 335]], 4),
      ...sparks([[367, 80], [330, 210], [420, 330], [300, 450], [470, 540], [250, 600], [520, 620], [180, 540], [600, 560], [640, 250]], 3),
    ],
  },
  '/art/snowmen-pair.webp': {
    w: 614,
    h: 868,
    snow: 'all',
    items: [
      { k: 'body', x: 190, y: 610 },
      { k: 'body', x: 450, y: 590 },
      { k: 'lantern', x: 46, y: 668 },
      ...bulbs([[183, 90], [239, 127], [323, 139], [413, 100], [497, 143], [561, 173]]),
      ...wins([[240, 267], [262, 268], [312, 263], [337, 263], [403, 232], [313, 238]]),
      ...sparks([[120, 690], [210, 720], [300, 700], [380, 735], [470, 700], [540, 760], [160, 800], [260, 790], [350, 810], [440, 780], [200, 560], [270, 600], [400, 590], [470, 640], [150, 640], [330, 660]]),
    ],
  },
  '/art/market.webp': {
    w: 1100,
    h: 1736,
    snow: 'all',
    items: [
      { k: 'body', x: 365, y: 720, s: 50 },
      { k: 'body', x: 265, y: 195, s: 46 },
      { k: 'lantern', x: 630, y: 1130, s: 24 },
      { k: 'lantern', x: 812, y: 1150, s: 26 },
      { k: 'lantern', x: 212, y: 830, s: 16 },
      { k: 'body', x: 920, y: 860, s: 46 },
      ...wins([[150, 560], [240, 660], [75, 765], [180, 680], [95, 765], [60, 1020], [250, 1000], [530, 815]], 5),
      ...bulbs([[330, 600], [405, 560], [300, 800], [425, 850], [370, 960], [345, 690], [450, 700]], 7),
      ...sparks([[905, 760], [960, 870], [1030, 790], [840, 770], [1010, 860], [900, 960], [420, 270], [160, 100], [60, 390], [330, 480], [470, 1260], [150, 1420], [250, 1560]], 4),
    ],
  },
  '/art/start-scene.webp': {
    w: 1672,
    h: 940,
    river: { x: 640, y: 645, w: 165, h: 135 },
    items: [
      { k: 'body', x: 784, y: 91, s: 13 },
      ...bulbs([[599, 136], [611, 139], [637, 130], [640, 141], [647, 120], [656, 138], [664, 126], [676, 138], [679, 122], [690, 135]], 1.8),
      ...wins([[820, 540], [800, 562], [842, 590], [780, 590], [832, 468], [860, 555]], 2.2),
      ...sparks([[606, 132], [644, 124], [670, 132], [686, 128], [1545, 175], [1600, 330], [1500, 262], [1000, 345], [1190, 300], [1380, 120], [1620, 120], [560, 300], [760, 700], [900, 760]], 1.1),
    ],
  },
  '/art/globe.webp': {
    w: 1400,
    h: 1736,
    snow: { x: 110, y: 120, w: 1030, h: 960, round: true },
    items: [
      { k: 'lantern', x: 65, y: 1040, s: 22 },
      { k: 'body', x: 760, y: 770, s: 36 },
      ...wins([[420, 720], [590, 680], [485, 685], [620, 685], [450, 745]], 4),
      ...bulbs([[890, 540], [1010, 680], [255, 700], [400, 560]], 7),
      ...sparks([[745, 382], [655, 438], [765, 477], [520, 500], [350, 610], [810, 430], [600, 225], [790, 260], [900, 300], [500, 330], [450, 450], [700, 330], [870, 480], [300, 470], [560, 560], [930, 420], [640, 270], [980, 620], [200, 800]], 3),
    ],
  },
}

const pct = (x: number, y: number, sc: Scene): CSSProperties => ({ left: `${(x / sc.w) * 100}%`, top: `${(y / sc.h) * 100}%` })

function Flakes({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <b
          key={i}
          className="flake"
          style={{
            left: `${(((i + 1) * 0.618034) % 1) * 100}%`,
            animationDuration: `${12 + (((i + 1) * 0.56984) % 1) * 12}s`,
            animationDelay: `${-(((i + 1) * 0.324717) % 1) * 24}s`,
            ['--drift' as string]: `${((((i + 1) * 0.465571) % 1) - 0.5) * 60}px`,
          }}
        />
      ))}
    </>
  )
}

/** Lights and glints laid over a picture. Decorative only, and still for anyone who prefers less motion. */
export function SceneGlints({ src }: { src: string }) {
  const sc = SCENES[src]
  if (!sc) return null
  return (
    <div className="glints" aria-hidden="true">
      {sc.sway?.map((s, i) => (
        <img
          key={`sway${i}`}
          className="sway"
          src={src}
          alt=""
          style={{
            maskImage: `radial-gradient(ellipse ${(s.rx / sc.w) * 100}% ${(s.ry / sc.h) * 100}% at ${(s.x / sc.w) * 100}% ${(s.y / sc.h) * 100}%, #000 ${s.solid ?? 55}%, transparent 100%)`,
            WebkitMaskImage: `radial-gradient(ellipse ${(s.rx / sc.w) * 100}% ${(s.ry / sc.h) * 100}% at ${(s.x / sc.w) * 100}% ${(s.y / sc.h) * 100}%, #000 ${s.solid ?? 55}%, transparent 100%)`,
            transformOrigin: `${(s.ox / sc.w) * 100}% ${(s.oy / sc.h) * 100}%`,
            animationDuration: `${s.dur}s`,
            animationDelay: `${s.delay ?? 0}s`,
            ['--deg' as string]: `${s.deg}deg`,
          }}
        />
      ))}
      {sc.items.map((it, i) => (
        <span
          key={i}
          className={it.k === 'spark' ? 'spark' : `glow ${it.k}`}
          style={{
            ...pct(it.x, it.y, sc),
            ...(it.s ? { width: `${it.s}%` } : null),
            animationDelay: `${-((i * 7) % 11) * (it.k === 'spark' ? 0.45 : 0.55)}s`,
            animationDuration: it.k === 'spark' ? `${2.6 + (i % 4) * 0.6}s` : it.k === 'bulb' || it.k === 'win' ? `${3.2 + (i % 3) * 0.7}s` : undefined,
          }}
        />
      ))}
      {sc.river && (
        <div className="river" style={{ left: `${(sc.river.x / sc.w) * 100}%`, top: `${(sc.river.y / sc.h) * 100}%`, width: `${(sc.river.w / sc.w) * 100}%`, height: `${(sc.river.h / sc.h) * 100}%` }}>
          {[8, 22, 36, 50, 63, 76, 88].map((top, i) => (
            <i key={top} style={{ top: `${top}%`, left: `${(i * 37) % 50}%`, width: `${28 + ((i * 13) % 5) * 8}%`, animationDelay: `${-i * 1.1}s`, animationDuration: `${5 + (i % 3) * 1.3}s` }} />
          ))}
        </div>
      )}
      {sc.snow === 'all' && <Flakes count={sc.snowCount ?? 22} />}
      {sc.snow && sc.snow !== 'all' && (
        <div className="globe-snow" style={{ left: `${(sc.snow.x / sc.w) * 100}%`, top: `${(sc.snow.y / sc.h) * 100}%`, width: `${(sc.snow.w / sc.w) * 100}%`, height: `${(sc.snow.h / sc.h) * 100}%` }}>
          <Flakes count={30} />
        </div>
      )}
    </div>
  )
}
