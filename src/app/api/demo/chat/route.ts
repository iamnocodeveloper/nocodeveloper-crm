import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { institutoId } from "@/server/demo-escuela/agendar";
import { abrirHilo, guardarMensaje, ultimosMensajes } from "@/server/demo-escuela/hilo";
import { pensarRespuesta } from "@/server/demo-escuela/ia";
import { demoEscuela } from "@/server/demo-escuela/modo";

export const dynamic = "force-dynamic";

const COOKIE = "demo_chat";
const cuerpo = z.object({ mensaje: z.string().trim().min(1).max(500) });

async function visitante(): Promise<string | null> {
  const v = (await cookies()).get(COOKIE)?.value;
  return v && /^[0-9a-f-]{36}$/.test(v) ? v : null;
}

async function hiloDe(id: string) {
  const organizationId = await institutoId();
  if (!organizationId) return null;
  const hilo = await abrirHilo({
    organizationId, waIdentity: `web:${id}`, nombre: `Visitante web ${id.slice(0, 4)}`,
  });
  return { organizationId, ...hilo };
}

/** Historial del visitante (incluye lo que conteste una persona desde la Bandeja). */
export async function GET() {
  if (!demoEscuela()) return new Response(null, { status: 404 });
  const id = await visitante();
  const hilo = id ? await hiloDe(id) : null;
  const mensajes = hilo ? await ultimosMensajes(hilo.conversationId) : [];
  return NextResponse.json({ mensajes });
}

export async function POST(req: Request) {
  if (!demoEscuela()) return new Response(null, { status: 404 });
  const datos = cuerpo.safeParse(await req.json().catch(() => null));
  if (!datos.success) return NextResponse.json({ aviso: "Escribe un mensaje corto." }, { status: 400 });
  if (!checkRateLimit(`demo-chat:${clientIp(req.headers)}`, { windowMs: 10 * 60_000, max: 25 }).allowed) {
    return NextResponse.json({ aviso: "Demasiados mensajes. Espera unos minutos." }, { status: 429 });
  }

  const id = (await visitante()) ?? randomUUID();
  const hilo = await hiloDe(id);
  if (!hilo) return NextResponse.json({ aviso: "La demo todavía no está lista." }, { status: 503 });
  await guardarMensaje({
    organizationId: hilo.organizationId, conversationId: hilo.conversationId,
    direccion: "in", texto: datos.data.mensaje,
  });

  let aviso: string | null = null;
  if (hilo.aiEnabled) {
    const r = await pensarRespuesta(hilo.organizationId, hilo.conversationId);
    if (r.ok) {
      await guardarMensaje({
        organizationId: hilo.organizationId, conversationId: hilo.conversationId,
        direccion: "out", texto: r.texto, ia: true,
      });
    } else aviso = r.motivo;
  }

  const res = NextResponse.json({ mensajes: await ultimosMensajes(hilo.conversationId), aviso });
  res.cookies.set(COOKIE, id, {
    httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 7, path: "/",
  });
  return res;
}
