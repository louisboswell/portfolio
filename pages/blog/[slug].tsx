import type { GetStaticPaths, GetStaticProps } from "next";

import { Markdown } from "@/components/site/Markdown";
import { Page, type Site } from "@/components/site/Page";
import { formatDate } from "@/lib/format";
import { getSections, type Section } from "@/lib/markdown";
import { getHomePage, getPost, getPosts, REVALIDATE_SECONDS, type Post } from "@/lib/sanity";

interface Props {
  site: Site;
  post: Post;
  sections: Section[];
}

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: (await getPosts()).map(({ slug }) => ({ params: { slug } })),
  // Posts published after a deploy are built on their first visit.
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const [{ name, links }, post] = await Promise.all([
    getHomePage(),
    getPost(String(params?.slug)),
  ]);
  if (!post) return { notFound: true, revalidate: REVALIDATE_SECONDS };

  return {
    props: { site: { name, links }, post, sections: getSections(post.body) },
    revalidate: REVALIDATE_SECONDS,
  };
};

export default function BlogPost({ site, post, sections }: Props) {
  return (
    <Page
      site={site}
      path={`/blog/${post.slug}`}
      title={post.title}
      description={post.summary}
      meta={<time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>}
      subtitle={post.summary && <p>{post.summary}</p>}
      artwork={post.artwork}
      sections={sections}
    >
      <Markdown>{post.body}</Markdown>
    </Page>
  );
}
