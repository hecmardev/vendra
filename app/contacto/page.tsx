import type { Metadata } from 'next'
import { Contact } from 'views/contact'
import { getBusiness } from '@/lib/business'
import { clip } from '@/lib/seo'

export async function generateMetadata (): Promise<Metadata> {
  const { name, address } = await getBusiness()
  // Sin dirección capturada quedaba "…el formulario. ." al final.
  const where = address.trim() ? ` ${address.trim().replace(/\.$/, '')}.` : ''
  return {
    title: `Contacto — ${name}`,
    description: clip(`Contacta a ${name} por WhatsApp, teléfono o el formulario.${where}`, 160),
    alternates: { canonical: '/contacto' }
  }
}

export default function Page () {
  return <Contact />
}
