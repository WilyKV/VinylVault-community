export interface CoverPoint { x: number; y: number }
export type CoverCorners = [CoverPoint, CoverPoint, CoverPoint, CoverPoint];

interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

interface Line {
  slope: number;
  intercept: number;
  center: number;
  votes: number;
}

const slopes = Array.from({ length: 25 }, (_, index) => (index - 12) * 0.04);
const minEdge = 22;

// Corners are ordered clockwise, starting at the top left, in photo coordinates from 0 to 1.
export function validCoverCorners(corners: CoverCorners): boolean {
  return corners.every((point, index) => {
    if (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return false;
    const next = corners[(index + 1) % 4];
    const after = corners[(index + 2) % 4];
    return (next.x - point.x) * (after.y - next.y) - (next.y - point.y) * (after.x - next.x) > 0.012;
  });
}

function gradients(pixels: Pixels): { horizontal: Uint8Array; vertical: Uint8Array } {
  const { width, height, data } = pixels;
  const grey = new Uint8Array(width * height);
  const horizontal = new Uint8Array(grey.length);
  const vertical = new Uint8Array(grey.length);
  // Chroma gradients preserve edges between colors of similar brightness.
  for (let i = 0; i < grey.length; i++) {
    const offset = i * 4;
    grey[i] = Math.round(0.30 * data[offset] + 0.59 * data[offset + 1] + 0.11 * data[offset + 2]);
  }
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x;
      const gx = edgeMagnitude(data, grey, i - 2, i + 2);
      const gy = edgeMagnitude(data, grey, i - 2 * width, i + 2 * width);
      if (gx >= minEdge && gx > gy * 1.15) vertical[i] = gx;
      if (gy >= minEdge && gy > gx * 1.15) horizontal[i] = gy;
    }
  }
  return { horizontal, vertical };
}

function edgeMagnitude(data: Uint8ClampedArray, grey: Uint8Array, from: number, to: number): number {
  return Math.max(
    Math.abs(grey[to] - grey[from]),
    0.58 * Math.abs(data[to * 4] - data[from * 4]),
    0.58 * Math.abs(data[to * 4 + 1] - data[from * 4 + 1]),
    0.58 * Math.abs(data[to * 4 + 2] - data[from * 4 + 2]),
  );
}

function candidateSides(edges: Uint8Array, width: number, height: number, vertical: boolean): [Line[], Line[]] {
  const axis = vertical ? width : height;
  const cross = vertical ? height : width;
  const votes = slopes.map(() => new Uint16Array(axis));
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const magnitude = edges[y * width + x];
      if (magnitude < minEdge) continue;
      const position = vertical ? x : y;
      const along = (vertical ? y : x) - cross / 2;
      slopes.forEach((slope, index) => {
        const center = Math.round(position - slope * along);
        if (center >= 1 && center < axis - 1) votes[index][center] += magnitude > 65 ? 2 : 1;
      });
    }
  }

  function peaks(start: number, end: number): Line[] {
    const candidates: Line[] = [];
    slopes.forEach((slope, index) => {
      const row = votes[index];
      for (let center = Math.ceil(start * axis); center <= Math.floor(end * axis); center++) {
        const strength = row[center - 1] + row[center] + row[center + 1];
        if (strength >= cross * 0.22) candidates.push({ slope, intercept: center - slope * cross / 2, center, votes: strength });
      }
    });
    candidates.sort((a, b) => b.votes - a.votes);
    const selected: Line[] = [];
    for (const candidate of candidates) {
      if (selected.some(line => Math.abs(line.center - candidate.center) < 7 && Math.abs(line.slope - candidate.slope) < 0.17)) continue;
      selected.push(candidate);
      if (selected.length === 4) break;
    }
    return selected;
  }

  return [peaks(0.025, 0.47), peaks(0.53, 0.975)];
}

function intersection(horizontal: Line, vertical: Line): CoverPoint {
  const x = (vertical.slope * horizontal.intercept + vertical.intercept) / (1 - vertical.slope * horizontal.slope);
  return { x, y: horizontal.slope * x + horizontal.intercept };
}

function lineSupport(a: CoverPoint, b: CoverPoint, edges: Uint8Array, width: number, height: number, vertical: boolean): number {
  let hits = 0;
  for (let sample = 1; sample <= 25; sample++) {
    const position = sample / 26;
    const x = Math.round(a.x + (b.x - a.x) * position);
    const y = Math.round(a.y + (b.y - a.y) * position);
    for (let delta = -4; delta <= 4; delta++) {
      const column = vertical ? x + delta : x;
      const row = vertical ? y : y + delta;
      if (column < 0 || column >= width || row < 0 || row >= height) continue;
      if (edges[row * width + column] >= minEdge) {
        hits++;
        break;
      }
    }
  }
  return hits / 25;
}

function distance(a: CoverPoint, b: CoverPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function scoreCover(corners: CoverCorners, horizontal: Uint8Array, vertical: Uint8Array, width: number, height: number): number {
  const [tl, tr, br, bl] = corners;
  const w = (distance(tl, tr) + distance(bl, br)) / 2;
  const h = (distance(tl, bl) + distance(tr, br)) / 2;
  if (Math.min(w, h) < Math.min(width, height) * 0.30 || w / h < 0.58 || w / h > 1.72) return 0;

  const support = [
    lineSupport(tl, tr, horizontal, width, height, false),
    lineSupport(bl, br, horizontal, width, height, false),
    lineSupport(tl, bl, vertical, width, height, true),
    lineSupport(tr, br, vertical, width, height, true),
  ];
  if (Math.min(...support) < 0.44) return 0;
  return support.reduce((sum, value) => sum + value, 0) / 4 + 0.23 * w * h / (width * height);
}

export function detectCoverCorners(pixels: Pixels): CoverCorners | null {
  const { width, height } = pixels;
  if (Math.min(width, height) < 48) return null;
  const { horizontal, vertical } = gradients(pixels);
  const [tops, bottoms] = candidateSides(horizontal, width, height, false);
  const [lefts, rights] = candidateSides(vertical, width, height, true);
  let best: CoverCorners | null = null;
  let bestScore = 0.73;
  for (const top of tops) for (const bottom of bottoms) for (const left of lefts) for (const right of rights) {
    const quad: CoverCorners = [intersection(top, left), intersection(top, right), intersection(bottom, right), intersection(bottom, left)];
    const corners = quad.map(point => ({ x: point.x / (width - 1), y: point.y / (height - 1) })) as CoverCorners;
    if (!validCoverCorners(corners)) continue;
    const score = scoreCover(quad, horizontal, vertical, width, height);
    if (score > bestScore) {
      bestScore = score;
      best = corners;
    }
  }
  return best;
}

function exposureGain(data: Uint8ClampedArray): number {
  const highlights: number[] = [];
  const step = Math.max(4, Math.floor(data.length / 4096 / 4) * 4);
  for (let i = 0; i < data.length; i += step) highlights.push(Math.max(data[i], data[i + 1], data[i + 2]));
  highlights.sort((left, right) => left - right);
  const bright = highlights[Math.floor(highlights.length * 0.96)] || 1;
  return Math.max(1, Math.min(1.13, 225 / bright));
}

export function straightenCoverPixels(source: Pixels, corners: CoverCorners) {
  if (!validCoverCorners(corners)) throw new Error('Invalid cover corners');
  const { width, height, data } = source;
  const [a, b, c, d] = corners.map(point => ({ x: point.x * (width - 1), y: point.y * (height - 1) }));
  const size = Math.max(2, Math.min(1100, Math.round(Math.min((distance(a, b) + distance(c, d)) / 2, (distance(a, d) + distance(b, c)) / 2))));
  const sx = a.x - b.x + c.x - d.x;
  const sy = a.y - b.y + c.y - d.y;
  const determinant = (b.x - c.x) * (d.y - c.y) - (d.x - c.x) * (b.y - c.y);
  const g = (sx * (d.y - c.y) - (d.x - c.x) * sy) / determinant;
  const h = ((b.x - c.x) * sy - sx * (b.y - c.y)) / determinant;
  // Inverse perspective map from the square output to the four points in the source.
  const xu = b.x - a.x + g * b.x;
  const xv = d.x - a.x + h * d.x;
  const yu = b.y - a.y + g * b.y;
  const yv = d.y - a.y + h * d.y;
  const result = new Uint8ClampedArray(size * size * 4);

  for (let row = 0; row < size; row++) {
    const v = row / (size - 1);
    for (let column = 0; column < size; column++) {
      const u = column / (size - 1);
      const scale = 1 + g * u + h * v;
      const x = Math.max(0, Math.min(width - 1, (a.x + xu * u + xv * v) / scale));
      const y = Math.max(0, Math.min(height - 1, (a.y + yu * u + yv * v) / scale));
      const x0 = Math.floor(x), x1 = Math.min(x0 + 1, width - 1);
      const y0 = Math.floor(y), y1 = Math.min(y0 + 1, height - 1);
      const xWeight = x - x0, yWeight = y - y0;
      const dst = (row * size + column) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const top = data[(y0 * width + x0) * 4 + channel] * (1 - xWeight) + data[(y0 * width + x1) * 4 + channel] * xWeight;
        const bottom = data[(y1 * width + x0) * 4 + channel] * (1 - xWeight) + data[(y1 * width + x1) * 4 + channel] * xWeight;
        result[dst + channel] = top * (1 - yWeight) + bottom * yWeight;
      }
      result[dst + 3] = 255;
    }
  }

  const gain = exposureGain(result);
  if (gain > 1) {
    for (let i = 0; i < result.length; i += 4) {
      result[i] *= gain;
      result[i + 1] *= gain;
      result[i + 2] *= gain;
    }
  }
  return { data: result, size };
}
