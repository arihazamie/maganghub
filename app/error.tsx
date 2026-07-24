"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  console.error(error);
  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 pt-14 pb-20 lg:px-10">
      <Card className="border-dashed p-10 text-center text-muted-foreground">
        <p className="mb-3">
          Gagal memuat data lowongan. Kemnaker API mungkin sedang lambat.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mx-auto"
          onClick={() => reset()}>
          Coba lagi
        </Button>
      </Card>
    </main>
  );
}
