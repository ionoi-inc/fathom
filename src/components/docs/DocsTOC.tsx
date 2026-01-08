"use client";

import { useEffect, useState } from "react";

interface Heading {
  id: string;
  text: string;
  level: number;
}

export function DocsTOC({ content }: { content: string }) {
  const [headings, setHeadings] = useState<Heading[]>([]);

  useEffect(() => {
    // Extract headings from markdown content
    const headingRegex = /^(#{1,6})\s+(.+)$/gm;
    const matches: Heading[] = [];
    let match;

    while ((match = headingRegex.exec(content)) !== null) {
      const level = match[1].length;
      const text = match[2].trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      matches.push({ id, text, level });
    }

    setHeadings(matches);
  }, [content]);

  if (headings.length === 0) {
    return null;
  }

  return (
    <aside className="hidden xl:block w-64 border-l border-white/10 bg-black/20 p-6 fixed right-0 top-20 h-[calc(100vh-5rem)] overflow-y-auto">
      <div className="mb-4">
        <h3 className="text-xs font-bold text-electric-blue uppercase tracking-wider">
          Table of Contents
        </h3>
      </div>
      <nav className="space-y-1">
        {headings.map((heading) => (
          <a
            key={heading.id}
            href={`#${heading.id}`}
            className={`block text-sm text-gray-400 hover:text-electric-blue transition-colors ${
              heading.level === 1 ? "font-bold" : ""
            } ${
              heading.level === 2 ? "ml-2" : ""
            } ${
              heading.level === 3 ? "ml-4" : ""
            } ${
              heading.level >= 4 ? "ml-6" : ""
            }`}
          >
            {heading.text}
          </a>
        ))}
      </nav>
    </aside>
  );
}

