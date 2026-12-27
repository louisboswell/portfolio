import { createClient } from "@sanity/client";

// Neither value is secret: the dataset is public and only published content is read.
const client = createClient({
  projectId: "el72q4bq",
  dataset: "production",
  apiVersion: "2026-02-01",
  useCdn: true,
  perspective: "published",
});

/** How long a page is served before it is rebuilt from Sanity, in seconds. */
export const REVALIDATE_SECONDS = 60;

export interface SanityImage {
  url: string;
  width: number;
  height: number;
  hotspot: { x: number; y: number } | null;
  /** The share trimmed from each side in the Studio. */
  crop: { top: number; bottom: number; left: number; right: number } | null;
  alt: string | null;
  caption: string | null;
}

export interface HomePage {
  name: string;
  tagline: string | null;
  location: string | null;
  intro: string | null;
  portrait: SanityImage | null;
  artwork: SanityImage | null;
  favouritesLayout: "carousel" | "masonry";
  showProjects: boolean;
  projects: {
    _key: string;
    name: string;
    description: string | null;
    date: string | null;
    link: string | null;
  }[];
  career: {
    _key: string;
    role: string;
    organisation: string | null;
    period: string | null;
  }[];
  links: { _key: string; label: string; url: string }[];
  seoDescription: string | null;
}

export interface Favourite {
  id: string;
  title: string;
  image: { url: string; width: number; height: number };
  comment: string | null;
  link: string | null;
}

export interface PostSummary {
  title: string;
  slug: string;
  publishedAt: string;
  summary: string | null;
}

export interface Post extends PostSummary {
  artwork: SanityImage | null;
  body: string;
}

const IMAGE = `{
  "url": asset->url,
  "width": asset->metadata.dimensions.width,
  "height": asset->metadata.dimensions.height,
  "hotspot": select(defined(hotspot) => hotspot{x, y}, null),
  "crop": select(defined(crop) => crop{top, bottom, left, right}, null),
  "alt": alt,
  "caption": caption
}`;

const POST_FILTER = `_type == "post" && defined(slug.current) && defined(publishedAt)`;
const POST_SUMMARY = `title, "slug": slug.current, publishedAt, summary`;

export async function getHomePage(): Promise<HomePage> {
  const page = await client.fetch<HomePage | null>(
    `*[_id == "homePage"][0]{
      name, tagline, location, intro, seoDescription,
      "portrait": select(defined(portrait.asset) => portrait${IMAGE}, null),
      "artwork": select(showArtwork == true && defined(artwork.asset) => artwork${IMAGE}, null),
      "favouritesLayout": coalesce(favouritesLayout, "carousel"),
      "showProjects": showProjects == true,
      "projects": select(
        showProjects == true => coalesce(projects[]{_key, name, description, date, link}, []),
        []
      ),
      "career": coalesce(career[]{_key, role, organisation, period}, []),
      "links": coalesce(links[]{_key, label, url}, [])
    }`,
  );
  // Throwing keeps the last good version of the page online.
  if (!page) throw new Error("The home page document is missing in Sanity");
  // Preview only, do not merge: shows the unpublished profile picture.
  page.portrait = {
    url: "https://cdn.sanity.io/images/el72q4bq/production/096871044e72b06ae48674f7491bee7160e8a7d8-626x457.jpg",
    width: 626,
    height: 457,
    hotspot: null,
    crop: { top: 0.098468, bottom: 0.398249, left: 0.271565, right: 0.361022 },
    alt: null,
    caption: null,
  };
  return page;
}

/** Ordered by id, which is random, so that similar things do not sit together. */
export function getFavourites(): Promise<Favourite[]> {
  return client.fetch(
    `*[_type == "favourite" && defined(image.asset)] | order(_id asc){
      "id": _id,
      title,
      "image": image.asset->{
        url,
        "width": metadata.dimensions.width,
        "height": metadata.dimensions.height
      },
      comment,
      link
    }`,
  );
}

export function getPosts(): Promise<PostSummary[]> {
  return client.fetch(
    `*[${POST_FILTER}] | order(publishedAt desc, _createdAt desc){${POST_SUMMARY}}`,
  );
}

export function getPost(slug: string): Promise<Post | null> {
  return client.fetch(
    `*[${POST_FILTER} && slug.current == $slug][0]{
      ${POST_SUMMARY},
      "artwork": select(defined(artwork.asset) => artwork${IMAGE}, null),
      "body": coalesce(body, "")
    }`,
    { slug },
  );
}
