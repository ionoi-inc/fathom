import { notFound } from 'next/navigation';
import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import { DocsSidebar } from '@/components/docs/DocsSidebar';
import { DocsTOC } from '@/components/docs/DocsTOC';
import { mdxComponents } from '@/components/docs/mdx-components';

const docsDirectory = path.join(process.cwd(), 'src/content/docs');

interface PageProps {
  params: Promise<{ locale: string; slug?: string[] }>;
}

async function getDocContent(slug: string[] = []) {
  try {
    // Build file path
    const filePath = slug.length === 0
      ? path.join(docsDirectory, 'index.mdx')
      : path.join(docsDirectory, ...slug) + '.mdx';

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const fileContents = fs.readFileSync(filePath, 'utf8');
    const { data: frontmatter, content } = matter(fileContents);

    return {
      frontmatter,
      content,
    };
  } catch (error) {
    console.error('Error reading doc file:', error);
    return null;
  }
}

function getDocSlug(slug: string[] = []): string {
  return slug.length === 0 ? 'index' : slug.join('/');
}

export default async function DocumentationPage({ params }: PageProps) {
  const { slug = [] } = await params;
  const doc = await getDocContent(slug);

  if (!doc) {
    notFound();
  }

  const currentSlug = getDocSlug(slug);

  return (
    <div className="flex min-h-screen">
      <DocsSidebar currentPath={currentSlug} />
      <div className="flex-1 flex flex-col lg:ml-64">
        <article className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 lg:py-16">
          <div className="prose prose-invert max-w-none prose-xs sm:prose-sm lg:prose-base">
            <MDXRemote
              source={doc.content}
              components={mdxComponents}
              options={{
                mdxOptions: {
                  remarkPlugins: [remarkGfm],
                },
              }}
            />
          </div>
        </article>
        <DocsTOC content={doc.content} />
      </div>
    </div>
  );
}

