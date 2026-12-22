import { randomUUID } from "node:crypto";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { urlEnvio, urlLeitura } from "@/lib/r2";
import {
  ARQUIVO_DOWNLOAD,
  BYTES_TESTE,
  LIMITE_POR_HORA,
  PASTA_UPLOAD,
  VALIDADE_SEGUNDOS,
  contaDoToken,
  resposta,
} from "@/lib/teste-conexao";

/** App (com login): endereços do teste de velocidade. 10 por hora por conta. */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const conta = await contaDoToken(req);
    if (!conta) return resposta(401, { erro: "sem_login" });
    const adm = criarClienteAdmin()!;
    const umaHora = new Date(Date.now() - 3600_000).toISOString();
    const { count, error } = await adm
      .from("pedidos_teste_conexao")
      .select("id", { count: "exact", head: true })
      .eq("perfil_id", conta)
      .gte("criado_em", umaHora);
    if (error) throw new Error(error.message);
    if ((count ?? 0) >= LIMITE_POR_HORA) return resposta(429, { erro: "muitos_testes" });

    const id = randomUUID();
    const { error: e2 } = await adm.from("pedidos_teste_conexao").insert({ id, perfil_id: conta });
    if (e2) throw new Error(e2.message);

    const expira = new Date(Date.now() + VALIDADE_SEGUNDOS * 1000).toISOString();
    const [download, upload] = await Promise.all([
      urlLeitura(ARQUIVO_DOWNLOAD, VALIDADE_SEGUNDOS),
      urlEnvio(`${PASTA_UPLOAD}${id}.bin`, VALIDADE_SEGUNDOS),
    ]);
    return resposta(200, {
      download: { url: download, bytes: BYTES_TESTE, expira_em: expira },
      upload: { url: upload, bytes_max: BYTES_TESTE, id, expira_em: expira },
      ping: `${new URL(req.url).origin}/api/conexao/ping`,
    });
  } catch (e) {
    console.error("[conexao] teste:", e instanceof Error ? e.message : e);
    return resposta(500, { erro: "indisponivel" });
  }
}
