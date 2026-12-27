import Head from "next/head";
import Link from "next/link";
import type { ReactNode } from "react";

import ModeToggle from "@/components/ui/homebrew/ThemeToggle";
import type { Section } from "@/lib/markdown";
import type { HomePage, SanityImage } from "@/lib/sanity";
import { cn } from "@/lib/utils";

import { Artwork } from "./Artwork";
import { Contents } from "./Contents";

const SITE_URL = "https://www.louisboswell.com";

export type Site = Pick<HomePage, "name" | "links">;

interface PageProps {
  site: Site;
  path: string;
  title: string;
  description?: string | null;
  meta?: ReactNode;
  subtitle?: ReactNode;
  /** Shown directly under the heading. */
  feature?: ReactNode;
  artwork?: SanityImage | null;
  sections?: Section[];
  children: ReactNode;
}

/** The shared layout: centred heading, wide artwork, then sections beside the text. */
export function Page({
  site,
  path,
  title,
  description,
  meta,
  subtitle,
  feature,
  artwork,
  sections = [],
  children,
}: PageProps) {
  const fullTitle = title === site.name ? title : `${title} | ${site.name}`;

  return (
    <>
      <Head>
        <title>{fullTitle}</title>
        <link key="canonical" rel="canonical" href={SITE_URL + path} />
        <meta key="og:title" property="og:title" content={title} />
        <meta key="og:url" property="og:url" content={SITE_URL + path} />
        {description && <meta key="description" name="description" content={description} />}
        {description && (
          <meta key="og:description" property="og:description" content={description} />
        )}
        {artwork && (
          <meta
            key="og:image"
            property="og:image"
            content={`${artwork.url}?w=1200&h=630&fit=crop&fm=jpg`}
          />
        )}
        {artwork && <meta key="twitter:card" name="twitter:card" content="summary_large_image" />}
      </Head>

      <header className="sticky top-0 z-20 bg-background">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8">
          <Link href="/" className="font-medium tracking-tight">
            {site.name}
          </Link>
          <div className="flex items-center gap-5 text-sm">
            <Link href="/blog" className="underline-offset-4 hover:underline">
              Blog
            </Link>
            <ModeToggle />
          </div>
        </div>
      </header>

      <main>
        <div
          className={cn(
            "mx-auto flex max-w-4xl flex-col items-center px-5 pt-12 text-center md:pt-20",
            feature ? "pb-5 md:pb-7" : "pb-12 md:pb-16",
          )}
        >
          {meta && <div className="mb-8 text-sm">{meta}</div>}
          <h1 className="text-4xl leading-[1.08] font-medium tracking-[-0.03em] text-balance md:text-6xl">
            {title}
          </h1>
          {subtitle && <div className="mt-6 max-w-2xl text-balance">{subtitle}</div>}
        </div>

        {feature}

        {artwork && <Artwork image={artwork} />}

        <div
          className={cn(
            "mx-auto grid max-w-7xl gap-x-8 px-5 md:px-8 lg:grid-cols-[13rem_minmax(0,1fr)_13rem]",
            // The feature brings some space of its own.
            feature ? "pt-7 md:pt-11" : "pt-12 md:pt-16",
          )}
        >
          <Contents sections={sections} />
          <div className="mx-auto w-full max-w-2xl min-w-0 pt-8 lg:col-start-2 lg:row-start-1 lg:pt-0">
            {children}
          </div>
        </div>
      </main>

      <footer className="mx-auto mt-24 max-w-7xl px-5 pb-10 md:px-8">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-6 text-sm text-muted-foreground">
          {site.links.map((link) => (
            <li key={link._key}>
              <a
                href={link.url}
                {...(!link.url.startsWith("mailto:") && {
                  target: "_blank",
                  rel: "noopener noreferrer",
                })}
                className="hover:text-foreground"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </>
  );
}
