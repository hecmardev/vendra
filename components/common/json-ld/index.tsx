import { serializeJsonLd } from '@/lib/structuredData'

/** Bloque de datos estructurados schema.org (ver lib/structuredData.ts). */
export function JsonLd ({ data }: { data: Record<string, unknown> | Array<Record<string, unknown>> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
}
