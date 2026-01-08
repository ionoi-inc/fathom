import type { MDXComponents } from "mdx/types";

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h1: ({ children, ...props }) => (
      <h1
        className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-4 sm:mb-6 mt-4 sm:mt-6 lg:mt-8 border-b border-white/10 pb-2 sm:pb-4"
        {...props}
      >
        {children}
      </h1>
    ),
    h2: ({ children, ...props }) => (
      <h2
        className="text-xl sm:text-2xl lg:text-3xl font-bold text-white mb-3 sm:mb-4 mt-6 sm:mt-8 border-b border-white/10 pb-2"
        {...props}
      >
        {children}
      </h2>
    ),
    h3: ({ children, ...props }) => (
      <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-electric-blue mb-2 sm:mb-3 mt-4 sm:mt-6" {...props}>
        {children}
      </h3>
    ),
    h4: ({ children, ...props }) => (
      <h4 className="text-base sm:text-lg lg:text-xl font-bold text-white mb-2 mt-3 sm:mt-4" {...props}>
        {children}
      </h4>
    ),
    p: ({ children, ...props }) => (
      <p className="text-gray-300 leading-relaxed mb-3 sm:mb-4 text-sm sm:text-base" {...props}>
        {children}
      </p>
    ),
    a: ({ children, href, ...props }) => (
      <a
        href={href}
        className="text-electric-blue hover:text-electric-blue/80 underline break-words"
        {...props}
      >
        {children}
      </a>
    ),
    ul: ({ children, ...props }) => (
      <ul className="list-disc list-inside text-gray-300 mb-3 sm:mb-4 space-y-1 sm:space-y-2 text-sm sm:text-base" {...props}>
        {children}
      </ul>
    ),
    ol: ({ children, ...props }) => (
      <ol className="list-decimal list-inside text-gray-300 mb-3 sm:mb-4 space-y-1 sm:space-y-2 text-sm sm:text-base" {...props}>
        {children}
      </ol>
    ),
    li: ({ children, ...props }) => (
      <li className="text-gray-300 mb-1" {...props}>
        {children}
      </li>
    ),
    code: ({ children, ...props }) => (
      <code
        className="bg-black/50 text-electric-blue px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-xs sm:text-sm font-mono break-words"
        {...props}
      >
        {children}
      </code>
    ),
    pre: ({ children, ...props }) => (
      <pre
        className="bg-black/50 border border-white/10 rounded-lg p-3 sm:p-4 overflow-x-auto mb-3 sm:mb-4 text-xs sm:text-sm"
        {...props}
      >
        {children}
      </pre>
    ),
    blockquote: ({ children, ...props }) => (
      <blockquote
        className="border-l-4 border-electric-blue pl-3 sm:pl-4 italic text-gray-400 my-3 sm:my-4 text-sm sm:text-base"
        {...props}
      >
        {children}
      </blockquote>
    ),
    table: ({ children, ...props }) => (
      <div className="overflow-x-auto mb-3 sm:mb-4 -mx-4 sm:mx-0">
        <table className="min-w-full border border-white/10 text-xs sm:text-sm" {...props}>
          {children}
        </table>
      </div>
    ),
    thead: ({ children, ...props }) => (
      <thead className="bg-white/5" {...props}>
        {children}
      </thead>
    ),
    th: ({ children, ...props }) => (
      <th className="border border-white/10 px-2 sm:px-4 py-1.5 sm:py-2 text-left text-electric-blue font-bold text-xs sm:text-sm" {...props}>
        {children}
      </th>
    ),
    td: ({ children, ...props }) => (
      <td className="border border-white/10 px-2 sm:px-4 py-1.5 sm:py-2 text-gray-300 text-xs sm:text-sm" {...props}>
        {children}
      </td>
    ),
    hr: ({ ...props }) => (
      <hr className="border-white/10 my-4 sm:my-6 lg:my-8" {...props} />
    ),
    ...components,
  };
}

export const mdxComponents = useMDXComponents({});

