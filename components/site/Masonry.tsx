import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { linkLabel } from "@/lib/format";
import { layOutMasonry, relativeHeight } from "@/lib/masonry";
import type { Favourite } from "@/lib/sanity";
import { cn } from "@/lib/utils";

import { sanityLoader } from "./Artwork";

function FavouriteTile({ tile }: { tile: Favourite }) {
  const { title, image, comment, link } = tile;
  // Only for touch screens, which have no hover. Everything else is done in CSS.
  const [open, setOpen] = useState(false);
  const pointer = useRef("");
  const item = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(event: PointerEvent) {
      if (!item.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const shared = {
    "data-open": open || undefined,
    className:
      "group relative block size-full cursor-pointer overflow-hidden bg-black ring-1 ring-black/10 dark:ring-white/15 text-left outline-offset-2",
    onPointerDown: (event: React.PointerEvent) => {
      pointer.current = event.pointerType;
    },
    onClick: (event: React.MouseEvent) => {
      if (pointer.current !== "touch") return;
      // The first tap shows the comment and the second follows the link.
      if (!open) event.preventDefault();
      setOpen(true);
    },
  };
  const content = (
    <>
      <Image
        loader={sanityLoader}
        src={image.url}
        alt=""
        fill
        sizes="(min-width: 40rem) 18rem, 60vw"
        className={cn(
          "object-cover transition duration-700 ease-out",
          "group-hover:opacity-20 group-focus-visible:opacity-20 group-data-open:opacity-20",
          "motion-safe:group-hover:scale-105 motion-safe:group-data-open:scale-105",
        )}
      />
      <span
        className={cn(
          "absolute inset-0 flex flex-col gap-1 p-3 text-xs leading-snug text-white sm:p-4 sm:text-sm sm:leading-snug",
          "opacity-0 transition duration-500 ease-out motion-safe:translate-y-1.5",
          "group-hover:translate-y-0 group-hover:opacity-100",
          "group-focus-visible:translate-y-0 group-focus-visible:opacity-100",
          "group-data-open:translate-y-0 group-data-open:opacity-100",
        )}
      >
        <span className="font-medium">{title}</span>
        {comment && <span className="min-h-0 overflow-hidden whitespace-pre-line">{comment}</span>}
        {link && (
          <span className="mt-auto underline underline-offset-4">
            {linkLabel({ link, comment })}
          </span>
        )}
      </span>
    </>
  );

  return (
    <li ref={item} className="min-h-0" style={{ flex: `${relativeHeight(tile)} 1 0` }}>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" {...shared}>
          {content}
        </a>
      ) : (
        <button type="button" {...shared}>
          {content}
        </button>
      )}
    </li>
  );
}

function Columns({
  favourites,
  columnCount,
  className,
}: {
  favourites: Favourite[];
  columnCount: number;
  className: string;
}) {
  const { columns, aspectRatio } = layOutMasonry(favourites, columnCount);

  return (
    <div
      className={cn("gap-3", className)}
      // The width limit stops one or two images from filling the page.
      style={{ aspectRatio, maxWidth: `${columns.length * 14}rem` }}
    >
      {columns.map(({ width, tiles }) => (
        <ul
          key={tiles[0].id}
          className="flex min-w-0 flex-col gap-3"
          style={{ flex: `${width} 1 0` }}
        >
          {tiles.map((tile) => (
            <FavouriteTile key={tile.id} tile={tile} />
          ))}
        </ul>
      ))}
    </div>
  );
}

/** Images tiled in columns. Hovering, focusing or tapping one fades in its comment. */
export function Masonry({ favourites }: { favourites: Favourite[] }) {
  return (
    <>
      <Columns favourites={favourites} columnCount={2} className="flex sm:hidden" />
      <Columns favourites={favourites} columnCount={3} className="hidden sm:flex" />
    </>
  );
}
