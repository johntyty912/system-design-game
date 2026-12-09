const steel = ['#687579', '#414f55', '#28363d'];
const machineColors = {
  traffic: ['#d3abfc', '#8677b7', '#4b4371'],
  lb: ['#ffdc8e', '#d29a50', '#8c5937'],
  app: ['#9cd7f7', '#5293b6', '#306583'],
  cache: ['#ffd78d', '#c98e46', '#8a5735'],
  db: ['#afe7c8', '#548f80', '#32685e'],
  replica: ['#b9e8d7', '#649e94', '#406962'],
  shard: ['#f8b49c', '#ba775f', '#784c41'],
};

function polygon(ctx, color, ...points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function rect(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function block(ctx, x, y, width, depth, height, colors) {
  const shear = depth * 0.82;
  polygon(ctx, colors[1], [x, y - height], [x + width, y - height], [x + width, y], [x, y]);
  polygon(ctx, colors[2], [x + width, y - height], [x + width + shear, y - depth - height],
    [x + width + shear, y - depth], [x + width, y]);
  polygon(ctx, colors[0], [x, y - height], [x + shear, y - depth - height],
    [x + width + shear, y - depth - height], [x + width, y - height]);
}

function oval(ctx, color, x, y, rx, ry) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function tank(ctx, x, y, radius, height, colors) {
  const rise = radius * 0.31;
  oval(ctx, '#25343b', x + 2, y + 2, radius + 3, rise + 2);
  oval(ctx, colors[2], x, y, radius, rise);
  rect(ctx, colors[2], x - radius, y - height, radius * 2, height);
  rect(ctx, colors[1], x - radius + 1, y - height, radius * 1.43, height);
  rect(ctx, '#eaf4d34a', x - radius + 4, y - height + 2, 3, height - 4);
  for (const offset of [0.32, 0.7]) {
    rect(ctx, '#142d3288', x - radius, y - height * offset, radius * 2, 1.3);
    oval(ctx, '#d3ffe636', x, y - height * offset + 1, radius, .8);
  }
  oval(ctx, colors[0], x, y - height, radius, rise);
  oval(ctx, colors[1], x, y - height, radius * 0.59, rise * 0.59);
  oval(ctx, '#f0ffe4c2', x - 2, y - height - 0.8, radius * 0.3, rise * 0.27);
}

function rack(ctx, x, y, colors, offset = 0) {
  block(ctx, x, y, 21, 8, 30, colors);
  for (let row = 0; row < 3; row += 1) {
    rect(ctx, '#203d50', x + 3, y - 25 + row * 7, 15, 5);
    rect(ctx, row === offset ? '#ffe28d' : '#c2efff', x + 5, y - 23 + row * 7, 2, 1.5);
    rect(ctx, '#84acc1', x + 10, y - 23 + row * 7, 5, 1);
  }
  rect(ctx, '#e1fbff99', x + 3, y - 30, 14, 1);
}

export function paintMachine(canvas, type) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 112, 72);
  const colors = machineColors[type];
  oval(ctx, '#0918206b', 57, 62, 42, 8);
  block(ctx, 13, 61, 72, 14, 5, steel);
  rect(ctx, colors[0], 15, 57, 5, 2);
  rect(ctx, colors[0], 77, 57, 5, 2);
  for (const x of [25, 32, 39, 46, 53, 60, 67]) rect(ctx, '#9eacab80', x, 58.5, 3, 1);
  if (type === 'app') {
    rack(ctx, 49, 52, colors, 2);
    rack(ctx, 31, 55, colors, 0);
  }
  if (type === 'db' || type === 'replica') {
    if (type === 'db') {
      tank(ctx, 70, 50, 10, 23, ['#9ac8ab', '#4f806e', '#375a51']);
      tank(ctx, 49, 53, 19, 36, colors);
    } else {
      tank(ctx, 65, 51, 14, 26, colors);
      tank(ctx, 42, 54, 13, 26, colors);
    }
    rect(ctx, '#23353a', 44, 45, 9, 3);
    rect(ctx, '#f1f6a3', 47, 46, 3, 1);
  }
  if (type === 'cache') {
    for (const [x, y, height] of [[58, 49, 21], [42, 52, 28], [25, 55, 18]]) {
      block(ctx, x, y, 14, 9, height, colors);
      for (let column = 0; column < 3; column += 1) rect(ctx, '#764c32', x + 3 + column * 3, y - height + 4, 1, height - 8);
      rect(ctx, '#fff2bc', x + 3, y - height + 2, 8, 1.5);
    }
  }
  if (type === 'traffic') {
    block(ctx, 24, 55, 42, 11, 24, colors);
    rect(ctx, '#2e2a47', 31, 37, 28, 18);
    rect(ctx, '#e9dbff', 32, 35, 26, 2);
    for (let row = 0; row < 4; row += 1) rect(ctx, '#615382', 32, 38 + row * 4, 27, 1.5);
    polygon(ctx, '#f3ce87', [41, 43], [50, 43], [50, 40], [56, 46], [50, 51], [50, 48], [41, 48]);
    block(ctx, 67, 52, 11, 6, 9, ['#dfc8ff', '#776a99', '#51426f']);
  }
  if (type === 'lb' || type === 'shard') {
    block(ctx, 28, 55, 40, 16, 18, colors);
    rect(ctx, '#462e24', 33, 42, 30, 8);
    for (let i = 0; i < 4; i += 1) rect(ctx, i === 0 ? '#ffefbb' : '#84d5bf', 37 + i * 6, 45, 3, 2);
    if (type === 'lb') {
      oval(ctx, '#715037', 56, 29, 16, 6);
      oval(ctx, '#ffffbf', 56, 28, 12, 3.2);
      oval(ctx, '#d9934c', 56, 28, 6, 2);
    } else {
      polygon(ctx, '#793b32', [42, 31], [53, 25], [70, 25], [64, 31], [55, 31], [50, 35]);
      rect(ctx, '#fff0d0', 55, 25, 5, 2);
      rect(ctx, '#fff0d0', 45, 32, 4, 2);
      rect(ctx, '#fff0d0', 64, 26, 5, 2);
    }
  }
}

export function paintFloor(ctx, width, height) {
  const light = ctx.createRadialGradient(width * .48, height * .42, 5, width * .48, height * .52, width * .68);
  light.addColorStop(0, '#455457');
  light.addColorStop(.74, '#2b383d');
  light.addColorStop(1, '#222d33');
  rect(ctx, light, 0, 0, width, height);
  const tile = width < 430 ? 33 : 39;
  for (let x = 16; x < width - 15; x += tile) {
    for (let y = 11; y < height - 15; y += tile) {
      const variation = (x * 3 + y * 11) % 17;
      const tileWidth = Math.min(tile, width - x - 16);
      const tileHeight = Math.min(tile, height - y - 13);
      rect(ctx, variation < 7 ? '#11272c22' : '#becaba09', x, y, tileWidth, tileHeight);
      rect(ctx, '#18292f47', x, y, tileWidth, 1);
      rect(ctx, '#18292f47', x, y, 1, tileHeight);
      for (const [dx, dy] of [[5, 4], [tileWidth - 5, tileHeight - 4]]) {
        if (dx < tileWidth && dy < tileHeight && dx >= 0 && dy >= 0) oval(ctx, '#182a3288', x + dx, y + dy, 1.5, 1);
      }
    }
  }
  for (const x of [7, width - 12]) {
    rect(ctx, '#20262d', x, 12, 5, height - 25);
    for (let y = 16; y < height - 18; y += 13) {
      polygon(ctx, '#c9a75c88', [x, y + 3], [x + 5, y], [x + 5, y + 5], [x, y + 8]);
    }
  }
  rect(ctx, '#17262c', 0, 0, width, 5);
  rect(ctx, '#5b686994', 0, 5, width, 2);
  rect(ctx, '#1a252d', 0, height - 7, width, 7);
  rect(ctx, '#5b686994', 0, height - 9, width, 2);
}
