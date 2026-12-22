import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";
import {
  CHAVES_APARELHOS,
  TEXTOS_PADRAO,
  type Aparelho,
  type Capitulo,
  type ChaveAparelho,
  type Passo,
  type TextosSite,
} from "@/lib/site-padrao";

type Sb = SupabaseClient<Database>;

/**
 * Normaliza um valor guardado seguindo a forma de um modelo: chaves que faltam
 * viram "" ou [], e nada fora do modelo passa (o público nunca recebe extras).
 */
function conforme(modelo: unknown, valor: unknown): unknown {
  if (typeof modelo === "string") return typeof valor === "string" ? valor : "";
  if (Array.isArray(modelo)) {
    if (!Array.isArray(valor)) return [];
    const item = modelo[0];
    return valor.map((v) => (item === undefined ? v : conforme(item, v)));
  }
  if (modelo && typeof modelo === "object") {
    const v = valor && typeof valor === "object" && !Array.isArray(valor) ? (valor as Record<string, unknown>) : {};
    return Object.fromEntries(Object.entries(modelo).map(([k, m]) => [k, conforme(m, v[k])]));
  }
  return valor;
}

export const normalizarTextos = (v: unknown) => conforme(TEXTOS_PADRAO, v) as TextosSite;

function passos(v: unknown): Passo[] {
  return Array.isArray(v)
    ? v.map((x) => ({ titulo: String(x?.titulo ?? ""), texto: String(x?.texto ?? "") }))
    : [];
}
function capitulos(v: unknown): Capitulo[] {
  return Array.isArray(v)
    ? v
        .map((x) => ({ passo: Number(x?.passo), inicio: Number(x?.inicio) }))
        .filter((c) => Number.isInteger(c.passo) && Number.isInteger(c.inicio) && c.passo > 0 && c.inicio >= 0)
    : [];
}

export type ConteudoSite = {
  textos: TextosSite;
  termos: string;
  privacidade: string;
  termos_atualizado_em: string | null;
  privacidade_atualizado_em: string | null;
  /** Rascunhos (prompt 16): só o painel lê; a rota pública nunca usa. */
  termos_rascunho: string | null;
  privacidade_rascunho: string | null;
  whatsapp_mensagem: string;
  downloader_codigo: string | null;
  atualizado_em: string | null;
};

export type PerguntaSalva = { id: string; pergunta: string; resposta: string; ativo: boolean; atualizado_em: string };

/** Lê tudo do site (com o cliente do admin na tela, ou com a chave secreta na rota pública). */
export async function lerSite(sb: Sb) {
  const [c, f, a, w] = await Promise.all([
    sb.from("site_conteudo").select("*").eq("id", 1).maybeSingle(),
    sb.from("site_faq").select("id, pergunta, resposta, ativo, ordem, atualizado_em").order("ordem"),
    sb.from("site_aparelhos").select("*"),
    sb.from("config_app").select("valor").eq("chave", "whatsapp_suporte").maybeSingle(),
  ]);
  if (c.error || f.error || a.error || w.error) throw new Error("Falha ao ler o conteúdo do site.");

  const conteudo: ConteudoSite = {
    textos: normalizarTextos(c.data?.textos),
    termos: c.data?.termos ?? "",
    privacidade: c.data?.privacidade ?? "",
    termos_atualizado_em: c.data?.termos_atualizado_em ?? null,
    privacidade_atualizado_em: c.data?.privacidade_atualizado_em ?? null,
    termos_rascunho: c.data?.termos_rascunho ?? null,
    privacidade_rascunho: c.data?.privacidade_rascunho ?? null,
    whatsapp_mensagem: c.data?.whatsapp_mensagem ?? "",
    downloader_codigo: c.data?.downloader_codigo ?? null,
    atualizado_em: c.data?.atualizado_em ?? null,
  };

  const faq: PerguntaSalva[] = (f.data ?? []).map((x) => ({
    id: x.id,
    pergunta: x.pergunta,
    resposta: x.resposta,
    ativo: x.ativo,
    atualizado_em: x.atualizado_em,
  }));

  // Sempre os 9 cartões, na ordem do site.
  const porChave = new Map((a.data ?? []).map((x) => [x.chave, x]));
  const aparelhos: (Aparelho & { atualizado_em: string | null })[] = CHAVES_APARELHOS.map((chave: ChaveAparelho) => {
    const x = porChave.get(chave);
    return {
      chave,
      nome: x?.nome ?? "",
      subtitulo: x?.subtitulo ?? "",
      aviso: x?.aviso || null,
      passos: passos(x?.passos),
      video_youtube: x?.video_youtube ?? null,
      capitulos: capitulos(x?.capitulos),
      atualizado_em: x?.atualizado_em ?? null,
    };
  });

  return { conteudo, faq, aparelhos, whatsapp: w.data?.valor ?? "" };
}

/** WhatsApp para o site: só dígitos, com 55 na frente. */
export function whatsappComPais(valor: string): string {
  const d = valor.replace(/\D/g, "");
  if (!d) return "";
  return d.length <= 11 ? "55" + d : d;
}
