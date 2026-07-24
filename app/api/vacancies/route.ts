import { getSistemInformasiVacancies } from "@/lib/kemnaker";

export async function GET() {
  const vacancies = await getSistemInformasiVacancies();
  return Response.json({ total: vacancies.length, data: vacancies });
}
