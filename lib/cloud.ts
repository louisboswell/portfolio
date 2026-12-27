import type { Favourite } from "./sanity";

/** Tile areas, relative to a medium tile. */
const AREAS = { small: 0.55, medium: 1, large: 1.9 };
/** All lengths below are in units, where a square medium tile is 100 wide. */
const GAP = 8;
const STEP = 3;
/** Widest the cloud may be drawn, so that a few tiles do not fill the page. */
const PIXELS_PER_UNIT = 1.3;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Tile extends Favourite {
  /** Position and size, as percentages of the cloud. */
  box: Box;
}

export interface Cloud {
  tiles: Tile[];
  aspectRatio: number;
  maxWidth: number;
}

/** A steady value from 0 to 1 for each id, so a tile keeps its size between builds. */
function fraction(id: string) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) / 2 ** 32;
}

function measure({ id, size, image }: Favourite) {
  // Slightly uneven sizes stop same-shaped posters from settling into a grid.
  const area = AREAS[size] * (0.8 + 0.45 * fraction(id));
  const ratio = image.width / image.height;
  return { width: 100 * Math.sqrt(area * ratio), height: 100 * Math.sqrt(area / ratio) };
}

function collides(a: Box, b: Box) {
  return (
    a.x < b.x + b.width + GAP &&
    b.x < a.x + a.width + GAP &&
    a.y < b.y + b.height + GAP &&
    b.y < a.y + a.height + GAP
  );
}

/** Finds the free spot that keeps the tile's furthest corner closest to the centre. */
function place({ width, height }: { width: number; height: number }, placed: Box[]): Box {
  if (!placed.length) return { x: -width / 2, y: -height / 2, width, height };

  const reach =
    Math.max(...placed.flatMap((b) => [-b.x, -b.y, b.x + b.width, b.y + b.height])) +
    Math.max(width, height) +
    GAP;
  let best: Box | undefined;
  let bestDistance = Infinity;

  for (let cx = -reach; cx <= reach; cx += STEP) {
    for (let cy = -reach; cy <= reach; cy += STEP) {
      const distance = Math.hypot(Math.abs(cx) + width / 2, Math.abs(cy) + height / 2);
      if (distance >= bestDistance) continue;
      const box = { x: cx - width / 2, y: cy - height / 2, width, height };
      if (placed.some((other) => collides(box, other))) continue;
      best = box;
      bestDistance = distance;
    }
  }
  // The search reaches past every placed tile, so there is always a free spot.
  return best!;
}

/** Packs images of any shape around a centre point, without overlaps. */
export function packCloud(favourites: Favourite[]): Cloud | null {
  if (!favourites.length) return null;

  const items = favourites
    .map((favourite) => ({ favourite, size: measure(favourite) }))
    .sort((a, b) => b.size.width * b.size.height - a.size.width * a.size.height);
  const boxes: Box[] = [];
  for (const { size } of items) boxes.push(place(size, boxes));

  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const width = Math.max(...boxes.map((b) => b.x + b.width)) - left;
  const height = Math.max(...boxes.map((b) => b.y + b.height)) - top;

  return {
    tiles: items.map(({ favourite }, i) => ({
      ...favourite,
      box: {
        x: ((boxes[i].x - left) / width) * 100,
        y: ((boxes[i].y - top) / height) * 100,
        width: (boxes[i].width / width) * 100,
        height: (boxes[i].height / height) * 100,
      },
    })),
    aspectRatio: width / height,
    maxWidth: Math.round(width * PIXELS_PER_UNIT),
  };
}
