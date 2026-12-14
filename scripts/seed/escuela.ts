/** Siembra la demo de escuela al arrancar el contenedor (solo DEMO_ESCUELA=on). */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { PG_CONNECTION_OPTIONS } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { renombrarDemo, seedEscuela } from "@/server/demo-escuela/seed";

if (process.env.DEMO_ESCUELA === "on") {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL no está definida");
  const sql = postgres(url, { max: 1, ...PG_CONNECTION_OPTIONS });
  const creada = await seedEscuela(drizzle(sql, { schema }));
  console.log(creada ? "[demo] instituto sembrado" : "[demo] ya había datos, no se toca");
  if (!creada) await renombrarDemo(drizzle(sql, { schema }));
  await sql.end();
}
process.exit(0);
