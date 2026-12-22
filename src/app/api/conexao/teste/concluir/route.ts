import { criarClienteAdmin } from "@/lib/supabase/admin";
import { apagarObjeto, tamanhoObjeto } from "@/lib/r2";
import { BYTES_TESTE, JANELA_CONCLUIR_MIN, PASTA_UPLOAD, UUID, contaDoToken, resposta } from "@/lib/teste-conexao";

/**
 * App (com login): fim do teste. Apaga o arquivo enviado (se já não existir, também ok).
 * Só aceita ids criados para a própria conta nos últimos 30 min. Maior que 10 MB: apaga e recusa.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const conta = await contaDoToken(req);
    if (!conta) return resposta(401, { erro: "sem_login" });
    const corpo = (await req.json().catch(() => null)) as { id?: unknown } | null;
    const id = typeof corpo?.id === "string" ? corpo.id.toLowerCase() : "";
    if (!UUID.test(id)) return resposta(400, { erro: "id_invalido" });

    const adm = criarClienteAdmin()!;
    const desde = new Date(Date.now() - JANELA_CONCLUIR_MIN * 60_000).toISOString();
    const { data, error } = await adm
      .from("pedidos_teste_conexao")
      .select("id")
      .eq("id", id)
      .eq("perfil_id", conta)
      .gte("criado_em", desde)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return resposta(404, { erro: "teste_nao_encontrado" });

    const chave = `${PASTA_UPLOAD}${id}.bin`;
    const tamanho = await tamanhoObjeto(chave);
    if (tamanho != null) await apagarObjeto(chave);
    if (tamanho != null && tamanho > BYTES_TESTE) return resposta(413, { erro: "arquivo_grande" });
    return resposta(200, { ok: true });
  } catch (e) {
    console.error("[conexao] concluir:", e instanceof Error ? e.message : e);
    return resposta(500, { erro: "indisponivel" });
  }
}
