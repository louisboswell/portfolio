import type { GetStaticProps } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Portrait } from "@/components/site/Artwork";
import { Carousel } from "@/components/site/Carousel";
import { Markdown } from "@/components/site/Markdown";
import { Masonry } from "@/components/site/Masonry";
import { Page } from "@/components/site/Page";
import { PostList } from "@/components/site/PostList";
import type { Section } from "@/lib/markdown";
import {
  getFavourites,
  getHomePage,
  getPosts,
  REVALIDATE_SECONDS,
  type Favourite,
  type HomePage,
  type PostSummary,
} from "@/lib/sanity";

const LATEST_POSTS = 3;

interface Props {
  home: HomePage;
  posts: PostSummary[];
  favourites: Favourite[];
  sections: Section[];
}

function showsMasonry(home: HomePage, favourites: Favourite[]) {
  return favourites.length > 0 && home.favouritesLayout === "masonry";
}

export const getStaticProps: GetStaticProps<Props> = async () => {
  const [home, posts, favourites] = await Promise.all([getHomePage(), getPosts(), getFavourites()]);

  const sections: Section[] = [];
  if (home.intro) sections.push({ id: "about", title: "About", depth: 0 });
  if (home.career.length) sections.push({ id: "career", title: "Career", depth: 0 });
  if (home.projects.length) sections.push({ id: "projects", title: "Projects", depth: 0 });
  if (showsMasonry(home, favourites)) {
    sections.push({ id: "likes", title: "Things I like", depth: 0 });
  }
  if (posts.length) sections.push({ id: "blog", title: "Blog", depth: 0 });

  return {
    props: { home, posts: posts.slice(0, LATEST_POSTS), favourites, sections },
    revalidate: REVALIDATE_SECONDS,
  };
};

function HomeSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="mb-16 last:mb-0">
      <h2 id={id} className="mb-6 border-b pb-3 text-2xl font-medium tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function Home({ home, posts, favourites, sections }: Props) {
  return (
    <Page
      site={home}
      path="/"
      title={home.name}
      description={home.seoDescription}
      meta={home.portrait && <Portrait image={home.portrait} name={home.name} />}
      subtitle={
        <>
          {home.tagline && <p>{home.tagline}</p>}
          {home.location && <p className="text-muted-foreground">{home.location}</p>}
        </>
      }
      feature={
        favourites.length > 0 &&
        home.favouritesLayout === "carousel" && <Carousel favourites={favourites} />
      }
      artwork={home.artwork}
      sections={sections}
    >
      {home.intro && (
        <HomeSection id="about" title="About">
          <Markdown>{home.intro}</Markdown>
        </HomeSection>
      )}

      {home.career.length > 0 && (
        <HomeSection id="career" title="Career">
          <ul className="flex flex-col gap-6">
            {home.career.map((entry) => (
              <li key={entry._key} className="flex items-baseline justify-between gap-6">
                <div>
                  <h3 className="font-medium">{entry.role}</h3>
                  <p className="text-muted-foreground">{entry.organisation}</p>
                </div>
                <p className="shrink-0 text-sm text-muted-foreground">{entry.period}</p>
              </li>
            ))}
          </ul>
        </HomeSection>
      )}

      {home.projects.length > 0 && (
        <HomeSection id="projects" title="Projects">
          <ul className="flex flex-col gap-6">
            {home.projects.map((project) => (
              <li key={project._key}>
                <div className="flex items-baseline justify-between gap-6">
                  <h3 className="font-medium">
                    {project.link ? (
                      <a
                        href={project.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline-offset-4 hover:underline"
                      >
                        {project.name}
                      </a>
                    ) : (
                      project.name
                    )}
                  </h3>
                  <p className="shrink-0 text-sm text-muted-foreground">{project.date}</p>
                </div>
                <p className="mt-1 text-muted-foreground">{project.description}</p>
              </li>
            ))}
          </ul>
        </HomeSection>
      )}

      {showsMasonry(home, favourites) && (
        <HomeSection id="likes" title="Things I like">
          <Masonry favourites={favourites} />
        </HomeSection>
      )}

      {posts.length > 0 && (
        <HomeSection id="blog" title="Blog">
          <PostList posts={posts} />
          <Link href="/blog" className="mt-8 inline-block underline underline-offset-4">
            All posts
          </Link>
        </HomeSection>
      )}
    </Page>
  );
}
