import type { GetStaticProps } from "next";

import { Page, type Site } from "@/components/site/Page";
import { PostList } from "@/components/site/PostList";
import { getHomePage, getPosts, REVALIDATE_SECONDS, type PostSummary } from "@/lib/sanity";

interface Props {
  site: Site;
  posts: PostSummary[];
}

export const getStaticProps: GetStaticProps<Props> = async () => {
  const [{ name, links }, posts] = await Promise.all([getHomePage(), getPosts()]);
  return { props: { site: { name, links }, posts }, revalidate: REVALIDATE_SECONDS };
};

export default function Blog({ site, posts }: Props) {
  return (
    <Page site={site} path="/blog" title="Blog" description={`Writing by ${site.name}.`}>
      <PostList posts={posts} />
    </Page>
  );
}
