import Link from "next/link";
import { Collapsible, CollapsibleContent, CollapsibleZeile } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { DOKU, dokuHref } from "@/site/doku-liste";

/** Seitenleiste der Dokumentation; am Handy aufklappbar über dem Text. */
export function DokuNavigation({ aktiv }: { aktiv?: string }) {
  const liste = (
    <nav aria-label="Dokumentation" className="flex flex-col gap-6">
      <Link
        href="/docs/"
        className={cn("flex min-h-11 items-center font-semibold hover:underline lg:min-h-9", !aktiv && "text-red-700 dark:text-red-400")}
        aria-current={!aktiv ? "page" : undefined}
      >
        Übersicht
      </Link>
      {DOKU.map((gruppe) => (
        <div key={gruppe.id} className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{gruppe.titel}</p>
          <ul className="flex flex-col">
            {gruppe.eintraege.map((d) => (
              <li key={d.pfad}>
                <Link
                  href={dokuHref(d.pfad)}
                  aria-current={aktiv === d.pfad ? "page" : undefined}
                  className={cn(
                    "-ml-3 flex min-h-11 items-center rounded-md border-l-2 border-transparent py-1.5 pl-3 lg:min-h-9 text-muted-foreground hover:text-foreground",
                    aktiv === d.pfad && "border-red-700 font-medium text-foreground dark:border-red-400",
                  )}
                >
                  {d.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <Collapsible className="rounded-lg border bg-card lg:hidden">
        <CollapsibleZeile className="min-h-12 px-4">Inhalt der Dokumentation</CollapsibleZeile>
        <CollapsibleContent>
          <div className="border-t px-4 py-4 pl-7">{liste}</div>
        </CollapsibleContent>
      </Collapsible>
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-4 pl-3">{liste}</div>
      </aside>
    </>
  );
}
