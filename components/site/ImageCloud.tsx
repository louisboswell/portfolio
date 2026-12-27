import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import type { Cloud, Tile } from "@/lib/cloud";
import { cn } from "@/lib/utils";

import { sanityLoader } from "./Artwork";

/** Keeps the comment inside the page, whichever side of the cloud its tile is on. */
function commentPosition({ x, y, width, height }: Tile["box"]) {
  const centre = x + width / 2;
  return cn(
    y + height / 2 < 50 ? "top-full mt-2" : "bottom-full mb-2",
    centre < 34 ? "left-0" : centre > 66 ? "right-0" : "left-1/2 -translate-x-1/2",
  );
}

function CloudTile({
  tile,
  open,
  onOpen,
  onClose,
}: {
  tile: Tile;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const pointer = useRef("");
  const { box, image, link, title, comment } = tile;
  const commentId = `comment-${tile.id}`;

  const shared = {
    "aria-label": title,
    "aria-describedby": open ? commentId : undefined,
    className: "block size-full cursor-pointer",
    onFocus: (event: React.FocusEvent) => {
      if (event.currentTarget.matches(":focus-visible")) onOpen();
    },
    onBlur: onClose,
    onPointerDown: (event: React.PointerEvent) => {
      pointer.current = event.pointerType;
    },
    onClick: (event: React.MouseEvent) => {
      // There is no hover on a touch screen, so the first tap shows the comment.
      if (pointer.current === "touch" && !open) event.preventDefault();
      onOpen();
    },
  };
  const picture = (
    <Image
      loader={sanityLoader}
      src={image.url}
      alt=""
      fill
      sizes={`(min-width: 42rem) ${Math.ceil(box.width * 0.42)}rem, ${Math.ceil(box.width)}vw`}
      className="object-cover"
    />
  );

  return (
    <li
      className={cn("absolute", open && "z-10")}
      style={{
        left: `${box.x}%`,
        top: `${box.y}%`,
        width: `${box.width}%`,
        height: `${box.height}%`,
      }}
      onPointerEnter={(event) => event.pointerType === "mouse" && onOpen()}
      onPointerLeave={(event) => event.pointerType === "mouse" && onClose()}
    >
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" {...shared}>
          {picture}
        </a>
      ) : (
        <button type="button" {...shared}>
          {picture}
        </button>
      )}

      {open && (
        <div
          id={commentId}
          role="tooltip"
          className={cn(
            "pointer-events-none absolute w-64 border bg-background p-4 text-sm shadow-lg",
            commentPosition(box),
          )}
        >
          <p className="font-medium">{title}</p>
          {comment && <p className="mt-1 whitespace-pre-line">{comment}</p>}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={-1}
              // Keeps the tile focused, so the comment stays until the link opens.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              className="mt-2 inline-block text-muted-foreground underline underline-offset-4 [@media(hover:none)]:pointer-events-auto"
            >
              {new URL(link).hostname.replace(/^www\./, "")}
            </a>
          )}
        </div>
      )}
    </li>
  );
}

/** Images packed into a loose circle. Hovering, focusing or tapping one shows its comment. */
export function ImageCloud({ cloud }: { cloud: Cloud }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!openId) return;
    function onPointerDown(event: PointerEvent) {
      if (!list.current?.contains(event.target as Node)) setOpenId(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenId(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openId]);

  const style: CSSProperties = { aspectRatio: cloud.aspectRatio, maxWidth: cloud.maxWidth };

  return (
    <ul ref={list} className="relative mx-auto mt-8 w-full" style={style}>
      {cloud.tiles.map((tile) => (
        <CloudTile
          key={tile.id}
          tile={tile}
          open={tile.id === openId}
          onOpen={() => setOpenId(tile.id)}
          onClose={() => setOpenId((id) => (id === tile.id ? null : id))}
        />
      ))}
    </ul>
  );
}
