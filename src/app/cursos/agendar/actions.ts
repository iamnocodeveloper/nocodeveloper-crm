"use server";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { BookingError } from "@/server/agenda/service";
import { agendarDesdeWeb, demasiadasCitas, institutoId } from "@/server/demo-escuela/agendar";
import { cursoPorSlug } from "@/server/demo-escuela/datos";
import { demoEscuela } from "@/server/demo-escuela/modo";

const formulario = z.object({
  nombre: z.string().trim().min(2).max(80),
  telefono: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().min(8).max(15)),
  horario: z.string().datetime(),
  comentario: z.string().trim().max(300).default(""),
});

export async function reservar(data: FormData): Promise<void> {
  if (!demoEscuela()) notFound();
  const curso = cursoPorSlug(String(data.get("curso") ?? ""));
  if (!curso) redirect("/cursos");
  const volver = (error: string) => `/cursos/agendar?curso=${curso.slug}&error=${error}`;

  const datos = formulario.safeParse(Object.fromEntries(data));
  if (!datos.success) redirect(volver("datos"));

  const ip = clientIp(await headers());
  if (!checkRateLimit(`cursos:${ip}`, { windowMs: 10 * 60_000, max: 8 }).allowed) {
    redirect(volver("espera"));
  }

  const organizationId = await institutoId();
  if (!organizationId || (await demasiadasCitas(organizationId))) redirect(volver("lleno"));

  let label: string;
  try {
    const cita = await agendarDesdeWeb({
      organizationId,
      curso,
      nombre: datos.data.nombre,
      telefono: datos.data.telefono,
      startUtc: datos.data.horario,
      comentario: datos.data.comentario,
    });
    label = cita.label;
  } catch (err) {
    if (err instanceof BookingError) redirect(volver("ocupado"));
    throw err;
  }
  redirect(`/cursos/agendar?curso=${curso.slug}&listo=${encodeURIComponent(label)}`);
}
