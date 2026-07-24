import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <main
      className="mx-auto w-full max-w-[1600px] px-6 pt-14 pb-20 lg:px-10"
      aria-busy="true"
      aria-live="polite">
      <span className="sr-only">Memuat lowongan…</span>

      <header className="mb-10">
        <Skeleton className="h-4 w-40 mb-3" />
        <Skeleton className="h-9 w-3/4 mb-2" />
        <Skeleton className="h-4 w-full mb-1" />
        <Skeleton className="h-4 w-2/3 mb-4" />

        <div className="grid grid-cols-2 gap-3 mt-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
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

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <li key={i}>
            <Card className="flex flex-col gap-3 p-4">
              <div className="space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
              </div>
              <Skeleton className="h-7 w-24" />
              <div className="space-y-2 border-t border-border pt-3">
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
