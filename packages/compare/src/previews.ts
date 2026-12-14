import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {PNG} from './png.ts';
import type {Observation} from '../../runner/src/types.ts';

type Image = InstanceType<typeof PNG>;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

// With includeAA enabled, pixelmatch paints changes solid red and all other pixels grayscale.
export function writePreviews(dir: string, key: string, before: Image, after: Image, diff: Image, base?: Observation, head?: Observation) {
  const {width, height} = diff;
  const bounds = head?.bounds;
  const changed = (x: number, y: number) => {
    const i = 4 * (y * width + x);
    return diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0;
  };
  function firstChange(area: Observation['bounds']) {
    const right = Math.min(width, Math.ceil(area.x + area.width));
    const bottom = Math.min(height, Math.ceil(area.y + area.height));
    for (let y = Math.max(0, Math.floor(area.y)); y < bottom; y++) {
      for (let x = Math.max(0, Math.floor(area.x)); x < right; x++) if (changed(x,y)) return {x,y};
    }
    return null;
  }
  const point = (bounds && firstChange(bounds)) ?? firstChange({x:0, y:0, width, height});
  if (!point) throw Error('Pixel difference has no marked region');
  let w = Math.min(width, 180), h = Math.min(height, 74);
  let x0 = clamp(point.x - Math.floor(w/2), 0, width-w);
  let y0 = clamp(point.y - Math.floor(h/2), 0, height-h);
  let gapStart = width, gap = 0;
  if (base?.labelBounds && head?.labelBounds && bounds && firstChange(bounds)) {
    const labels = [base.labelBounds, head.labelBounds];
    const values = [base.bounds, bounds];
    const boxes = [...labels, ...values];
    x0 = clamp(Math.floor(Math.min(...boxes.map(b => b.x))) - 12, 0, width-1);
    y0 = clamp(Math.floor(Math.min(...boxes.map(b => b.y))) - 10, 0, height-1);
    const end = clamp(Math.ceil(Math.max(...boxes.map(b => b.x+b.width))) + 12, x0+1, width);
    h = clamp(Math.ceil(Math.max(...boxes.map(b => b.y+b.height))) + 10, y0+1, height) - y0;
    // Compact the space between the two fields. Both sides use identical source columns.
    gapStart = clamp(Math.ceil(Math.max(...labels.map(b => b.x+b.width))) + 10, x0, end);
    const gapEnd = clamp(Math.floor(Math.min(...values.map(b => b.x))) - 10, gapStart, end);
    gap = gapEnd-gapStart;
    w = end-x0-gap;
  }
  const sourceX = (x: number) => x+x0 < gapStart ? x+x0 : x+x0+gap;
  let xmin = w, xmax = 0, ymin = h, ymax = 0;
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    if (changed(sourceX(x), y+y0)) {
      xmin = Math.min(xmin,x); xmax = Math.max(xmax,x);
      ymin = Math.min(ymin,y); ymax = Math.max(ymax,y);
    }
  }
  xmin = Math.max(0, xmin-5); xmax = Math.min(w-1, xmax+5);
  ymin = Math.max(0, ymin-5); ymax = Math.min(h-1, ymax+5);
  function crop(source: Image, side: string) {
    const out = new PNG({width:w, height:h});
    for (let y=0; y<h; y++) {
      for (let x=0; x<w; x++) {
        const start = 4*((y0+y)*width+sourceX(x));
        source.data.copy(out.data, 4*(y*w+x), start, start+4);
      }
      for (let x=xmin; x<=xmax && y>=ymin && y<=ymax; x++) {
        if (x===xmin || x===xmax || y===ymin || y===ymax) out.data.set([94,48,179,255], 4*(y*w+x));
      }
    }
    const path = 'assets/crop-' + side + '-' + key + '.png';
    writeFileSync(join(dir,path), PNG.sync.write(out));
    return path;
  }
  return {before:crop(before,'base'), after:crop(after,'head')};
}
