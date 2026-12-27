import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { linkLabel } from "@/lib/format";
import type { Favourite } from "@/lib/sanity";
import { cn } from "@/lib/utils";

import { sanityLoader } from "./Artwork";

const GAP = 14;
/** Distance from the viewer to the front of the cylinder, in pixels. */
const PERSPECTIVE = 1100;
const MIN_RADIUS = 300;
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

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const tiles = [...element.querySelectorAll<HTMLElement>("[data-tile]")];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

    let radius = 0;
    let length = 0;
    let centres: number[] = [];
    let position = 0;
    let velocity = 0;
    let target: number | null = null;
    let hovered: Element | null = null;
    let drag: { id: number; x: number; time: number; travel: number; moving: boolean } | null =
      null;
    let dragged = false;
    let frame = 0;
    let last = 0;

    function measure() {
      const { width, height } = element!.getBoundingClientRect();
      // The stage has padding above and below, to leave room for an enlarged image.
      const style = getComputedStyle(element!);
      const tileHeight = height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const previousLength = length;

      radius = Math.max(width / 2, MIN_RADIUS);
      length = 0;
      centres = tiles.map((tile, i) => {
        const { image } = favourites[i % favourites.length];
        const tileWidth = (tileHeight * image.width) / image.height;
        tile.style.width = `${tileWidth}px`;
        const centre = length + tileWidth / 2;
        length += tileWidth + GAP;
        return centre;
      });
      if (previousLength) position *= length / previousLength;
      else position = centres[0];

      const oneCopy = length / (tiles.length / favourites.length);
      const widest = Math.max(...tiles.map((tile) => parseFloat(tile.style.width)));
      setCopies(Math.ceil((Math.PI * radius + widest) / oneCopy));
      draw();
    }

    function draw() {
      tiles.forEach((tile, i) => {
        const angle = wrap(centres[i] - position, length) / radius;
        const depth = Math.cos(angle);
        const visible = Math.abs(angle) < Math.PI / 2;
        tile.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        const scale = PERSPECTIVE / (PERSPECTIVE + radius * (1 - depth));
        const x = radius * Math.sin(angle) * scale;
        tile.style.transform = `translateX(calc(${x}px - 50%)) scale(${scale}) perspective(${PERSPECTIVE}px) rotateY(${angle}rad)`;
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
        const resting = hovered || calm.matches || element!.contains(document.activeElement);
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
      hovered = (event.target as Element).closest("[data-tile]");
    }

    function onPointerLeave() {
      hovered = null;
    }

    function onFocus(event: FocusEvent) {
      const tile = (event.target as Element).closest("[data-tile]");
      if (tile && (event.target as Element).matches(":focus-visible")) turnTo(tile);
    }

    let openTile: HTMLElement | null = null;
    function setOpen(tile: HTMLElement | null) {
      openTile?.removeAttribute("data-open");
      tile?.setAttribute("data-open", "");
      openTile = tile;
      hovered = tile;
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

  return { stage, copies, ready };
}

function Tile({ favourite, repeat }: { favourite: Favourite; repeat: boolean }) {
  const { title, image, comment, link } = favourite;

  const className = cn(
    "relative block size-full cursor-[inherit] overflow-hidden bg-black text-left outline-offset-2",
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
        sizes="20rem"
        draggable={false}
        className="object-cover transition-opacity duration-500 ease-out group-focus-within:opacity-20 group-hover:opacity-20 group-data-open:opacity-20"
      />
      <span className="absolute inset-0 flex flex-col gap-1 p-3 text-xs leading-snug text-white opacity-0 transition-opacity duration-500 ease-out group-focus-within:opacity-100 group-hover:opacity-100 group-data-open:opacity-100">
        <span className="font-medium">{title}</span>
        {comment && <span className="line-clamp-6 whitespace-pre-line">{comment}</span>}
        {link && <span className="mt-auto underline underline-offset-4">{linkLabel(link)}</span>}
      </span>
    </>
  );

  return (
    <li
      data-tile
      aria-hidden={repeat || undefined}
      className="group invisible absolute top-10 bottom-10 left-1/2 will-change-transform"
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

/** Images on the outside of a cylinder, which can be flicked, dragged or scrolled round. */
export function Carousel({ favourites }: { favourites: Favourite[] }) {
  const { stage, copies, ready } = useCylinder(favourites);

  return (
    <section
      aria-label="Things I like"
      ref={stage}
      className={cn(
        "relative mx-auto h-64 w-full max-w-4xl touch-pan-y overflow-hidden py-10 select-none sm:h-76",
        "cursor-grab data-dragging:cursor-grabbing",
        "[mask-image:linear-gradient(to_right,transparent,black_22%,black_78%,transparent)]",
        "sm:[mask-image:linear-gradient(to_right,transparent_15%,black_38%,black_62%,transparent_85%)]",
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
    </section>
  );
}
