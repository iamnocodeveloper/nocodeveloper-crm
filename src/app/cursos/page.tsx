import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CURSOS, pesos } from "@/server/demo-escuela/datos";

export default function CursosPage() {
  return (
    <>
      <h1 className="font-serif text-4xl italic sm:text-5xl">Estudia de noche, avanza de día</h1>
      <p className="mt-3 max-w-2xl text-text-2">
        Estudios superiores y cursos para adultos que trabajan. Elige un curso y agenda una
        orientación sin costo.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {CURSOS.map((c) => (
          <article key={c.slug} className="flex flex-col rounded-2xl border border-border p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-3">
              {c.area} · {c.nivel}
            </p>
            <h2 className="mt-1 text-lg font-semibold">{c.nombre}</h2>
            <p className="mt-2 text-sm text-text-2">{c.resumen}</p>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-text-3">Horario</dt>
              <dd>{c.horario}</dd>
              <dt className="text-text-3">Inicio</dt>
              <dd>{c.inicio}</dd>
              <dt className="text-text-3">Duración</dt>
              <dd>
                {c.duracion} · {c.modalidad}
              </dd>
              <dt className="text-text-3">Costo</dt>
              <dd>
                {pesos(c.mensualidad)} al mes (inscripción {pesos(c.inscripcion)})
              </dd>
              <dt className="text-text-3">Requisitos</dt>
              <dd>{c.requisitos}</dd>
              <dt className="text-text-3">Cupo</dt>
              <dd>{c.cupos} lugares por grupo</dd>
            </dl>
            <div className="mt-auto pt-5">
              <Link href={`/cursos/agendar?curso=${c.slug}`} className={buttonVariants()}>
                Agendar orientación
              </Link>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
