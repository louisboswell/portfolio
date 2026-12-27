import Link from "next/link";

import { formatDate } from "@/lib/format";
import type { PostSummary } from "@/lib/sanity";

export function PostList({ posts }: { posts: PostSummary[] }) {
  if (!posts.length) {
    return <p className="text-muted-foreground">Nothing here yet.</p>;
  }

  return (
    <ul className="divide-y border-y">
      {posts.map((post) => (
        <li key={post.slug}>
          <Link href={`/blog/${post.slug}`} className="group block py-6">
            <time dateTime={post.publishedAt} className="text-sm text-muted-foreground">
              {formatDate(post.publishedAt)}
            </time>
            <h3 className="mt-1 text-xl font-medium tracking-tight underline-offset-4 group-hover:underline">
              {post.title}
            </h3>
            {post.summary && <p className="mt-2 text-muted-foreground">{post.summary}</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
