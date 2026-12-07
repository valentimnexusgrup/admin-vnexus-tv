import { CABECALHOS_PUBLICOS, montarVersoesPublicas } from "@/lib/versoes-publicas";

/** Público (sem login): todas as plataformas com a versão publicada e as formas ligadas. */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const plataformas = await montarVersoesPublicas(new URL(req.url).origin);
    if (!plataformas) return Response.json({ erro: "Serviço indisponível no momento" }, { status: 503 });
    return Response.json({ atualizado_em: new Date().toISOString(), plataformas }, { headers: CABECALHOS_PUBLICOS });
  } catch {
    return Response.json({ erro: "Serviço indisponível no momento" }, { status: 503 });
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CABECALHOS_PUBLICOS });
}
