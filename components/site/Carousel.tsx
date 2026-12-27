import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { linkLabel } from "@/lib/format";
import type { Favourite } from "@/lib/sanity";
import { cn } from "@/lib/utils";

import { sanityLoader } from "./Artwork";

/** Pixels between neighbouring images, wherever they are on the cylinder. */
const GAP = 11;
/** How far round the cylinder the edge of the stage is, in radians. */
const EDGE = (75 * Math.PI) / 180;
/** Size of an image at the side of the cylinder, compared with one at the front. */
const SIDE_SCALE = 0.55;
/** How far an image sinks between the front and the side, compared with its height. */
const ARCH = 0.2;
/** Idle speed, in pixels per second. */
const DRIFT = 16;
/** Seconds for a flick to lose most of its speed. */
const FRICTION = 0.7;
/** Seconds for the cylinder to turn most of the way to a chosen image. */
const TURN = 0.18;
/** Pixels a pointer may move before a click counts as a drag. */
const DRAG_THRESHOLD = 6;

/** Wraps a distance around the cylinder into the half turn on either side of the front. */
function wrap(distance: number, length: number) {
  return ((((distance + length / 2) % length) + length) % length) - length / 2;
}

/**
 * Runs the cylinder. Positions are written straight to the elements on each frame,
 * because rendering through React would be too slow to feel smooth.
 */
function useCylinder(favourites: Favourite[]) {
  const stage = useRef<HTMLDivElement>(null);
  /** How often the images repeat, so that the visible side is always full. */
  const [copies, setCopies] = useState(1);
  const [ready, setReady] = useState(false);
  /** The image being hovered, focused or tapped. */
  const [active, setActive] = useState<Favourite | null>(null);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const tiles = [...element.querySelectorAll<HTMLElement>("[data-tile]")];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

    let radius = 0;
    let halfWidth = 0;
    let tileHeight = 0;
    /** The share of the cylinder covered by images instead of gaps. */
    let coverage = 1;
    let length = 0;
    let centres: number[] = [];
    let widths: number[] = [];
    let position = 0;
    let velocity = 0;
    let target: number | null = null;
    let hovered: Element | null = null;
    let openTile: HTMLElement | null = null;
    /** Whether the mouse is anywhere over the stage, including between images. */
    let pointed = false;
    let drag: { id: number; x: number; time: number; travel: number; moving: boolean } | null =
      null;
    let dragged = false;
    let frame = 0;
    let last = 0;

    function activate(tile: Element | null) {
      const index = tiles.indexOf(tile as HTMLElement);
      setActive(index < 0 ? null : favourites[index % favourites.length]);
    }

    function measure() {
      const { width, height } = element!.getBoundingClientRect();
      // The stage has padding above and below, to leave room for an enlarged image.
      const style = getComputedStyle(element!);
      tileHeight = height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const previousLength = length;

      halfWidth = width / 2;
      length = 0;
      widths = [];
      centres = tiles.map((tile, i) => {
        const { image } = favourites[i % favourites.length];
        const tileWidth = (tileHeight * image.width) / image.height;
        tile.style.width = `${tileWidth}px`;
        widths.push(tileWidth);
        const centre = length + tileWidth / 2;
        length += tileWidth + GAP;
        return centre;
      });
      if (previousLength) position *= length / previousLength;
      else position = centres[0];

      coverage = 1 - (tiles.length * GAP) / length;
      // project() is proportional to the radius, so this puts EDGE at the edge of the stage.
      radius = 1;
      radius = halfWidth / project(EDGE);

      const oneCopy = length / (tiles.length / favourites.length);
      const widest = Math.max(...widths);
      setCopies(Math.ceil((2 * radius * EDGE + 4 * widest) / oneCopy));
      draw();
    }

    /**
     * Where a distance around the cylinder appears on the stage. Images shrink towards
     * the sides but the gaps between them do not, so that they stay evenly spaced.
     */
    function project(distance: number) {
      const shrunk =
        SIDE_SCALE * distance + (1 - SIDE_SCALE) * radius * Math.sin(distance / radius);
      return coverage * shrunk + (1 - coverage) * distance;
    }

    function draw() {
      tiles.forEach((tile, i) => {
        const distance = wrap(centres[i] - position, length);
        const x = project(distance);
        const visible = Math.abs(x) < halfWidth + widths[i] / 2;
        tile.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        const depth = Math.cos(distance / radius);
        const scale = SIDE_SCALE + (1 - SIDE_SCALE) * depth;
        const y = ARCH * tileHeight * (1 - depth);
        tile.style.transform = `translate(calc(${x}px - 50%), ${y}px) scale(${scale})`;
        tile.style.zIndex = String(Math.round(depth * 100) + (tile === hovered ? 200 : 0));
      });
    }

    function tick(now: number) {
      // A long gap means the page was in the background.
      const seconds = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (target !== null) {
        const distance = wrap(target - position, length);
        position += distance * (1 - Math.exp(-seconds / TURN));
        if (Math.abs(distance) < 0.5) target = null;
      } else if (!drag?.moving) {
        const resting =
          pointed || hovered || calm.matches || element!.contains(document.activeElement);
        // Stop promptly for a pointer, but let a flick run on underneath it.
        const settle = resting && Math.abs(velocity) < DRIFT * 2 ? TURN : FRICTION;
        velocity += ((resting ? 0 : DRIFT) - velocity) * (1 - Math.exp(-seconds / settle));
        position += velocity * seconds;
      }
      position = ((position % length) + length) % length;
      draw();
      frame = requestAnimationFrame(tick);
    }

    function turnTo(tile: Element) {
      velocity = 0;
      target = centres[tiles.indexOf(tile as HTMLElement)];
    }

    function onPointerDown(event: PointerEvent) {
      dragged = false;
      if (event.button !== 0) return;
      target = null;
      velocity = 0;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        time: event.timeStamp,
        travel: 0,
        moving: false,
      };
    }

    function onPointerMove(event: PointerEvent) {
      if (!drag || event.pointerId !== drag.id) return;
      const moved = event.clientX - drag.x;
      const seconds = Math.max(event.timeStamp - drag.time, 1) / 1000;
      drag.x = event.clientX;
      drag.time = event.timeStamp;
      drag.travel += moved;
      if (!drag.moving && Math.abs(drag.travel) > DRAG_THRESHOLD) {
        drag.moving = true;
        dragged = true;
        element!.setPointerCapture(event.pointerId);
        element!.dataset.dragging = "";
      }
      if (!drag.moving) return;
      position -= moved;
      velocity += (-moved / seconds - velocity) * 0.35;
    }

    function onPointerEnd(event: PointerEvent) {
      if (!drag || event.pointerId !== drag.id) return;
      // Holding still before letting go should not send it spinning.
      if (event.timeStamp - drag.time > 80) velocity = 0;
      drag = null;
      delete element!.dataset.dragging;
    }

    function onWheel(event: WheelEvent) {
      // Vertical scrolling still belongs to the page.
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      target = null;
      velocity = 0;
      position += event.deltaX;
    }

    function onPointerOver(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      pointed = true;
      hovered = (event.target as Element).closest("[data-tile]");
      activate(hovered);
    }

    function onPointerLeave() {
      pointed = false;
      hovered = openTile;
      activate(openTile);
    }

    function onFocus(event: FocusEvent) {
      const tile = (event.target as Element).closest("[data-tile]");
      if (tile && (event.target as Element).matches(":focus-visible")) {
        turnTo(tile);
        activate(tile);
      }
    }

    function setOpen(tile: HTMLElement | null) {
      openTile?.removeAttribute("data-open");
      tile?.setAttribute("data-open", "");
      openTile = tile;
      hovered = tile;
      activate(tile);
    }

    function onClick(event: MouseEvent) {
      const tile = (event.target as Element).closest<HTMLElement>("[data-tile]");
      if (dragged) {
        event.preventDefault();
        return;
      }
      // Touch screens have no hover: the first tap shows the comment, the second follows it.
      if (tile && pointerType === "touch" && tile !== openTile) {
        event.preventDefault();
        setOpen(tile);
        turnTo(tile);
      }
    }

    let pointerType = "";
    function onDocumentPointerDown(event: PointerEvent) {
      pointerType = event.pointerType;
      if (openTile && !openTile.contains(event.target as Node)) setOpen(null);
    }

    const events = new AbortController();
    const { signal } = events;
    element.addEventListener("pointerdown", onPointerDown, { signal });
    element.addEventListener("pointermove", onPointerMove, { signal });
    element.addEventListener("pointerup", onPointerEnd, { signal });
    element.addEventListener("pointercancel", onPointerEnd, { signal });
    element.addEventListener("pointerover", onPointerOver, { signal });
    element.addEventListener("pointerleave", onPointerLeave, { signal });
    element.addEventListener("wheel", onWheel, { signal, passive: false });
    element.addEventListener("focusin", onFocus, { signal });
    element.addEventListener("focusout", () => activate(hovered), { signal });
    element.addEventListener("click", onClick, { signal });
    element.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
    document.addEventListener("pointerdown", onDocumentPointerDown, { signal, capture: true });

    const resize = new ResizeObserver(measure);
    resize.observe(element);
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    });
    view.observe(element);
    measure();
    setReady(true);

    return () => {
      events.abort();
      resize.disconnect();
      view.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [favourites, copies]);

  return { stage, copies, ready, active };
}

function Tile({ favourite, repeat }: { favourite: Favourite; repeat: boolean }) {
  const { title, image, comment, link } = favourite;

  const className = cn(
    "relative block size-full cursor-[inherit] overflow-hidden bg-black ring-1 ring-black/10 dark:ring-white/15 text-left outline-offset-2",
    "transition-transform duration-500 ease-out",
    "group-hover:scale-115 group-focus-within:scale-115 group-data-open:scale-115",
  );
  const content = (
    <>
      <Image
        loader={sanityLoader}
        src={image.url}
        alt=""
        fill
        sizes="8rem"
        draggable={false}
        className="object-cover transition-opacity duration-500 ease-out group-focus-within:opacity-20 group-hover:opacity-20 group-data-open:opacity-20"
      />
      <span className="absolute inset-0 flex flex-col gap-1 p-2 text-[0.6875rem] leading-snug text-white opacity-0 transition-opacity duration-500 ease-out group-focus-within:opacity-100 group-hover:opacity-100 group-data-open:opacity-100">
        <span className="font-medium">{title}</span>
        {comment && <span className="sr-only">{comment}</span>}
        {link && (
          <span className="mt-auto underline underline-offset-2">
            {linkLabel({ link, comment })}
          </span>
        )}
      </span>
    </>
  );

  return (
    <li
      data-tile
      aria-hidden={repeat || undefined}
      className="group invisible absolute top-5 bottom-5 left-1/2 will-change-transform"
    >
      {link ? (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={repeat ? -1 : undefined}
          className={className}
        >
          {content}
        </a>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}

/** The comment on an image, shown under the carousel because the images are small. */
function Caption({ active }: { active: Favourite | null }) {
  // Keeps the last comment in place while it fades out.
  const [comment, setComment] = useState<string | null>(null);
  if (active?.comment && active.comment !== comment) setComment(active.comment);

  return (
    <p
      aria-hidden
      className={cn(
        "mx-auto h-10 max-w-md px-5 text-center text-sm leading-5 text-balance transition-opacity duration-500 ease-out",
        !active?.comment && "opacity-0",
      )}
    >
      {comment}
    </p>
  );
}

/** Images on the outside of a cylinder, which can be flicked, dragged or scrolled round. */
export function Carousel({ favourites }: { favourites: Favourite[] }) {
  const { stage, copies, ready, active } = useCylinder(favourites);

  return (
    <section aria-label="Things I like">
      <div
        ref={stage}
        className={cn(
          "relative mx-auto h-45 w-full max-w-3xl touch-pan-y overflow-hidden py-5 select-none sm:h-48",
          "cursor-grab data-dragging:cursor-grabbing",
          "[mask-image:linear-gradient(to_right,transparent,black_28%,black_72%,transparent)]",
          "transition-opacity duration-1000",
          !ready && "opacity-0",
        )}
      >
        <ul>
          {Array.from({ length: copies }, (_, copy) =>
            favourites.map((favourite) => (
              <Tile key={`${copy}-${favourite.id}`} favourite={favourite} repeat={copy > 0} />
            )),
          )}
        </ul>
      </div>
      <Caption active={active} />
    </section>
  );
}
