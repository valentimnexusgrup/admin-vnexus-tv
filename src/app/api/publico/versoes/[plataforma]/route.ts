import { ehPlataforma } from "@/lib/versoes";
import { CABECALHOS_PUBLICOS, montarVersoesPublicas } from "@/lib/versoes-publicas";

/**
 * Público (sem login): uma plataforma. O app usa para checar atualização
 * (versão mais nova, se é obrigatória e a versão mínima).
 * Sem versão publicada: 200 com "disponivel": false e a mensagem.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: RouteContext<"/api/publico/versoes/[plataforma]">) {
  const { plataforma } = await ctx.params;
  if (!ehPlataforma(plataforma))
    return Response.json({ erro: "Plataforma não encontrada" }, { status: 404, headers: CABECALHOS_PUBLICOS });
  try {
    const lista = await montarVersoesPublicas(new URL(req.url).origin, plataforma);
    if (!lista) return Response.json({ erro: "Serviço indisponível no momento" }, { status: 503 });
    if (!lista[0]) return Response.json({ erro: "Plataforma não encontrada" }, { status: 404, headers: CABECALHOS_PUBLICOS });
    return Response.json(lista[0], { headers: CABECALHOS_PUBLICOS });
  } catch {
    return Response.json({ erro: "Serviço indisponível no momento" }, { status: 503 });
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CABECALHOS_PUBLICOS });
}
