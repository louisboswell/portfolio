import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import type { Cloud, Tile } from "@/lib/cloud";
import { cn } from "@/lib/utils";

import { sanityLoader } from "./Artwork";

/**
 * An open tile grows to at least this wide so its comment can be read. Each side
 * grows in proportion to the room it has, which keeps the tile inside the cloud.
 */
const OPEN_WIDTH = "14rem";

function openStyle({ x, y, width, height }: Tile["box"]): CSSProperties {
  const across = width < 100 ? (x / (100 - width)) * 100 : 50;
  const down = height < 100 ? (y / (100 - height)) * 100 : 50;
  return {
    width: `max(100%, ${OPEN_WIDTH})`,
    left: `${across}%`,
    top: `${down}%`,
    transform: `translate(${-across}%, ${-down}%)`,
  };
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
    className: "absolute block cursor-pointer overflow-hidden bg-black text-left",
    style: {
      aspectRatio: image.width / image.height,
      ...(open ? openStyle(box) : { inset: 0 }),
    },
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
  const content = (
    <>
      <Image
        loader={sanityLoader}
        src={image.url}
        alt=""
        fill
        sizes={`max(${OPEN_WIDTH}, ${Math.ceil(box.width * 0.42)}rem)`}
        className={cn("object-cover transition-opacity", open && "opacity-15")}
      />
      {open && (
        <span id={commentId} className="absolute inset-0 flex flex-col gap-1.5 p-4 text-white">
          <span className="leading-snug font-medium">{title}</span>
          {comment && (
            <span className="min-h-0 overflow-hidden text-sm leading-snug whitespace-pre-line">
              {comment}
            </span>
          )}
          {link && (
            <span className="mt-auto pt-1 text-sm underline underline-offset-4">
              {new URL(link).hostname.replace(/^www\./, "")}
            </span>
          )}
        </span>
      )}
    </>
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
