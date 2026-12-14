import Link from "next/link";
import { notFound } from "next/navigation";
import { demoEscuela } from "@/server/demo-escuela/modo";
import { INSTITUTO } from "@/server/demo-escuela/datos";

export const dynamic = "force-dynamic";
export const metadata = { title: `Cursos nocturnos · ${INSTITUTO}` };

export default function CursosLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!demoEscuela()) notFound();
  return (
    <div className="h-dvh overflow-y-auto bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/cursos" className="font-serif text-xl italic">
            🌙 {INSTITUTO}
          </Link>
          <nav className="flex items-center gap-4 text-sm font-semibold text-text-2">
            <Link href="/cursos/probar" className="hover:text-foreground">
              Chat de prueba
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Personal
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs text-text-3">
        Demostración: institución, precios y fechas ficticios. No escribas datos personales reales.
      </footer>
    </div>
  );
}
