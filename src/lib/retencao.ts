import "server-only";
import { apagarObjeto } from "@/lib/r2";
import type { criarClienteServidor } from "@/lib/supabase/server";

/**
 * Retenção de arquivos (prompt 07b): em cada plataforma ficam com arquivo no R2
 * só a versão publicada e as 2 anteriores (arquivadas, pela ordem do build).
 * Das mais antigas apaga só o arquivo; o registro fica (arquivo_removido_em).
 * Nunca toca em rascunhos nem em versões com build maior que o da publicada.
 */
export const MANTER_ANTERIORES = 2;

export type VersaoRetencao = {
  id: string;
  plataforma: string;
  versao: string;
  codigo_build: number;
  status: string;
  arquivo_chave: string | null;
  arquivo_removido_em: string | null;
};

/** Quais versões de UMA plataforma perderiam o arquivo agora (sem efeito colateral). */
export function planejarLimpeza(versoes: VersaoRetencao[]): VersaoRetencao[] {
  const pub = versoes.find((v) => v.status === "publicada");
  if (!pub) return [];
  const anteriores = versoes
    .filter((v) => v.status === "arquivada" && v.codigo_build < pub.codigo_build)
    .sort((a, b) => b.codigo_build - a.codigo_build);
  const mantidas = new Set([pub.id, ...anteriores.slice(0, MANTER_ANTERIORES).map((v) => v.id)]);
  // Chaves que continuam em uso (por segurança: nunca apaga um arquivo que outra versão mantida usa).
  const chavesEmUso = new Set(
    versoes.filter((v) => mantidas.has(v.id) || v.status === "rascunho" || v.codigo_build > pub.codigo_build).map((v) => v.arquivo_chave),
  );
  return anteriores
    .slice(MANTER_ANTERIORES)
    .filter((v) => v.arquivo_chave && !v.arquivo_removido_em && !chavesEmUso.has(v.arquivo_chave));
}

type Sb = Awaited<ReturnType<typeof criarClienteServidor>>;

const COLUNAS = "id, plataforma, versao, codigo_build, status, arquivo_chave, arquivo_removido_em";

export async function lerVersoesRetencao(sb: Sb, plataforma: string): Promise<VersaoRetencao[]> {
  const { data, error } = await sb.from("versoes_app").select(COLUNAS).eq("plataforma", plataforma);
  if (error) throw new Error(`Falha ao ler as versões: ${error.message}`);
  return data ?? [];
}

/**
 * Apaga do R2 os arquivos das versões antigas da plataforma e grava a data.
 * Objeto que já não existe no R2 conta como apagado. Lança erro se algo falhar
 * (quem chama mantém a publicação e só avisa).
 */
export async function limparArquivosAntigos(sb: Sb, plataforma: string): Promise<{ apagadas: string[] }> {
  const alvo = planejarLimpeza(await lerVersoesRetencao(sb, plataforma));
  const apagadas: string[] = [];
  const erros: string[] = [];
  for (const v of alvo) {
    try {
      await apagarObjeto(v.arquivo_chave as string);
      const { error } = await sb
        .from("versoes_app")
        .update({ arquivo_removido_em: new Date().toISOString() })
        .eq("id", v.id)
        .is("arquivo_removido_em", null);
      if (error) throw new Error(error.message);
      apagadas.push(v.versao);
    } catch (e) {
      erros.push(`${plataforma} ${v.versao} (build ${v.codigo_build}): ${(e as Error).message}`);
    }
  }
  if (erros.length) throw new Error(`Limpeza de arquivos antigos falhou: ${erros.join("; ")}`);
  return { apagadas };
}

export const AVISO_LIMPEZA = "Versão publicada. Não foi possível limpar arquivos antigos agora.";

/** Roda a limpeza nas plataformas afetadas sem nunca derrubar a publicação. */
export async function limparDepoisDePublicar(sb: Sb, plataformas: string[]): Promise<boolean> {
  let ok = true;
  for (const p of plataformas) {
    try {
      await limparArquivosAntigos(sb, p);
    } catch (e) {
      ok = false;
      console.error("[retencao]", (e as Error).message);
    }
  }
  return ok;
}
