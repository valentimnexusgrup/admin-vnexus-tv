import "server-only";
import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Planos para o site público. Lê com a chave secreta (a tabela planos não tem
 * leitura anônima) e devolve SÓ id, nome, preco, dias e telas.
 */
export type PlanoPublico = { id: string; nome: string; preco: number; dias: number; telas: number };

export async function montarPlanosPublicos(): Promise<PlanoPublico[] | null> {
  const sb = criarClienteAdmin();
  if (!sb) return null;
  const [{ data: planos, error: e1 }, { data: cfg, error: e2 }] = await Promise.all([
    sb
      .from("planos")
      .select("id, nome, preco, dias, telas_simultaneas")
      .eq("ativo", true)
      .order("preco")
      .order("dias"),
    sb.from("config_app").select("valor").eq("chave", "telas_padrao").maybeSingle(),
  ]);
  if (e1 || e2) throw new Error("Falha ao ler os planos.");
  // Mesmo padrão do painel: sem telas no plano, vale a configuração (ou 1).
  const telasPadrao = parseInt(cfg?.valor ?? "", 10) || 1;
  return (planos ?? []).map((p) => ({
    id: String(p.id),
    nome: p.nome,
    preco: Math.round(Number(p.preco) * 100) / 100,
    dias: Number(p.dias),
    telas: p.telas_simultaneas ?? telasPadrao,
  }));
}
