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
    /** The one image showing its details, whether hovered, tapped or focused by keyboard. */
    let active: HTMLElement | null = null;
    /** Where the mouse is over the stage, or null when it is elsewhere. */
    let mouse: { x: number; y: number } | null = null;
    /** Where the mouse was when it stopped counting, until it really moves again. */
    let parked: { x: number; y: number } | null = null;
    /** The position of the cylinder when the image under the mouse was last looked up. */
    let lookedUpAt: number | null = null;
    let drag: { id: number; x: number; time: number; travel: number; moving: boolean } | null =
      null;
    let dragged = false;
    let frame = 0;
    let last = 0;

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
        tile.style.zIndex = String(Math.round(depth * 100) + (tile === active ? 200 : 0));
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
        const resting = mouse || active || calm.matches;
        // Stop promptly for a pointer, but let a flick run on underneath it.
        const settle = resting && Math.abs(velocity) < DRIFT * 2 ? TURN : FRICTION;
        velocity += ((resting ? 0 : DRIFT) - velocity) * (1 - Math.exp(-seconds / settle));
        position += velocity * seconds;
      }
      position = ((position % length) + length) % length;
      draw();
      // Images can move under a still mouse, so look again whenever the cylinder has turned.
      if (mouse && !drag?.moving && position !== lookedUpAt && Math.abs(velocity) < DRIFT * 2) {
        lookedUpAt = position;
        activate(tileOf(document.elementFromPoint(mouse.x, mouse.y)));
      }
      frame = requestAnimationFrame(tick);
    }

    function tileOf(target: EventTarget | null) {
      const tile = (target as Element | null)?.closest<HTMLElement>("[data-tile]");
      return tile && element!.contains(tile) ? tile : null;
    }

    function activate(tile: HTMLElement | null) {
      if (tile === active) return;
      active?.removeAttribute("data-active");
      tile?.setAttribute("data-active", "");
      active = tile;
    }

    function endDrag() {
      drag = null;
      delete element!.dataset.dragging;
    }

    /** Browsers can repeat the last mouse position by themselves, which should not count. */
    function parkMouse() {
      parked = mouse ?? parked;
      mouse = null;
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
      if (!event.buttons) {
        // The button was let go outside the window.
        velocity = 0;
        endDrag();
        return;
      }
      const moved = event.clientX - drag.x;
      const seconds = Math.max(event.timeStamp - drag.time, 1) / 1000;
      drag.x = event.clientX;
      drag.time = event.timeStamp;
      drag.travel += moved;
      if (!drag.moving && Math.abs(drag.travel) > DRAG_THRESHOLD) {
        drag.moving = true;
        dragged = true;
        activate(null);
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
      endDrag();
    }

    function onWheel(event: WheelEvent) {
      // Vertical scrolling still belongs to the page.
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      target = null;
      velocity = 0;
      position += event.deltaX;
    }

    function onMouse(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const { clientX: x, clientY: y } = event;
      if (parked?.x === x && parked.y === y) return;
      parked = null;
      mouse = { x, y };
      lookedUpAt = null;
    }

    function onPointerLeave(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      mouse = null;
      activate(null);
    }

    function onFocusIn(event: FocusEvent) {
      const tile = tileOf(event.target);
      // Clicking also focuses, but only the keyboard should turn the cylinder.
      if (!tile || !(event.target as Element).matches(":focus-visible")) return;
      parkMouse();
      activate(tile);
      turnTo(tile);
    }

    function onFocusOut() {
      if (!mouse) activate(null);
    }

    /** Opening a link or switching window must not leave an image active. */
    function onWindowBlur() {
      parkMouse();
      endDrag();
      activate(null);
    }

    function onClick(event: MouseEvent) {
      if (dragged) {
        event.preventDefault();
        return;
      }
      const tile = tileOf(event.target);
      // Touch screens have no hover: the first tap shows the details, the second follows the link.
      if (tile && pointerType === "touch" && tile !== active) {
        event.preventDefault();
        activate(tile);
        turnTo(tile);
      }
    }

    let pointerType = "";
    function onDocumentPointerDown(event: PointerEvent) {
      pointerType = event.pointerType;
      if (active && !active.contains(event.target as Node)) activate(null);
    }

    const events = new AbortController();
    const { signal } = events;
    element.addEventListener("pointerdown", onPointerDown, { signal });
    element.addEventListener("pointermove", onPointerMove, { signal });
    element.addEventListener("pointermove", onMouse, { signal });
    element.addEventListener("pointerover", onMouse, { signal });
    // Listened for everywhere, because the pointer may have left the stage by then.
    document.addEventListener("pointerup", onPointerEnd, { signal });
    document.addEventListener("pointercancel", onPointerEnd, { signal });
    element.addEventListener("pointerleave", onPointerLeave, { signal });
    element.addEventListener("wheel", onWheel, { signal, passive: false });
    element.addEventListener("focusin", onFocusIn, { signal });
    element.addEventListener("focusout", onFocusOut, { signal });
    window.addEventListener("blur", onWindowBlur, { signal });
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
  const { title, image, link } = favourite;

  const className = cn(
    "relative block size-full cursor-[inherit] overflow-hidden bg-black ring-1 ring-black/10 dark:ring-white/15 text-left outline-offset-2",
    "transition-transform duration-500 ease-out",
    "group-data-active:scale-115",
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
        className="object-cover transition-opacity duration-500 ease-out group-data-active:opacity-20"
      />
      <span className="absolute inset-0 flex flex-col gap-1 p-2 text-[0.6875rem] leading-snug text-white opacity-0 transition-opacity duration-500 ease-out group-data-active:opacity-100">
        <span className="font-medium">{title}</span>
        {link && <span className="mt-auto underline underline-offset-2">{linkLabel(link)}</span>}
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

/** Images on the outside of a cylinder, which can be flicked, dragged or scrolled round. */
export function Carousel({ favourites }: { favourites: Favourite[] }) {
  const { stage, copies, ready } = useCylinder(favourites);

  return (
    <section
      aria-label="Things I like"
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
    </section>
  );
}
