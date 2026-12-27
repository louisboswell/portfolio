import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

import type { Section } from "@/lib/markdown";
import { cn } from "@/lib/utils";

/** A section becomes current once its heading is this far from the top, in pixels. */
const READING_LINE = 140;

function useCurrentSection(sections: Section[]) {
  const [current, setCurrent] = useState<string | undefined>(sections[0]?.id);

  useEffect(() => {
    function update() {
      let next: string | undefined = sections[0]?.id;
      for (const { id } of sections) {
        const heading = document.getElementById(id);
        if (heading && heading.getBoundingClientRect().top <= READING_LINE) {
          next = id;
        }
      }
      // The last sections can be too short to ever reach the reading line.
      const { scrollHeight, clientHeight } = document.documentElement;
      if (window.scrollY > 0 && window.scrollY + clientHeight >= scrollHeight - 2) {
        next = sections.at(-1)?.id;
      }
      setCurrent(next);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [sections]);

  return current;
}

function SectionLinks({
  sections,
  current,
  onSelect,
}: {
  sections: Section[];
  current?: string;
  onSelect?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-3 text-sm leading-snug">
      {sections.map(({ id, title, depth }) => (
        <li key={id} className={cn(depth === 1 && "pl-4")}>
          <a
            href={`#${id}`}
            onClick={onSelect}
            aria-current={id === current ? "location" : undefined}
            className="block text-muted-foreground transition-colors hover:text-foreground aria-[current=location]:text-foreground"
          >
            {title}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Section links: a sticky list on the left, or a sticky bar on small screens. */
export function Contents({ sections }: { sections: Section[] }) {
  const current = useCurrentSection(sections);
  const [open, setOpen] = useState(false);

  if (sections.length < 2) return null;

  return (
    <>
      <nav
        aria-label="On this page"
        className="sticky top-24 hidden max-h-[calc(100dvh-8rem)] self-start overflow-y-auto lg:col-start-1 lg:row-start-1 lg:block"
      >
        <SectionLinks sections={sections} current={current} />
      </nav>

      <nav
        aria-label="On this page"
        className="sticky top-16 z-10 -mx-5 border-y bg-background md:-mx-8 lg:hidden"
      >
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left text-sm md:px-8"
        >
          {sections.find(({ id }) => id === current)?.title}
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")}
          />
        </button>
        {open && (
          <div className="absolute inset-x-0 top-full max-h-[60dvh] overflow-y-auto border-b bg-background px-5 pt-1 pb-5 md:px-8">
            <SectionLinks
              sections={sections}
              current={current}
              onSelect={() => setOpen(false)}
            />
          </div>
        )}
      </nav>
    </>
  );
}
