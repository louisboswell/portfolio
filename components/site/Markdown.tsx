import ReactMarkdown, { type Components } from "react-markdown";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

const components: Components = {
  // The page title is the only h1.
  h1: ({ id, children }) => <h2 id={id}>{children}</h2>,
  a: ({ href, children }) => {
    const external = /^https?:/.test(href ?? "");
    return (
      <a href={href} {...(external && { target: "_blank", rel: "noopener noreferrer" })}>
        {children}
      </a>
    );
  },
  // Spans, because Markdown puts images inside paragraphs. The title is the caption.
  img: ({ src, alt, title }) => (
    <span className="figure">
      {/* eslint-disable-next-line @next/next/no-img-element -- size and host are unknown */}
      <img src={src} alt={alt ?? ""} loading="lazy" />
      {title && <span className="caption">{title}</span>}
    </span>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
};

export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug]}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
