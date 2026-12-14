import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { computeAvailability } from "@/server/agenda/availability";
import { institutoId } from "@/server/demo-escuela/agendar";
import { cursoPorSlug, pesos } from "@/server/demo-escuela/datos";
import { reservar } from "./actions";

const ERRORES: Record<string, string> = {
  datos: "Revisa tu nombre, tu WhatsApp (mínimo 8 números) y el horario.",
  ocupado: "Ese horario se acaba de ocupar. Elige otro.",
  espera: "Demasiados intentos. Espera unos minutos.",
  lleno: "Por ahora no hay más citas disponibles.",
};

const TZ = "America/Mexico_City";
const formatoDia = new Intl.DateTimeFormat("es-MX", {
  timeZone: TZ, weekday: "long", day: "numeric", month: "long",
});
const formatoHora = new Intl.DateTimeFormat("es-MX", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});

export default async function AgendarPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ curso?: string; error?: string; listo?: string }> }>) {
  const { curso: slug, error, listo } = await searchParams;
  const curso = cursoPorSlug(slug);
  if (!curso) redirect("/cursos");

  if (listo) {
    return (
      <div className="mx-auto max-w-lg text-center">
        <h1 className="font-serif text-4xl italic">¡Cita agendada!</h1>
        <p className="mt-4 text-lg">{listo}</p>
        <p className="mt-2 text-text-2">
          Orientación sobre {curso.nombre}. Lleva tu identificación y tu último certificado.
        </p>
        <Link href="/cursos" className={`${buttonVariants({ variant: "outline" })} mt-6`}>
          Ver más cursos
        </Link>
      </div>
    );
  }

  const organizationId = await institutoId();
  const libres = organizationId ? await computeAvailability(organizationId) : [];
  const porDia = new Map<string, typeof libres>();
  for (const s of libres) {
    const dia = formatoDia.format(new Date(s.startUtc));
    porDia.set(dia, [...(porDia.get(dia) ?? []), s]);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/cursos" className="text-sm text-text-2 hover:text-foreground">
        ← Todos los cursos
      </Link>
      <h1 className="mt-3 font-serif text-3xl italic">{curso.nombre}</h1>
      <p className="mt-1 text-sm text-text-2">
        {curso.horario} · inicia el {curso.inicio} · {pesos(curso.mensualidad)} al mes
      </p>
      {error && ERRORES[error] && <p className="mt-4 text-sm text-destructive">{ERRORES[error]}</p>}

      <form action={reservar} className="mt-6 space-y-5">
        <input type="hidden" name="curso" value={curso.slug} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="nombre">Tu nombre</Label>
            <Input id="nombre" name="nombre" required minLength={2} maxLength={80} autoComplete="name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="telefono">Tu WhatsApp</Label>
            <Input id="telefono" name="telefono" type="tel" required autoComplete="tel" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="comentario">¿Algo que quieras preguntar? (opcional)</Label>
          <Input id="comentario" name="comentario" maxLength={300} />
        </div>

        <fieldset>
          <legend className="text-sm font-semibold">
            Elige día y hora de tu orientación (hora del centro de México)
          </legend>
          {libres.length === 0 && (
            <p className="mt-2 text-sm text-text-2">No hay horarios disponibles.</p>
          )}
          <div className="mt-2 space-y-2">
            {[...porDia.entries()].map(([dia, slots], i) => (
              <details key={dia} open={i === 0} className="rounded-xl border border-border px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold first-letter:uppercase">{dia}</summary>
                <div className="mt-3 flex flex-wrap gap-2">
                  {slots.map((s) => (
                    <label key={s.startUtc} className="cursor-pointer">
                      <input type="radio" name="horario" value={s.startUtc} required className="peer sr-only" />
                      <span className="inline-block rounded-full border border-border-strong px-3 py-1.5 text-sm peer-checked:border-brand peer-checked:bg-brand peer-checked:text-brand-fg peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                        {formatoHora.format(new Date(s.startUtc))}
                      </span>
                    </label>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </fieldset>

        <Button type="submit" disabled={libres.length === 0}>
          Confirmar cita
        </Button>
      </form>
    </div>
  );
}
