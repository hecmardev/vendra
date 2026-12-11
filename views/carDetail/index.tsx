import { notFound } from 'next/navigation'
import { Navbar, Footer, CarCard, FinancingCalc } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { formatPrice, estimateMonthly } from '@/helpers/format'
import { getTenant } from '@/lib/tenant'
import { getCarBySlug, listPublicCars } from '@/services/cars'
import { getDealerFeatures } from '@/services/dealers'
import { getBusiness } from '@/lib/business'
import { JsonLd } from '@/components/common/json-ld'
import { carSchema } from '@/lib/structuredData'
import { requestOrigin } from '@/lib/requestOrigin'
import { Breadcrumb } from './components/Breadcrumb'
import { ReserveDialog } from './components/ReserveDialog'
import { WhatsAppDialog } from './components/WhatsAppDialog'
import { Gallery } from './components/Gallery'
import { Specs } from './components/Specs'
import { CarViewBeacon } from './components/CarViewBeacon'

/** Ficha de auto (datos reales de Supabase). SSR para SEO. */
export async function CarDetail ({ slug }: { slug: string }) {
  const tenant = await getTenant()
  const car = tenant ? await getCarBySlug(tenant.dealerId, slug) : null
  // Módulos contratados por el dealer (Ajustes → Módulos). Lectura pública
  // desde la 0006; sin flags, nada opcional se muestra.
  const features = tenant ? await getDealerFeatures(tenant.dealerId) : {}
  // El WhatsApp sale de aquí, NO de DEMO_DEALER: getBusiness ya cae al mock
  // cuando el dealer no lo ha configurado, así que tomarlo del mock directo
  // mandaba a todos los clientes a un número inventado.
  const { name: businessName, whatsapp } = await getBusiness()

  // Un auto que ya no está (vendido, borrado, slug mal escrito) responde 404.
  // Antes respondía 200 con "Auto no encontrado", y Google lo guardaba como una
  // ficha válida en vez de retirarla.
  if (!car) notFound()

  const monthly = estimateMonthly(car.price)
  const gallery = car.images.length ? car.images : []
  const others = tenant ? await listPublicCars(tenant.dealerId) : []
  const similar = others
    .filter((c) => c.id !== car.id && c.bodyType === car.bodyType)
    .concat(others.filter((c) => c.id !== car.id && c.bodyType !== car.bodyType))
    .slice(0, 3)
  const waMessage = `Hola, me interesa el ${car.brand} ${car.model} ${car.year}`
  // El dominio que se está viendo, igual que el canonical (app/layout.tsx).
  const { origin } = await requestOrigin()

  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar dealerName={businessName} />
      <main className="flex-1">
        <div className="container py-6">
          <CarViewBeacon car={{ id: car.id, brand: car.brand, model: car.model, year: car.year, condition: car.condition, price: car.price }} />
          <Breadcrumb car={car} origin={origin} />
          <JsonLd data={carSchema(car, origin, businessName)} />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
            {/* Columna principal */}
            <div className="space-y-8">
              <Gallery images={gallery} alt={`${car.brand} ${car.model}`} />
              {car.description && (
                <section className="space-y-3">
                  <h2 className="text-lg font-bold tracking-tight">Descripción</h2>
                  <p className="text-sm text-muted-foreground">{car.description}</p>
                </section>
              )}
              <Specs car={car} />
              {features.financiamiento && <FinancingCalc price={car.price} />}
              {/*
                Aquí iba <Faq />, con preguntas de maqueta que prometían en
                nombre del dealer cosas que él nunca dijo ("revisión de 150
                puntos", garantías). Vuelve cuando la FAQ sea editable por
                dealer, junto con el equipamiento por auto.
              */}
            </div>

            {/* Panel de conversión (sticky) */}
            <aside className="lg:sticky lg:top-20 lg:h-fit">
              <div className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="capitalize">{car.condition}</Badge>
                    <Badge variant="secondary">{car.bodyType}</Badge>
                  </div>
                  <h1 className="text-xl font-bold leading-tight">{car.brand} {car.model}</h1>
                  <p className="text-sm text-muted-foreground">{car.year} · {car.location}</p>
                </div>

                <div className="flex items-end justify-between border-y py-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Precio de contado</p>
                    <p className="text-2xl font-extrabold tracking-tight">{formatPrice(car.price)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Desde</p>
                    <p className="font-semibold">
                      {formatPrice(monthly)}
                      <span className="text-xs font-normal text-muted-foreground">/mes</span>
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <ReserveDialog carId={car.id} carLabel={`${car.brand} ${car.model} ${car.year}`} />
                  <WhatsAppDialog
                    carId={car.id}
                    carLabel={`${car.brand} ${car.model} ${car.year}`}
                    phone={whatsapp}
                  />
                </div>
              </div>
            </aside>
          </div>

          {/* Similares */}
          {similar.length > 0 && (
            <section className="mt-14 space-y-5">
              <h2 className="text-lg font-bold tracking-tight">Autos similares</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {similar.map((c) => <CarCard key={c.id} car={c} />)}
              </div>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
