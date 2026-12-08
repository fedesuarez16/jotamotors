import { requirePageSession } from "@/lib/taller/session";
import { listStockBajo } from "@/lib/taller/repo";
import { TallerNav } from "./_components/TallerNav";

export const dynamic = "force-dynamic";

export default async function TallerLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession();
  const stockBajo = session.rol === "admin" ? await listStockBajo().then((l) => l.length).catch(() => 0) : 0;

  return (
    <div className="page">
      <TallerNav rol={session.rol} stockBajo={stockBajo} />
      {children}
    </div>
  );
}
