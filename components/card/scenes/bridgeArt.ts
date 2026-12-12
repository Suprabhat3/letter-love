type Ink = CanvasRenderingContext2D;

export function disc(c: Ink, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

export function line(c: Ink, color: string, width: number, ...points: number[]) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

export function star(c: Ink, x: number, y: number, r: number, color = "#ffe391") {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.lineTo(0, -r);
    c.lineTo(r * .22, -r * .22);
    c.rotate(Math.PI / 2);
  }
  c.closePath();
  c.fill();
  c.restore();
}

export function heart(c: Ink, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 1);
  c.bezierCurveTo(-2, -.4, -.6, -1.5, 0, -.6);
  c.bezierCurveTo(.6, -1.5, 2, -.4, 0, 1);
  c.fill();
  c.restore();
}

export function sapling(c: Ink, x: number, y: number, size: number, t: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  line(c, "#513042", 4, 0, 0, -2, -18, 4, -38);
  line(c, "#513042", 2, -1, -16, -12, -26, -11, -35);
  line(c, "#513042", 2, -1, -23, 13, -32);
  for (let i = 0; i < 34; i++) {
    const radius = Math.sqrt(i) * 3.2;
    heart(c, radius * Math.cos(i * 2.4) + Math.sin(t + i), -40 + radius * Math.sin(i * 2.4),
      6, ["#ec4e79", "#ff9d97", "#ffd5ab", "#fe7b83"][i % 4]);
  }
  c.restore();
}

// Feet are the pivot. Both travellers look along the bridge, even on slopes.
export function traveller(c: Ink, x: number, y: number, size: number, facing: number,
  coat: string, time: number, moving: boolean, waving: boolean, hugging: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(size * facing, size);
  const stride = moving ? Math.sin(time * 12) : 0;
  const dark = "#25182c", skin = "#ffcd99";
  c.shadowColor = "#12082777";
  c.shadowBlur = 4;
  for (const side of [-1, 1]) {
    const foot = (4 + stride * 4) * side;
    line(c, dark, 5, side * 3, -12, foot, -2, foot + 2, -2);
  }
  c.translate(0, moving ? -Math.abs(stride) * 2 : Math.sin(time * 2) * .6);
  line(c, "#ffcb67", 4, -4, -24, -15, -20, -22, -21 + Math.sin(time * 4) * 2);
  c.fillStyle = coat;
  c.beginPath();
  c.roundRect(-9, -27, 18, 19, [8, 8, 3, 3]);
  c.fill();
  c.shadowBlur = 0;
  for (const py of [-18, -13]) disc(c, 4, py, 1.1, "#fff3b9");
  disc(c, 0, -36, 13, dark);
  disc(c, 3, -35, 10.8, skin);
  disc(c, -6, -42, 6, dark);
  disc(c, 1, -44, 5.5, dark);
  disc(c, -6, -34, 2.3, skin);
  disc(c, 1, -32, 2.1, "#ff9581");
  for (const eye of [3, 11]) {
    if (hugging || time % 4 > 3.86) line(c, dark, 1, eye - 1, -35, eye + 1, -35);
    else disc(c, eye, -35, 1.25, dark);
  }
  line(c, dark, .9, 6, -31, 7, -30, 9, -31);
  line(c, coat, 7, -12, -44, 10, -46);
  disc(c, -5, -50, 6, coat);
  disc(c, -7, -56, 3.8, "#ffebc1");
  line(c, "#ffca65", 5, -8, -25, 8, -24);
  const handX = hugging ? 14 : waving ? 17 + Math.sin(time * 10) * 4 : 10 - stride * 5;
  const handY = hugging ? -17 : waving ? -33 : -13;
  line(c, coat, 5, 6, -20, handX, handY);
  disc(c, handX, handY, 2.9, skin);
  c.restore();
}

export function bell(c: Ink, x: number, y: number, size: number, swing: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  line(c, "#613c34", 5, 14, 0, 14, -45, -8, -45);
  c.translate(0, -45);
  c.rotate(swing);
  line(c, "#ffdc7d", 2, 0, 0, 0, 12);
  disc(c, 0, 25, 4, "#ffbb43");
  c.fillStyle = "#ffc65f";
  c.beginPath();
  c.moveTo(-11, 24);
  c.bezierCurveTo(-6, 18, -10, 9, 0, 9);
  c.bezierCurveTo(10, 9, 6, 18, 11, 24);
  c.fill();
  line(c, "#fff5b6", 2, -11, 24, 11, 24);
  line(c, "#fff5b6", 2, -4, 15, -5, 20);
  c.restore();
}

export function plane(c: Ink, x: number, y: number, size: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(angle);
  c.fillStyle = "#fffae4";
  c.beginPath();
  c.moveTo(-20, -6);
  c.lineTo(18, -11);
  c.lineTo(8, 0);
  c.lineTo(14, 13);
  c.fill();
  line(c, "#ba90a2", 1.5, -19, -6, 7, 0, 14, 10);
  heart(c, 5, -6, 3, "#eb5d78");
  c.restore();
}
