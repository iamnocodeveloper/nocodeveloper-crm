import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSessionOrNull } from "@/lib/auth/session";
import { demoEscuela } from "@/server/demo-escuela/modo";
import { conectarQr, desconectarQr, estadoQr, guardarAjustes, leerAjustes } from "@/server/demo-escuela/qr";
import { Refrescar } from "./refrescar";

export const dynamic = "force-dynamic";

/** Solo el dueño toca la conexión. */
async function soloDueno() {
  if (!demoEscuela()) notFound();
  const session = await getSessionOrNull();
  if (!session) redirect("/login");
  if (session.role !== "owner") redirect("/inbox");
}

async function conectar() {
  "use server";
  await soloDueno();
  await conectarQr();
  revalidatePath("/conectar");
}

async function desconectar() {
  "use server";
  await soloDueno();
  await desconectarQr();
  revalidatePath("/conectar");
}

async function guardar(data: FormData) {
  "use server";
  await soloDueno();
  const numeros = String(data.get("numeros") ?? "")
    .split(/[,\n]/)
    .map((n) => n.replace(/\D/g, ""))
    .filter((n) => n.length >= 8)
    .slice(0, 5);
  await guardarAjustes({ iaActiva: data.get("ia") === "on", numeros });
  revalidatePath("/conectar");
}

const TARJETA = "rounded-2xl border border-border p-5";

export default async function ConectarPage() {
  await soloDueno();
  const { estado, qr, numero } = estadoQr();
  const ajustes = await leerAjustes();

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <h1 className="text-2xl font-semibold">Probar y conectar</h1>

        <section className={TARJETA}>
          <h2 className="font-semibold">1. Pon la llave de IA</h2>
          <p className="mt-1 text-sm text-text-2">
            Entra en <Link className="underline" href="/settings/ai">Ajustes → IA</Link>, elige tu
            proveedor, pega tu llave, escribe el modelo y pulsa «Probar conexión».
          </p>
        </section>

        <section className={TARJETA}>
          <h2 className="font-semibold">2. Prueba sin WhatsApp (sin riesgo)</h2>
          <p className="mt-1 text-sm text-text-2">
            Abre <Link className="underline" href="/cursos/probar" target="_blank">el chat de prueba</Link>,
            escribe como un alumno y mira la conversación en la{" "}
            <Link className="underline" href="/inbox">Bandeja</Link>. Cambia lo que sabe el asistente en{" "}
            <Link className="underline" href="/agent">Agente</Link>.
          </p>
        </section>

        <section className={TARJETA}>
          <h2 className="font-semibold">3. WhatsApp por código QR (opcional, con Baileys)</h2>
          <p className="mt-1 text-sm text-destructive">
            Conexión NO oficial: WhatsApp puede bloquear el número. Usa un número de prueba, nunca el
            principal, y no hagas envíos masivos.
          </p>

          {estado === "apagado" && (
            <form action={conectar} className="mt-3">
              <Button type="submit">Mostrar código QR</Button>
            </form>
          )}
          {estado === "conectando" && <p className="mt-3 text-sm">Conectando…</p>}
          {estado === "esperando_qr" && qr && (
            <div className="mt-3">
              <p className="text-sm text-text-2">
                En el teléfono de prueba: WhatsApp → Dispositivos vinculados → Vincular un dispositivo.
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Código QR de WhatsApp" width={280} height={280} className="mt-2 rounded-lg bg-white p-2" />
            </div>
          )}
          {estado === "conectado" && <p className="mt-3 text-sm font-semibold">✅ Conectado: +{numero}</p>}
          {estado !== "apagado" && (
            <form action={desconectar} className="mt-3">
              <Button type="submit" variant="outline">Desconectar</Button>
            </form>
          )}
          {estado !== "apagado" && estado !== "conectado" && <Refrescar />}

          <form action={guardar} className="mt-5 space-y-3 border-t border-border pt-4">
            <label className="block text-sm">
              Números a los que la IA puede contestar (con lada, separados por coma)
              <Input name="numeros" defaultValue={ajustes.numeros.join(", ")} placeholder="5215512345678" className="mt-1" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="ia" defaultChecked={ajustes.iaActiva} /> La IA contesta sola a
              esos números
            </label>
            <Button type="submit" variant="outline">Guardar</Button>
          </form>
        </section>
      </div>
    </div>
  );
}
