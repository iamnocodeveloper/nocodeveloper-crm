import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/db/ids";
import { publish } from "@/server/events/bus";
import { serializeMessage } from "@/server/inbox/ingest";

/** Hilos de la demo: el chat web (`web:…`) y el WhatsApp por QR (`qr:…`). */

export async function abrirHilo(input: {
  organizationId: string;
  waIdentity: string;
  nombre: string;
  phone?: string | null;
}): Promise<{ conversationId: string; contactId: string; aiEnabled: boolean }> {
  const db = getDb();
  const { organizationId, waIdentity } = input;
  await db
    .insert(schema.contact)
    .values({
      id: newId("contact"), organizationId, waIdentity, phone: input.phone ?? null,
      name: input.nombre, source: "organico",
    })
    .onConflictDoNothing();
  const [contacto] = await db
    .select({ id: schema.contact.id })
    .from(schema.contact)
    .where(
      and(
        eq(schema.contact.organizationId, organizationId),
        eq(schema.contact.channel, "whatsapp"),
        eq(schema.contact.waIdentity, waIdentity)
      )
    )
    .limit(1);
  const contactId = contacto!.id;

  const buscar = () =>
    db
      .select({ id: schema.conversation.id, aiEnabled: schema.conversation.aiEnabled })
      .from(schema.conversation)
      .where(
        and(
          eq(schema.conversation.organizationId, organizationId),
          eq(schema.conversation.contactId, contactId),
          eq(schema.conversation.isTest, false)
        )
      )
      .limit(1);

  let [hilo] = await buscar();
  if (!hilo) {
    await db
      .insert(schema.conversation)
      .values({ id: newId("conversation"), organizationId, contactId })
      .onConflictDoNothing();
    [hilo] = await buscar();
    const etapas = await db
      .select({ id: schema.pipelineStage.id })
      .from(schema.pipelineStage)
      .where(eq(schema.pipelineStage.organizationId, organizationId))
      .orderBy(asc(schema.pipelineStage.position))
      .limit(1);
    if (etapas[0]) {
      await db.insert(schema.lead).values({
        id: newId("lead"), organizationId, contactId, stageId: etapas[0].id,
        lastActivityAt: new Date(),
      });
    }
  }
  return { conversationId: hilo!.id, contactId, aiEnabled: hilo!.aiEnabled };
}

export async function guardarMensaje(input: {
  organizationId: string;
  conversationId: string;
  direccion: "in" | "out";
  texto: string;
  ia?: boolean;
  waMessageId?: string;
}): Promise<string | null> {
  const db = getDb();
  const ahora = new Date();
  const id = newId("message");
  const [fila] = await db
    .insert(schema.message)
    .values({
      id,
      organizationId: input.organizationId,
      conversationId: input.conversationId,
      waMessageId: input.waMessageId ?? `demo.${id}`,
      direction: input.direccion,
      type: "text",
      text: input.texto,
      status: input.direccion === "in" ? "delivered" : "sent",
      aiGenerated: input.ia ?? false,
      origin: input.ia ? "ai" : "operator",
      waTimestamp: ahora,
      createdAt: ahora,
    })
    .onConflictDoNothing()
    .returning();
  if (!fila) return null;

  await db
    .update(schema.conversation)
    .set({
      lastMessageAt: ahora,
      updatedAt: ahora,
      ...(input.direccion === "in"
        ? { lastInboundAt: ahora, unreadCount: sql`${schema.conversation.unreadCount} + 1` }
        : {}),
    })
    .where(eq(schema.conversation.id, input.conversationId));

  publish(input.organizationId, {
    type: "message.new",
    data: {
      conversationId: input.conversationId,
      message: serializeMessage(fila, null, null),
    },
  });
  return fila.id;
}

export async function ultimosMensajes(conversationId: string, limite = 30) {
  const filas = await getDb()
    .select({
      id: schema.message.id,
      direction: schema.message.direction,
      text: schema.message.text,
    })
    .from(schema.message)
    .where(eq(schema.message.conversationId, conversationId))
    .orderBy(desc(schema.message.createdAt))
    .limit(limite);
  return filas.reverse();
}
