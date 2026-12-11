import type { Car } from '@/interfaces/car'

/**
 * Datos estructurados schema.org (JSON-LD). Le dicen a Google qué es cada cosa
 * del sitio —un concesionario, un auto con su precio— en vez de que lo adivine
 * del texto. Todo se arma con datos que el dealer ya capturó: no hay campos
 * nuevos que llenar.
 *
 * Los nodos se enlazan por `@id`: la oferta de cada auto apunta al concesionario
 * (`/#dealer`) que se describe completo en la portada.
 */

type Node = Record<string, unknown>

/** `@id` del concesionario de un sitio. */
export const dealerId = (origin: string) => `${origin}/#dealer`

/**
 * JSON listo para un `<script type="application/ld+json">`. Se escapa `<`: el
 * texto viene del dealer (descripciones) y un `</script>` dentro cerraría la
 * etiqueta antes de tiempo.
 */
export function serializeJsonLd (data: Node | Node[]): string {
  const body = Array.isArray(data)
    ? { '@context': 'https://schema.org', '@graph': data }
    : { '@context': 'https://schema.org', ...data }
  return JSON.stringify(body).replace(/</g, '\\u003c')
}

/** Solo URLs absolutas: una relativa o vacía no le sirve a Google. */
function absolute (url: string | undefined, origin: string): string | undefined {
  if (!url) return undefined
  if (/^https?:\/\//.test(url)) return url
  if (url.startsWith('/')) return `${origin}${url}`
  return undefined
}

/** Quita las llaves sin valor para no publicar campos vacíos. */
function compact (node: Node): Node {
  return Object.fromEntries(Object.entries(node).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)))
}

export interface DealerSchemaInput {
  origin: string
  name: string
  description?: string
  phone?: string
  email?: string
  address?: string
  image?: string
}

/**
 * El negocio como `AutoDealer` (concesionario), más el `WebSite`. Va en la
 * portada. El horario no se publica: se captura como texto libre ("Lun a Vie
 * 9 a 7") y schema.org pide un formato fijo; mal formado, Google lo marca error.
 */
export function dealerSchema (d: DealerSchemaInput): Node[] {
  return [
    compact({
      '@type': 'AutoDealer',
      '@id': dealerId(d.origin),
      name: d.name,
      url: `${d.origin}/`,
      description: d.description,
      telephone: d.phone,
      email: d.email,
      address: d.address,
      image: absolute(d.image, d.origin)
    }),
    {
      '@type': 'WebSite',
      '@id': `${d.origin}/#website`,
      url: `${d.origin}/`,
      name: d.name,
      inLanguage: 'es-MX',
      publisher: { '@id': dealerId(d.origin) }
    }
  ]
}

const AVAILABILITY: Record<string, string> = {
  disponible: 'https://schema.org/InStock',
  apartado: 'https://schema.org/Reserved'
}

/** Un auto (`Car`) con su oferta: precio en MXN, condición y disponibilidad. */
export function carSchema (car: Car, origin: string, dealerName: string): Node {
  const url = `${origin}/autos/${car.slug}`
  // schema.org no tiene "demo": un demo ya rodó, así que para Google es usado.
  const condition = car.condition === 'nuevo' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition'
  return compact({
    '@type': 'Car',
    '@id': `${url}#auto`,
    name: `${car.brand} ${car.model} ${car.year}`,
    url,
    brand: { '@type': 'Brand', name: car.brand },
    model: car.model,
    vehicleModelDate: String(car.year),
    bodyType: car.bodyType,
    color: car.color,
    fuelType: car.fuel,
    vehicleTransmission: car.transmission,
    itemCondition: condition,
    // Un nuevo con 0 km sí es dato; solo se omite si no viene.
    mileageFromOdometer: Number.isFinite(car.mileage)
      ? { '@type': 'QuantitativeValue', value: car.mileage, unitCode: 'KMT' }
      : undefined,
    image: car.images.map((i) => absolute(i, origin)).filter(Boolean),
    description: car.description,
    offers: compact({
      '@type': 'Offer',
      url,
      price: car.price,
      priceCurrency: 'MXN',
      itemCondition: condition,
      availability: AVAILABILITY[car.status] ?? 'https://schema.org/SoldOut',
      seller: { '@type': 'AutoDealer', '@id': dealerId(origin), name: dealerName }
    })
  })
}

export interface Crumb { name: string; href: string | null }

/** Ruta de navegación (Inicio › Autos › Marca…) para el resultado de búsqueda. */
export function breadcrumbSchema (crumbs: Crumb[], origin: string): Node {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => compact({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.href ? `${origin}${c.href}` : undefined
    }))
  }
}

/** Vendra como organización, para su propia portada. */
export function platformSchema (origin: string): Node[] {
  return [
    {
      '@type': 'Organization',
      '@id': `${origin}/#organizacion`,
      name: 'Vendra',
      url: `${origin}/`,
      description: 'Plataforma para vendedores de autos: sitio propio con su dominio, inventario y clientes potenciales en un solo panel.'
    },
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: `${origin}/`,
      name: 'Vendra',
      inLanguage: 'es-MX',
      publisher: { '@id': `${origin}/#organizacion` }
    }
  ]
}
