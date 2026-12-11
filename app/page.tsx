import type { Metadata, ResolvingMetadata } from 'next'
import { Homepage } from 'views/homepage'
import { getContent } from '@/lib/content'
import { getBusiness } from '@/lib/business'
import { clip } from '@/lib/seo'
import { requestOrigin } from '@/lib/requestOrigin'
import { dealerSchema } from '@/lib/structuredData'
import { JsonLd } from '@/components/common/json-ld'

export async function generateMetadata (_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const { hero, brand } = await getContent()
  const { name } = await getBusiness()
  const title = `${name} — ${hero.title}`
  const description = clip(brand.description, 160)
  // openGraph de una página reemplaza completo al del layout: se hereda el nombre
  // del sitio y el idioma, y solo se agrega lo propio.
  const { openGraph } = await parent
  return {
    title,
    description,
    alternates: { canonical: '/' },
    // La foto del hero es la imagen al compartir el sitio (WhatsApp, Facebook).
    openGraph: {
      siteName: openGraph?.siteName,
      locale: openGraph?.locale,
      type: 'website',
      title,
      description,
      images: hero.image ? [hero.image] : []
    }
  }
}

/**
 * Home del dealer. Página delgada: toda la UI vive en views/homepage. Aquí va
 * además el concesionario en schema.org (lib/structuredData.ts): es la página
 * que lo representa, y las fichas de los autos lo citan por su `@id`.
 */
export default async function Page () {
  const [{ hero, brand }, business, { origin }] = await Promise.all([getContent(), getBusiness(), requestOrigin()])
  return (
    <>
      <JsonLd
        data={dealerSchema({
          origin,
          name: business.name,
          description: brand.description,
          phone: business.phone,
          email: business.email,
          address: business.address,
          image: hero.image
        })}
      />
      <Homepage />
    </>
  )
}
