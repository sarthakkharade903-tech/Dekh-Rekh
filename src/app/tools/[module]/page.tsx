import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ModuleWorkspaceView } from "@/components/ModuleWorkspaceView";
import { PROTECTION_MODULES } from "@/data/mockThreats";
import type { ModuleSlug } from "@/types/unityvault";

export function generateStaticParams() {
  return PROTECTION_MODULES.map((mod) => ({ module: mod.slug }));
}

async function ModuleLoader({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module } = await params;
  const valid = PROTECTION_MODULES.some((m) => m.slug === module);
  if (!valid) {
    notFound();
  }
  return <ModuleWorkspaceView slug={module as ModuleSlug} />;
}

export default function ToolModulePage({
  params,
}: PageProps<"/tools/[module]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12 text-sm font-semibold text-ink-secondary sm:px-6">
          Loading...
        </div>
      }
    >
      <ModuleLoader params={params} />
    </Suspense>
  );
}
