import { and, asc, eq, gte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/db/ids";
import { createSessionBooking } from "@/server/agenda/service";
import { ETAPA_INFO, type Curso } from "./datos";

/** La demo es de un solo negocio: el primero. */
export async function institutoId(): Promise<string | null> {
  const [org] = await getDb()
    .select({ id: schema.organization.id })
    .from(schema.organization)
    .orderBy(asc(schema.organization.createdAt))
    .limit(1);
  return org?.id ?? null;
}

/** Tope de citas futuras: la página es pública y sin captcha. */
const MAX_CITAS_FUTURAS = 200;

export async function demasiadasCitas(organizationId: string): Promise<boolean> {
  const filas = await getDb()
    .select({ id: schema.booking.id })
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.organizationId, organizationId),
        gte(schema.booking.scheduledAt, new Date())
      )
    )
    .limit(MAX_CITAS_FUTURAS);
  return filas.length >= MAX_CITAS_FUTURAS;
}

/**
 * Solicitud desde la web: contacto + oportunidad + cita + mensaje en la
 * bandeja. Un contacto que ya existe conserva su nombre y su etapa.
 */
export async function agendarDesdeWeb(input: {
  organizationId: string;
  curso: Curso;
  nombre: string;
  telefono: string;
  startUtc: string;
  comentario: string;
}) {
  const db = getDb();
  const { organizationId, curso, telefono } = input;

  const [existente] = await db
    .select({ id: schema.contact.id })
    .from(schema.contact)
    .where(
      and(
        eq(schema.contact.organizationId, organizationId),
        eq(schema.contact.channel, "whatsapp"),
        eq(schema.contact.waIdentity, telefono)
      )
    )
    .limit(1);
  const contactId = existente?.id ?? newId("contact");
  if (!existente) {
    await db.insert(schema.contact).values({
      id: contactId, organizationId, phone: telefono, waIdentity: telefono,
      name: input.nombre, nameSource: "manual", source: "organico",
      notes: `Curso de interés: ${curso.nombre}.`,
      ficha: { curso: curso.nombre },
    });
  }

  const [hilo] = await db
    .select({ id: schema.conversation.id })
    .from(schema.conversation)
    .where(
      and(
        eq(schema.conversation.organizationId, organizationId),
        eq(schema.conversation.contactId, contactId),
        eq(schema.conversation.isTest, false)
      )
    )
    .limit(1);
  const conversationId = hilo?.id ?? newId("conversation");
  if (!hilo) {
    await db.insert(schema.conversation).values({ id: conversationId, organizationId, contactId });
  }

  const [lead] = await db
    .select({ id: schema.lead.id })
    .from(schema.lead)
    .where(and(eq(schema.lead.organizationId, organizationId), eq(schema.lead.contactId, contactId)))
    .limit(1);
  if (!lead) {
    const etapas = await db
      .select({ id: schema.pipelineStage.id, name: schema.pipelineStage.name })
      .from(schema.pipelineStage)
      .where(eq(schema.pipelineStage.organizationId, organizationId))
      .orderBy(asc(schema.pipelineStage.position));
    // La cita mueve la oportunidad una etapa adelante: nace en «Información enviada».
    const etapa = etapas.find((e) => e.name === ETAPA_INFO) ?? etapas[0];
    if (etapa) {
      await db.insert(schema.lead).values({
        id: newId("lead"), organizationId, contactId, stageId: etapa.id,
        amountCents: curso.inscripcion * 100, currency: "MXN", lastActivityAt: new Date(),
      });
    }
  }

  // La cita antes del mensaje: si el horario se ocupó, nada la anuncia.
  const cita = await createSessionBooking({
    organizationId,
    startUtc: input.startUtc,
    source: "manual",
    contactId,
    conversationId,
    requireOffer: false,
    notes: `Orientación: ${curso.nombre} (solicitada en la web)`,
  });

  const now = new Date();
  const messageId = newId("message");
  const comentario = input.comentario ? ` Comentario: ${input.comentario}` : "";
  await db.insert(schema.message).values({
    id: messageId, organizationId, conversationId,
    waMessageId: `web.${messageId}`,
    direction: "in", type: "text",
    text: `Solicitud desde la web: quiero información de «${curso.nombre}». Cita: ${cita.label}.${comentario}`,
    status: "delivered", origin: "operator", waTimestamp: now, createdAt: now,
  });
  await db
    .update(schema.conversation)
    .set({ lastMessageAt: now, lastInboundAt: now, unreadCount: 1, updatedAt: now })
    .where(eq(schema.conversation.id, conversationId));

  return cita;
}
