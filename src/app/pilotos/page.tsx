import { getPilotos } from '@/lib/supabase/queries'
import { getAnoSelecionado, getTemporadas } from '@/lib/temporada'
import { SeletorTemporada } from '@/components/SeletorTemporada'
import { BadgeTipo } from '@/components/Badge'
import Link from 'next/link'
import { User } from 'lucide-react'

export default async function PilotosPage() {
  const ano = await getAnoSelecionado()
  const [pilotos, temporadas] = await Promise.all([
    getPilotos(ano ?? undefined),
    getTemporadas(),
  ])
  const anoAtual = ano ?? temporadas[0]?.ano ?? null

  return (
    <main className="min-h-screen px-4 py-8 md:px-10 md:py-12">
      <header className="mb-8">
        <div className="mb-1 print:hidden">
          {anoAtual != null && (
            <SeletorTemporada temporadas={temporadas} anoAtual={anoAtual} />
          )}
        </div>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-white">
          Pilotos
        </h1>
      </header>

      {pilotos.length === 0 && (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center">
          <User className="text-white/20 mx-auto mb-3" size={30} />
          <p className="text-white/60 text-sm font-medium">
            Nenhum piloto nesta temporada ainda
          </p>
          <p className="text-white/35 text-xs mt-1">
            A lista mostra quem tem inscrição ou resultado em {anoAtual ?? 'nesta temporada'}.
            Inscreva os pilotos pela administração, ou troque de temporada acima.
          </p>
        </div>
      )}

      <section className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5">
        {pilotos.map((piloto) => (
          <Link
            key={piloto.id}
            href={`/pilotos/${piloto.id}`}
            className="bg-surface border border-border rounded-xl p-3.5 flex items-center gap-3 hover:border-accent/50 transition-colors"
          >
            <div className="relative shrink-0">
              {piloto.foto_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={piloto.foto_url}
                  alt={piloto.nome}
                  className="w-12 h-12 rounded-full object-cover border border-border"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-bg border border-border flex items-center justify-center">
                  <User className="text-white/30" size={22} />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="font-display font-semibold text-white text-base leading-tight truncate">
                {piloto.nome}
              </p>
              <div className="mt-1">
                <BadgeTipo tipo={piloto.tipo} />
              </div>
            </div>
          </Link>
        ))}
      </section>
    </main>
  )
}
