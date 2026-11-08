import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

// Rota de manutencao, chamada de fora por um monitor (UptimeRobot).
//
// Resolve dois apodrecimentos por inatividade que ja derrubaram o site:
//  1. O Supabase gratuito pausa o projeto apos 7 dias sem atividade no banco.
//     Qualquer consulta serve de batida de coracao.
//  2. O Brevo desativa a chave SMTP apos 3 meses sem envio, e ai ninguem
//     recebe o codigo de acesso. Um disparo mensal mantem a chave viva.
//
// Nao exige segredo de proposito: o monitor gratuito nao manda cabecalho
// personalizado, e um 401 aqui mataria justamente a batida de coracao.
// O risco e baixo — a rota so conta linhas e, no maximo uma vez a cada
// 25 dias, dispara um e-mail para um endereco fixo vindo do ambiente.

export const dynamic = 'force-dynamic'

const DIAS_ENTRE_EMAILS = 25
const CHAVE_EMAIL = 'keepalive-smtp'

type ResultadoEmail = { estado: string; detalhe?: string }

async function manterSmtpVivo(): Promise<ResultadoEmail> {
  const destino = process.env.EMAIL_MANUTENCAO
  if (!destino) return { estado: 'desligado', detalhe: 'EMAIL_MANUTENCAO nao definida' }

  const admin = createAdminClient()

  const { data: registro, error: erroLeitura } = await admin
    .from('manutencao')
    .select('executado_em')
    .eq('chave', CHAVE_EMAIL)
    .maybeSingle()

  if (erroLeitura) return { estado: 'erro', detalhe: erroLeitura.message }

  if (registro?.executado_em) {
    const dias = (Date.now() - new Date(registro.executado_em).getTime()) / 86400000
    if (dias < DIAS_ENTRE_EMAILS) {
      return { estado: 'em dia', detalhe: `ultimo envio ha ${Math.floor(dias)} dias` }
    }
  }

  const supabase = await createClient()
  const { error: erroEnvio } = await supabase.auth.resetPasswordForEmail(destino, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/definir-senha`,
  })

  // Nao grava a data se o envio falhou, para tentar de novo na proxima batida.
  if (erroEnvio) return { estado: 'erro', detalhe: erroEnvio.message }

  const { error: erroGravacao } = await admin
    .from('manutencao')
    .upsert({ chave: CHAVE_EMAIL, executado_em: new Date().toISOString() })

  if (erroGravacao) return { estado: 'enviado', detalhe: `nao gravei a data: ${erroGravacao.message}` }

  return { estado: 'enviado' }
}

export async function GET() {
  const agora = new Date().toISOString()

  // 1) Batida de coracao do banco. E o que impede a pausa, entao vem primeiro
  //    e nada pode passar na frente.
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('campeonatos')
    .select('*', { count: 'exact', head: true })

  if (error) {
    return NextResponse.json({ ok: false, erro: error.message, em: agora }, { status: 503 })
  }

  // 2) Batida de coracao do SMTP. Se falhar, nao derruba a resposta: o banco
  //    esta vivo, que e o que o monitor precisa saber.
  let email: ResultadoEmail
  try {
    email = await manterSmtpVivo()
  } catch (e) {
    email = { estado: 'erro', detalhe: e instanceof Error ? e.message : String(e) }
  }

  return NextResponse.json({ ok: true, campeonatos: count ?? 0, email, em: agora })
}
