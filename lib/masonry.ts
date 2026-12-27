import type { Favourite } from "./sanity";

export interface Column {
  /** Width relative to the other columns. */
  width: number;
  tiles: Favourite[];
}

export interface Masonry {
  columns: Column[];
  aspectRatio: number;
}

/** Height of an image when it is one unit wide. */
export const relativeHeight = ({ image }: Favourite) => image.height / image.width;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/**
 * Sorts images of any shape into columns. The columns differ slightly in width so
 * that they all end at the same height, which leaves a block with straight edges.
 */
export function layOutMasonry(favourites: Favourite[], columnCount: number): Masonry {
  const columns = Array.from({ length: Math.min(columnCount, favourites.length) }, () => ({
    height: 0,
    tiles: [] as Favourite[],
  }));

  // Placing the tallest first, each in the shortest column, keeps the heights close.
  for (const tile of [...favourites].sort((a, b) => relativeHeight(b) - relativeHeight(a))) {
    const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a));
    shortest.tiles.push(tile);
    shortest.height += relativeHeight(tile);
  }

  const widths = columns.map(({ height }) => 1 / height);
  return {
    // Flipping every other column mixes tall and wide images along each edge.
    columns: columns.map(({ tiles }, i) => ({
      width: widths[i] / sum(widths),
      tiles: i % 2 ? tiles.reverse() : tiles,
    })),
    aspectRatio: sum(widths),
  };
}
