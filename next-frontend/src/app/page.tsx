import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  MessageSquareText,
  Handshake,
  Users,
  Home,
  Mail,
  Phone,
} from 'lucide-react';
import FilterBar from '@/components/FilterBar';
import PropertyGrid from '@/components/PropertyGrid';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { fetchProperties, fetchPropertyTypes } from '@/lib/api/properties';
import { PHONE_WA, CONTACT_EMAIL, waLink } from '@/constants/contact';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Inmobiliaria Agustina García',
};

const STEPS = [
  {
    Icon: MessageSquareText,
    title: 'Me contás qué estás buscando',
    number: '1',
  },
  {
    Icon: Handshake,
    title: 'Juntos encontramos la opción ideal',
    number: '2',
  },
  {
    Icon: Users,
    title: 'Te acompañamos en todo el proceso',
    number: '3',
  },
  {
    Icon: Home,
    title: 'Cerrás tu operación con tranquilidad',
    number: '4',
  },
];

export default async function HomePage() {
  const [response, propertyTypes] = await Promise.all([
    fetchProperties({ page: 1, pageSize: 12 }),
    fetchPropertyTypes().catch(() => []),
  ]);

  return (
    <div className="bg-crema">
      {/* ------------------------------------------------------------------ Hero */}
      <section className={`${styles.heroBg} relative overflow-hidden`}>
        <div className="container relative pb-40 pt-14 sm:pt-20">
          <div className="max-w-3xl pl-4 text-center sm:text-left">
            <h1 className="font-sans text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.5rem]">
              Te ayudo a
              <br />
              <span className="text-verde">encontrar tu lugar</span>
              <br />
              en Tandil
            </h1>
            <p className="mt-5 max-w-lg font-sans text-lg leading-relaxed text-noche/80">
              Asesoramiento personalizado para comprar, vender o alquilar con
              confianza.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <Link href="/propiedades" className="btn btn-primary gap-2.5 px-7 py-3.5 text-base">
                <Home size={20} aria-hidden />
                Ver propiedades
              </Link>
              <Link href="/sobre-mi" className="btn btn-outline px-7 py-3.5 text-base">
                Quiero saber más
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- Filtros */}
      <section className="px-5 sm:px-8">
        <div className="container -mt-20 relative z-10">
          <FilterBar variant="home" propertyTypes={propertyTypes} />
        </div>
      </section>

      {/* -------------------------------------------------- Propiedades destacadas */}
      <section className="px-5 pt-16 sm:px-8">
        <div className="container">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Últimos ingresos</p>
              <h2 className="mt-2 font-sans text-3xl font-semibold tracking-tight sm:text-4xl">
                Encontrá tu próxima propiedad
              </h2>
            </div>
            <Link
              href="/propiedades"
              className="group inline-flex items-center gap-2 font-sans text-base font-medium text-verde transition-colors hover:text-verde-800"
            >
              Ver todas las propiedades
              <ArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="mt-8">
            <PropertyGrid properties={response.items.slice(0, 4)} cols={4} />
          </div>
        </div>
      </section>

      {/* -------------------------------------- Cómo trabajamos + contacto rápido */}
      <section className="px-5 pb-8 pt-20 sm:px-8 sm:pb-10">
        <div className="container grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:items-stretch">
          <div className="rounded-3xl border border-arena bg-white p-8 sm:p-10">
            <p className="eyebrow">Cómo trabajamos?</p>
            <h2 className="mt-2 max-w-md font-sans text-3xl font-semibold tracking-tight">
              Un proceso claro y acompañado
            </h2>

            <ol className="mt-10 grid gap-8 sm:grid-cols-4 sm:gap-4">
              {STEPS.map((step, i) => (
                <li key={step.number} className="relative flex flex-col">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-verde/30 bg-crema-50 text-verde">
                    <step.Icon size={22} strokeWidth={1.6} aria-hidden />
                  </span>
                  <p className="mt-4 font-sans text-sm font-medium leading-snug text-noche">
                    {step.title}
                  </p>
                  <span className="mt-4 font-sans text-3xl font-semibold text-noche/20">
                    {step.number}
                  </span>
                  {i < STEPS.length - 1 && (
                    <span className="absolute -right-2 top-6 hidden h-px w-4 border-t border-dashed border-arena sm:block" />
                  )}
                </li>
              ))}
            </ol>
          </div>

          {/* Contacto rápido */}
          <div id="contacto" className="scroll-mt-24 flex flex-col justify-between rounded-3xl bg-noche p-8 text-white sm:p-10">
            <div>
              <h2 className="font-sans text-3xl font-semibold tracking-tight">
                ¿Tenés dudas?
              </h2>
              <p className="mt-2 font-sans text-white/70">
                Escribime y te respondemos a la brevedad.
              </p>
            </div>

            <div className="mt-10 space-y-3">
              <a
                href={waLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-full bg-verde px-5 py-3.5 font-sans text-sm font-medium text-white transition-colors hover:bg-verde-800"
              >
                <WhatsAppIcon size={19} />
                Consultar por WhatsApp
              </a>
              <a
                href={`tel:+${PHONE_WA}`}
                className="flex items-center gap-3 rounded-full bg-white/10 px-5 py-3.5 font-sans text-sm font-medium text-white transition-colors hover:bg-white/20"
              >
                <Phone size={17} className="shrink-0 text-white/70" />
                Llamar
              </a>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=Consulta%20desde%20la%20web`}
                className="flex items-center gap-3 rounded-full bg-white/10 px-5 py-3.5 font-sans text-sm font-medium text-white transition-colors hover:bg-white/20"
              >
                <Mail size={17} className="shrink-0 text-white/70" />
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- Ubicación */}
      <section className="px-5 pb-20 sm:px-8">
        <div className="container relative overflow-hidden rounded-3xl border border-arena bg-white shadow-card">
          <div className="relative aspect-[4.5/1] min-h-[170px] w-full sm:min-h-[210px]">
            <Image
              src="/mapa.png"
              alt="Mapa de ubicación de Agustina García Inmobiliaria en Tandil"
              fill
              sizes="(max-width: 640px) calc(100vw - 2.5rem), 1152px"
              className="object-cover"
            />

            <div className="absolute left-4 top-4 h-[calc(100%-2rem)] w-[30%] min-w-40 overflow-hidden rounded-2xl shadow-card sm:left-6 sm:top-6 sm:h-[calc(100%-3rem)] sm:w-[30%]">
              <Image
                src="/oficina.jpeg"
                alt="Oficina de Agustina García Inmobiliaria"
                fill
                sizes="(max-width: 640px) 30vw, 345px"
                className="object-cover object-[center_20%]"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
