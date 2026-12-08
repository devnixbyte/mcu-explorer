import Link from "next/link";
import { Page } from "@/components/bits";

export default function NotFound() {
  return (
    <Page className="grid flex-1 place-items-center text-center">
      <div>
        <p className="eyebrow text-accent">404 · Pruned timeline</p>
        <h1 className="display mt-2 text-6xl">This branch doesn&apos;t exist</h1>
        <p className="text-muted mt-3 text-sm">The page you asked for isn&apos;t in any universe we&apos;ve mapped.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/" className="bg-accent rounded-lg px-4 py-2 text-sm font-semibold text-white">
            Back to the graph
          </Link>
          <Link href="/projects" className="chip px-4">
            Browse projects
          </Link>
        </div>
      </div>
    </Page>
  );
}
