import { contaComAcesso, corpoJson, resposta, STATUS_ERRO } from "@/lib/app-lista";

export const dynamic = "force-dynamic";

/** POST /api/app/lista/pedido-remocao — o cliente pede ao admin para remover a lista dele. */
export async function POST(req: Request) {
  const conta = await contaComAcesso(req);
  if (conta instanceof Response) return conta;
  const corpo = await corpoJson(req);
  if (!corpo) return resposta(400, { erro: "dados_invalidos", campo: "corpo" });
  const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim().length <= max ? v.trim() : null);
  const plataforma = texto(corpo.plataforma, 30);
  const versao = texto(corpo.versao_app, 30);
  if (plataforma === null) return resposta(400, { erro: "dados_invalidos", campo: "plataforma" });
  if (versao === null) return resposta(400, { erro: "dados_invalidos", campo: "versao_app" });
  const { data, error } = await conta.adm.rpc("app_lista_pedir_remocao", {
    p_usuario_id: conta.uid,
    p_plataforma: plataforma,
    p_versao_app: versao,
  });
  if (error) {
    console.error("[app/lista] pedido:", error.code);
    return resposta(503, { erro: "indisponivel" });
  }
  const r = data as { erro?: string; pedido?: string };
  if (r.erro) return resposta(STATUS_ERRO[r.erro] ?? 400, { erro: r.erro });
  return resposta(200, { ok: true, pedido: r.pedido });
}
