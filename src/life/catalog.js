// Physical motions in survey metres. Each control may move multiple pieces.
// [x, y, z] is the centre of a target for touch and reticle picking.
export function catalog(scheme) {
  const minimal = scheme === 'minimal'
  const list = []
  function add(id, room, name, point, size, props = {}) {
    const item = { id, room, name, point, size, ...props }
    list.push(item)
    return item
  }
  const slide = (dx, dz) => ({ delta: [dx, 0, dz] })
  const pivot = (x, z, turn) => ({ pivot: [x, z], turn })
  const seat = (id, room, name, x, z, yaw, h, point, size) =>
    add(id, room, name, point, size, { seat: [x, z, yaw, h], verb: ['坐下', '起身'] })
  for (const [id, room, name, x, z, dx, dz] of [
    ['door40', 0, '入户门', 4.081, 0.56, 0, -1.02],
    ['door106', 5, '客房门', 10.674, 2.852, 0, -0.804],
    ['door103', 6, '单人房门', 10.333, 2.878, 0, -0.835],
    ['door128', 11, '主卧门', 12.447, 3.166, 0.826, 0],
  ]) {
    add(
      id,
      room,
      name,
      [x + dx / 2, 1.1, z + dz / 2],
      [Math.abs(dx) || 0.09, 2.23, Math.abs(dz) || 0.09],
      {
        ...pivot(x, z, id === 'door103' ? 1 : -1),
        block: true,
        verb: ['关上', '打开'],
      },
    )
  }
  for (const [id, room, name, x, z, dx] of [
    ['studioDoor', 9, '书房移门', 10.701, 4.34, -0.97],
    ['bathDoor', 10, '公卫移门', 5.961, 2.878, 0.818],
    ['suiteDoor', 12, '主卫移门', 15.377, 1.724, -0.765],
  ])
    add(id, room, name, [x, 1.13, z], [id === 'studioDoor' ? 0.965 : 0.82, 2.24, 0.065], {
      ...slide(dx, 0),
      block: true,
      verb: ['关上', '打开'],
    })
  seat('entry', 1, '换鞋凳', 4.29, 1.25, 90, 1.15, [4.23, 0.425, 1.25], [0.36, 0.4, 0.81])
  for (const [room, x, z, angle, w, d, num] of [
    [1, 4.01, 2.244, 1, 1.116, 0.31, 3],
    [11, 15.793, 2.631, -1, 1.714, 0.575, 4],
    [11, 13.688, 2.317, 1, 1.221, 0.46, 3],
  ]) {
    for (let i = 0; i < num; i++) {
      const width = w / num,
        X = x + angle * (d - 0.015),
        Z = z + angle * (width * (i + 0.5) - w / 2),
        dir = i % 2 ? -1 : 1
      add(
        'closet' + Math.floor(x) + '-' + i,
        room,
        (room === 1 ? '鞋柜' : angle === 1 ? '衣帽柜' : '大衣柜') + (i + 1),
        [X, 1.23, Z],
        [0.065, 2.22, width],
        { ...pivot(X, Z + (angle * dir * width) / 2, -dir * 0.93), block: true },
      )
    }
  }
  add('tv', 2, '电视', [8.68, 1.36, 5.74], [0.1, 1.06, 1.84])
  add('reading', 2, '落地灯', minimal ? [6.15, 1, 6.67] : [6.62, 1, 6.88], [0.49, 1.45, 0.42], {
    initial: 1,
  })
  add('pendant', 2, '餐桌吊灯', [3.43, 1.77, 5.33], [0.32, 0.42, 1.58], { initial: 1 })
  add('strip', 2, '灯带', [8.58, 0.52, 5.72], [0.38, 0.12, 3.1], { initial: 1 })
  seat('sofa', 2, '沙发', 6.02, 5.55, 91, 1.15, [5.9, 0.46, 5.6], [1, 0.77, 2.62])
  add(
    'coffee',
    2,
    '茶几',
    minimal ? [7.192, 0.202, 5.45] : [7.21, 0.193, 5.72],
    minimal ? [0.76, 0.36, 1.36] : [0.74, 0.35, 1.19],
    { ...slide(0, -0.38), block: true, verb: ['移开', '归位'] },
  )
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1
    const x = 3.426 + side * (minimal ? 0.615 : 0.658),
      z = 5.334 + (i % 2 ? 1 : -1) * (minimal ? 0.362 : 0.381)
    add('chair' + i, 2, '餐椅' + (i + 1), [x, 0.433, z], [0.53, 0.811, 0.47], {
      ...slide(side * 0.45, 0),
      block: true,
      verb: ['拉开', '推回'],
    })
    seat(
      'dine' + i,
      2,
      '餐位' + (i + 1),
      x + side * 0.45,
      z,
      side === 1 ? -90 : 90,
      1.16,
      null,
      null,
    ).requires = 'chair' + i
  }
  for (let i = 0; i < (minimal ? 4 : 5); i++)
    add(
      'drawer' + i,
      2,
      '电视柜' + (i + 1),
      [8.42, 0.342, minimal ? 4.534 + i * 0.782 : 4.468 + i * 0.618],
      [0.076, 0.193, minimal ? 0.775 : 0.61],
      { ...slide(-0.263, 0), block: true },
    )
  if (minimal)
    for (let i = 0; i < 8; i++) {
      const x = 2.223 + (i % 4) * 0.481,
        z = i > 3 ? 3.494 : 3.504,
        dir = i % 2 ? -1 : 1
      add(
        'buffet' + i,
        2,
        '餐边柜' + (i + 1),
        [x, i > 3 ? 2.041 : 0.429, z],
        [0.475, i > 3 ? 0.932 : 0.73, 0.048],
        { ...pivot(x - dir * 0.232, z, -dir * 0.93), block: i < 4 },
      )
    }
  for (const [id, room, name, x, z, w] of [
    ['shade', 2, '遮光帘', 5.46, 7.05, 3.56],
    ['sheer', 2, '纱帘', 5.46, 7.17, 2.89],
    ['shade10', 5, '客房窗帘', 12.06, 0.2, 2.89],
    ['shade9', 9, '书房窗帘', 10.66, 7.21, 3.08],
    ['shade12', 11, '主卧窗帘', 14.09, 7.21, 3.38],
  ])
    add(id, room, name, [x, 1.23, z], [w, 2.45, 0.17], { curtain: true, verb: ['合上', '拉开'] })
  add('blind', 6, '百叶帘', [8.89, 2.16, 0.675], [1.88, 0.35, 0.086], {
    blind: true,
    verb: ['放下', '升起'],
  })
  for (const [id, x, side] of [
    ['west', 2.866, 1],
    ['east', 7.222, -1],
  ])
    add(id, 3, (side === 1 ? '左' : '右') + '通风窗', [x, 1.73, 9.69], [1, 1.04, 0.11], {
      sash: true,
      ...pivot(x - side * 0.51, 9.688, 0.35 * side),
      block: true,
    })
  seat(
    'bench',
    3,
    minimal ? '阳台长椅' : '阳台休闲椅',
    minimal ? 8.32 : 8.18,
    minimal ? 8.57 : 8.5,
    -83,
    1.16,
    [8.43, 0.397, 8.6],
    [0.72, 0.84, 1.59],
  )
  add('washer', 3, '洗衣机舱门', [0.78, 0.335, 8.88], [0.095, 0.49, 0.49], {
    ...pivot(0.78, 8.65, 0.99),
    block: true,
  })
  add('fridge', 4, '冷藏室', [0.71, 1.348, 4.174], [0.073, 1.16, 0.697], {
    ...pivot(0.71, 3.825, 0.93),
    block: true,
  })
  for (let i = 1; i <= 4; i++)
    for (const top of i < 3 ? [false, true] : [false])
      add(
        'kitchen' + i + (top ? 'U' : 'D'),
        4,
        (i < 3 ? '抽屉' : '储物拉篮') + i + (i < 3 ? (top ? '上' : '下') : ''),
        [0.7, i >= 3 ? 0.464 : top ? 0.642 : 0.268, 4.81 + i * 0.551],
        [0.058, i >= 3 ? 0.7 : 0.33, 0.54],
        { ...slide(0.338, 0), block: true },
      )
  add('hob', 4, '灶台', [0.43, 0.95, 5], [0.49, 0.34, 0.81])
  for (const [id, room, x, y, z, stop] of [
    ['sink', 4, 0.378, 1.115, 6.57, 0.681],
    ['laundry', 3, 0.386, 1.097, 8.167, 0.951],
    ['bathSink', 10, 5.762, 0.973, 2.367, 0.78],
    ['suiteSink', 12, 15.517, 0.973, 1.064, 0.78],
    ['rain', 10, 6.01, 2.053, 1.235, 0],
    ['suiteRain', 12, 14.119, 2.053, 0.71, 0],
  ])
    add(
      id,
      room,
      y > 2 ? '花洒' : '水龙头',
      [x, y > 2 ? 1.41 : y - 0.07, z],
      [0.54, y > 2 ? 1.45 : 0.43, 0.54],
      { stream: [x, y, z, stop] },
    )
  for (const [room, x, z, side] of [
    [10, 5.921, 2.367, 1],
    [12, 15.358, 1.064, -1],
  ])
    for (let i = 0; i < 2; i++)
      add(
        'vanity' + (room === 10 ? 5 : 15) + '-' + i,
        room,
        '浴室柜' + (i + 1),
        [x, 0.376 + 0.203 * i, z],
        [0.06, 0.19, 0.82],
        { ...slide(0.26 * side, 0), block: true },
      )
  for (let i = 0; i < 3; i++)
    add(
      'desk' + i,
      6,
      '书桌抽屉' + (i + 1),
      [9.971, 0.167 + i * 0.226, 0.921],
      [0.055, 0.208, 0.35],
      { ...slide(-0.254, 0), block: true },
    )
  seat('guestBed', 5, '床沿', 11.7, 1.34, 255, 1.24, [12.4, 0.54, 1.12], [1.96, 0.6, 1.2])
  seat('mainBed', 11, '床沿', 13.96, 5.45, 255, 1.24, [14.66, 0.54, 5.515], [2, 0.6, 1.8])
  seat('singleBed', 6, '床沿', 8.6, 1.52, 89, 1.24, [8.27, 0.54, 1.86], [1.05, 0.65, 1.99])
  seat('deskSeat', 6, '书桌椅', 9.66, 1.48, 90, 1.16, [9.67, 0.457, 1.47], [0.47, 0.68, 0.43])
  seat('studioSeat', 9, '办公椅', 11.1, 5.72, 90, 1.17, [11.07, 0.52, 5.72], [0.58, 0.9, 0.59])
  seat('daybed', 9, '沙发床', 9.59, 5.84, 90, 1.2, [9.57, 0.48, 5.94], [0.85, 0.79, 2])
  add('pc', 9, '电脑', [11.85, 1.14, 5.72], [0.1, 0.41, 0.69])
  add('fan', 7, '外机风扇', [9.964, 0.389, -0.19], [0.13, 0.67, 0.82])
  return list
}
