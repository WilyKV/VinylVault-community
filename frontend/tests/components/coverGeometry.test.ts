import { expect, it } from 'vitest';
import { detectCoverCorners, straightenCoverPixels, type CoverCorners } from '@/modules/collection/utils/coverGeometry';

const width = 252;
const height = 234;
const quad: CoverCorners = [{ x: 45, y: 34 }, { x: 194, y: 48 }, { x: 207, y: 187 }, { x: 31, y: 177 }];
const normalized = quad.map(({ x, y }) => ({ x: x / (width - 1), y: y / (height - 1) })) as CoverCorners;

function photo(color: (x: number, y: number) => [number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set([...color(x, y), 255], (y * width + x) * 4);
  }
  return { data, width, height };
}

it('finds the four corners of a sleeve photographed at an angle', () => {
  const result = detectCoverCorners(photo((x, y) => {
    const inside = quad.every((point, index) => {
      const next = quad[(index + 1) % quad.length];
      return (next.x - point.x) * (y - point.y) >= (next.y - point.y) * (x - point.x);
    });
    return inside ? [200, 166, 135] : [40, 42, 44];
  }));
  expect(result).not.toBeNull();
  for (const [index, corner] of result!.entries()) {
    expect(Math.abs(corner.x * (width - 1) - quad[index].x)).toBeLessThan(9);
    expect(Math.abs(corner.y * (height - 1) - quad[index].y)).toBeLessThan(9);
  }
});

it('asks for manual corners when there are no clear edges', () => {
  expect(detectCoverCorners(photo(() => [80, 80, 80]))).toBeNull();
});

it('maps all four source corners to the corners of a square', () => {
  const { data, size } = straightenCoverPixels(photo((x, y) => [x, y, 240]), normalized);
  expect(data).toHaveLength(size * size * 4);
  expect(size).toBeGreaterThan(100);
  const offsets = [0, (size - 1) * 4, (size * size - 1) * 4, (size - 1) * size * 4];
  for (const [index, offset] of offsets.entries()) {
    expect([...data.slice(offset, offset + 4)]).toEqual([quad[index].x, quad[index].y, 240, 255]);
  }
});
