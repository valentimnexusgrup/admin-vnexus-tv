import { criarClienteServidor } from "@/lib/supabase/server";
import { exigirAdmin } from "@/lib/auth";
import type { ResumoFalhas } from "@/lib/falhas";
import { ResumoFalhasTela } from "./resumo";

export const dynamic = "force-dynamic";

/** Falhas de reprodução: resumo geral dos últimos 15 dias (função nova, prompt 08). */
export default async function PaginaFalhas() {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  // Limpeza de reserva (além do pg_cron): apaga o que passou de 15 dias.
  // Prompt 17: em paralelo (o resumo já filtra os 15 dias, não precisa esperar a limpeza).
  const [limpeza, { data, error }] = await Promise.all([
    sb.rpc("admin_limpar_falhas_antigas"),
    sb.rpc("admin_resumo_falhas", { p_dias: 15 }),
  ]);
  if (limpeza.error) console.error("[falhas] limpeza:", limpeza.error.message);
  if (error) console.error("[falhas] resumo:", error.message);
  const vazio: ResumoFalhas = { categorias: [], codigos: [], titulos: [], versoes: [], aparelhos: [], ultimas: [] };
  return <ResumoFalhasTela resumo={(data as ResumoFalhas | null) ?? vazio} erro={!!error} />;
}
