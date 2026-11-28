import Image from 'next/image'
import Toran from '@/components/toran'

/** The frame around the sign-in pages: plum night, a toran at the top, a cream card */
export default function AuthShell({
  title,
  subtitle,
  wide = false,
  children,
}: {
  title?: string
  subtitle?: string
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-fest-plumdeep px-4 py-20 flex items-center justify-center">
      <Toran />
      <div
        className="pointer-events-none absolute -bottom-40 left-1/2 h-96 w-[48rem] -translate-x-1/2 rounded-full opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(closest-side, #FFB41F, #C81E5B 60%, transparent)' }}
        aria-hidden="true"
      />
      <div className={`relative w-full ${wide ? 'max-w-lg' : 'max-w-md'} rounded-[2rem] bg-fest-cream p-6 sm:p-8 shadow-2xl ring-1 ring-white/10`}>
        <div className="text-center mb-6">
          <p className="font-display text-5xl font-bold italic leading-none text-fest-plum">Custozo</p>
          <a
            href="https://remorphic.com"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-fest-ink transition-colors"
          >
            by <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-fest-line"><Image src="/remorphic-logo.png" alt="Remorphic" width={646} height={140} className="h-4 w-auto" /></span>
          </a>
          {title && <h1 className="mt-5 font-friendly text-2xl font-bold text-fest-ink">{title}</h1>}
          {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}
