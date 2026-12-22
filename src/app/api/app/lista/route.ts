import { CIFRA_VERSAO, cifrar, validarDados } from "@/lib/cifra-listas";
import { dadosDaLista } from "@/lib/lista-da-conta";
import { contaComAcesso, corpoJson, resposta, STATUS_ERRO } from "@/lib/app-lista";

export const dynamic = "force-dynamic";

/** GET /api/app/lista — a lista da conta (prompt 17). */
export async function GET(req: Request) {
  const conta = await contaComAcesso(req);
  if (conta instanceof Response) return conta;
  const { data: l, error } = await conta.adm
    .from("listas")
    .select("id, nome, tipo, origem, ativo, atualizado_em, url_servidor, login, senha, epg_url, credenciais_cifradas")
    .eq("usuario_id", conta.uid)
    .maybeSingle();
  if (error) return resposta(503, { erro: "indisponivel" });
  if (!l || !l.ativo) return resposta(404, { erro: "sem_lista" });
  const dados = dadosDaLista(l);
  if (!dados) return resposta(503, { erro: "indisponivel" });
  return resposta(200, { id: l.id, nome: l.nome, tipo: l.tipo, origem: l.origem, atualizado_em: l.atualizado_em, dados });
}

/** PUT /api/app/lista — o cliente grava a própria lista (só a forma cifrada). */
export async function PUT(req: Request) {
  const conta = await contaComAcesso(req);
  if (conta instanceof Response) return conta;
  const corpo = await corpoJson(req);
  if (!corpo) return resposta(400, { erro: "dados_invalidos", campo: "corpo" });
  const nome = typeof corpo.nome === "string" ? corpo.nome.trim() : "";
  if (!nome || nome.length > 60) return resposta(400, { erro: "dados_invalidos", campo: "nome" });
  const v = validarDados(corpo.tipo, corpo.dados);
  if (!v.ok) return resposta(400, { erro: "dados_invalidos", campo: v.campo });
  let se: string | undefined;
  if (corpo.se_atualizado_em !== undefined && corpo.se_atualizado_em !== null) {
    if (typeof corpo.se_atualizado_em !== "string" || Number.isNaN(Date.parse(corpo.se_atualizado_em)))
      return resposta(400, { erro: "dados_invalidos", campo: "se_atualizado_em" });
    se = corpo.se_atualizado_em;
  }
  const { data, error } = await conta.adm.rpc("app_lista_gravar", {
    p_usuario_id: conta.uid,
    p_nome: nome,
    p_tipo: corpo.tipo as string,
    p_cifrado: cifrar(v.dados),
    p_cifra_versao: CIFRA_VERSAO,
    p_se_atualizado_em: se,
  });
  if (error) {
    console.error("[app/lista] gravar:", error.code);
    return resposta(503, { erro: "indisponivel" });
  }
  const r = data as { erro?: string; id?: string; atualizado_em?: string };
  if (r.erro) return resposta(STATUS_ERRO[r.erro] ?? 400, { erro: r.erro });
  return resposta(200, { id: r.id, atualizado_em: r.atualizado_em });
}

/** DELETE /api/app/lista — só a lista do cliente; mantém a linha (ativo = false). */
export async function DELETE(req: Request) {
  const conta = await contaComAcesso(req);
  if (conta instanceof Response) return conta;
  const { data, error } = await conta.adm.rpc("app_lista_apagar", { p_usuario_id: conta.uid });
  if (error) {
    console.error("[app/lista] apagar:", error.code);
    return resposta(503, { erro: "indisponivel" });
  }
  const r = data as { erro?: string };
  if (r.erro) return resposta(STATUS_ERRO[r.erro] ?? 400, { erro: r.erro });
  return resposta(200, { ok: true });
}
