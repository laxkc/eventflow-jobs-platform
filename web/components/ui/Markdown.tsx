"use client";

import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none prose-zinc">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          h1: (p) => <h2 className="text-xl font-semibold mt-4 mb-2" {...p} />,
          h2: (p) => <h3 className="text-lg font-semibold mt-3 mb-2" {...p} />,
          ul: (p) => <ul className="list-disc list-inside space-y-1" {...p} />,
          a: (p) => <a className="text-emerald-700 dark:text-emerald-400 underline" {...p} />,
          p: (p) => <p className="leading-relaxed text-zinc-700 dark:text-zinc-300" {...p} />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
