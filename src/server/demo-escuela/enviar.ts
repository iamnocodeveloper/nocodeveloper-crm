import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { guardarMensaje } from "./hilo";
import { enviarQr } from "./qr";

/**
 * Respuesta del personal desde la Bandeja a un hilo de la demo. Devuelve `null`
 * si el hilo no es de la demo (sigue el envío oficial de siempre).
 */
export async function enviarDemo(input: {
  organizationId: string;
  conversationId: string;
  text: string;
  aiGenerated?: boolean;
}): Promise<{ messageId: string } | null> {
  const [fila] = await getDb()
    .select({
      org: schema.conversation.organizationId,
      waIdentity: schema.contact.waIdentity,
    })
    .from(schema.conversation)
    .innerJoin(schema.contact, eq(schema.conversation.contactId, schema.contact.id))
    .where(eq(schema.conversation.id, input.conversationId))
    .limit(1);
  if (!fila || fila.org !== input.organizationId) return null;

  const web = fila.waIdentity.startsWith("web:");
  const qr = fila.waIdentity.startsWith("qr:");
  if (!web && !qr) return null;
  if (qr) await enviarQr(fila.waIdentity.slice(3), input.text);

  const messageId = await guardarMensaje({
    organizationId: input.organizationId,
    conversationId: input.conversationId,
    direccion: "out",
    texto: input.text,
    ia: input.aiGenerated,
  });
  return { messageId: messageId! };
}
