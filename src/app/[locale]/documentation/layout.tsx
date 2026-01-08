import FloatingHeader from "@/components/layout/FloatingHeader";
import { DocsLayout } from "@/components/docs/DocsLayout";

export default function DocumentationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-void-black text-white font-mono selection:bg-electric-blue selection:text-black">
      <FloatingHeader />
      <DocsLayout>{children}</DocsLayout>
    </main>
  );
}

