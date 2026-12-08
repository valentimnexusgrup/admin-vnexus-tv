import { CABECALHOS_PUBLICOS } from "@/lib/versoes-publicas";
import { montarPlanosPublicos } from "@/lib/planos-publicos";

/** Público (sem login): planos ativos com os preços definidos no painel. */
export const dynamic = "force-dynamic";

const INDISPONIVEL = { erro: "Indisponível no momento" };

export async function GET() {
  try {
    const planos = await montarPlanosPublicos();
    if (!planos) return Response.json(INDISPONIVEL, { status: 503 });
    return Response.json({ atualizado_em: new Date().toISOString(), planos }, { headers: CABECALHOS_PUBLICOS });
  } catch {
    return Response.json(INDISPONIVEL, { status: 503 });
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CABECALHOS_PUBLICOS });
}
