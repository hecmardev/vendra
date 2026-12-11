import type { Metadata, ResolvingMetadata } from 'next'
import { CarDetail } from 'views/carDetail'
import { getTenant } from '@/lib/tenant'
import { getCarBySlug } from '@/services/cars'
import { getBusiness } from '@/lib/business'
import { formatPrice } from '@/helpers/format'
import { clip } from '@/lib/seo'

/** Metadata dinámica de la ficha (título + descripción + OG + canonical). */
export async function generateMetadata ({ params }: { params: Promise<{ slug: string }> }, parent: ResolvingMetadata): Promise<Metadata> {
  const { slug } = await params
  const tenant = await getTenant()
  const car = tenant ? await getCarBySlug(tenant.dealerId, slug) : null
  const { name } = await getBusiness()
  if (!car) return { title: `Auto no encontrado — ${name}` }

  // "en venta" es como se busca ("sportage 2024 en venta"). La condición va en
  // la descripción, que es la que Google muestra debajo del título.
  const title = `${car.brand} ${car.model} ${car.year} en venta — ${name}`
  const condition = { nuevo: 'Nuevo', seminuevo: 'Seminuevo', demo: 'Auto demo' }[car.condition]
  const facts = [
    formatPrice(car.price),
    car.condition !== 'nuevo' && car.mileage ? `${new Intl.NumberFormat('es-MX').format(car.mileage)} km` : null,
    car.transmission,
    car.location
  ].filter(Boolean).join(' · ')
  // Datos fijos primero y luego el texto del dealer, recortado: Google corta
  // hacia los 160 caracteres y la descripción de un auto puede ser muy larga.
  const description = clip(`${condition} ${car.brand} ${car.model} ${car.year}: ${facts}.${car.description ? ` ${car.description}` : ''}`, 160)
  // openGraph de una página reemplaza completo al del layout: se hereda el nombre
  // del sitio y el idioma.
  const { openGraph } = await parent
  return {
    title,
    description,
    alternates: { canonical: `/autos/${car.slug}` },
    openGraph: {
      siteName: openGraph?.siteName,
      locale: openGraph?.locale,
      type: 'website',
      title,
      description,
      images: car.images.length ? [car.images[0]] : []
    }
  }
}

/** Ficha de auto. SSR para SEO; galería + specs + WhatsApp + similares. */
export default async function Page ({
  params
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <CarDetail slug={slug} />
}
