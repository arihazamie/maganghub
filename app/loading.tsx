import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <main
      className="page"
      aria-busy="true"
      aria-live="polite">
      <span className="sr-only">Memuat lowongan…</span>

      <header className="header">
        <Skeleton className="h-4 w-40 mb-3" />
        <Skeleton className="h-9 w-3/4 mb-2" />
        <Skeleton className="h-4 w-full mb-1" />
        <Skeleton className="h-4 w-2/3 mb-4" />

        <div className="grid grid-cols-3 gap-3 mt-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card
              key={i}
              className="p-4 flex flex-col items-center gap-2">
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-3 w-20" />
            </Card>
          ))}
        </div>
      </header>

      <div className="flex items-center gap-2 my-4">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-9" />
      </div>

      <div className="flex gap-2 mb-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-8 w-24"
          />
        ))}
      </div>

      <Skeleton className="h-4 w-40 mb-3" />

      <ul className="flex flex-col gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <li key={i}>
            <Card className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
              </div>
              <div className="sm:w-40 space-y-2">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-1.5 w-full" />
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
