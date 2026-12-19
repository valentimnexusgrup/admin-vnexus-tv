import "server-only";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { MSG_SEM_VERSAO, type Plataforma } from "@/lib/versoes";

/**
 * Monta o JSON público das versões. Lê com a chave secreta (a tabela
 * versoes_app não tem leitura pública) e devolve SÓ campos públicos:
 * nunca criado_por, publicado_por nem arquivo_chave.
 */
export type FormaPublica = {
  tipo: string;
  rotulo: string;
  url: string;
  tutorial: string;
  imagem: string | null;
  principal: boolean;
};

export type PlataformaPublica = {
  plataforma: string;
  nome: string;
  forma_principal: string;
  disponivel: boolean;
  mensagem: string | null;
  versao: string | null;
  codigo_build: number | null;
  notas: string | null;
  obrigatoria: boolean;
  versao_minima: string | null;
  publicada_em: string | null;
  tamanho: number | null;
  sha256: string | null;
  link: string;
  formas: FormaPublica[];
  /** Só no windows (prompt 14): Ed25519 em base64 dos 32 bytes brutos do sha256, ou null. */
  assinatura?: string | null;
  /** Só no windows: identificador da chave que assinou (ex.: win-1), ou null. */
  chave_id?: string | null;
};

export async function montarVersoesPublicas(origem: string, so?: Plataforma): Promise<PlataformaPublica[] | null> {
  const sb = criarClienteAdmin();
  if (!sb) return null;

  let qPlat = sb.from("plataformas_app").select("plataforma, nome, forma_principal, ordem").eq("ativo", true).order("ordem");
  let qVers = sb
    .from("versoes_app")
    .select("plataforma, versao, codigo_build, notas, obrigatoria, publicada_em, tamanho, sha256, arquivo_chave, assinatura_atualizacao, chave_id")
    .eq("status", "publicada");
  let qFormas = sb
    .from("formas_instalacao")
    .select("plataforma, tipo, rotulo, url, tutorial, imagem, ordem")
    .eq("ativo", true)
    .order("ordem");
  if (so) {
    qPlat = qPlat.eq("plataforma", so);
    qVers = qVers.eq("plataforma", so);
    qFormas = qFormas.eq("plataforma", so);
  }
  const [{ data: plats, error: e1 }, { data: vers, error: e2 }, { data: formas, error: e3 }] = await Promise.all([
    qPlat,
    qVers,
    qFormas,
  ]);
  if (e1 || e2 || e3) throw new Error("Falha ao ler as versões.");

  const minimas = await Promise.all(
    (plats ?? []).map((p) => sb.rpc("versao_minima_plataforma", { p_plataforma: p.plataforma }).then((r) => r.data ?? null)),
  );

  return (plats ?? []).map((p, i) => {
    const v = (vers ?? []).find((x) => x.plataforma === p.plataforma);
    const link = `${origem}/baixar/${p.plataforma}`;
    const temArquivo = !!v?.arquivo_chave;
    const fs = (formas ?? [])
      .filter((f) => f.plataforma === p.plataforma)
      // a forma "arquivo" só aparece se a versão publicada tem arquivo
      .filter((f) => (f.tipo === "arquivo" ? temArquivo : !!f.url))
      .map((f) => ({
        tipo: f.tipo,
        rotulo: f.rotulo,
        url: f.tipo === "arquivo" ? link : (f.url as string),
        tutorial: f.tutorial,
        imagem: f.imagem,
        principal: f.tipo === p.forma_principal,
        ordem: f.ordem,
      }))
      // sempre a forma principal primeiro; depois a ordem do painel
      .sort((a, b) => Number(b.principal) - Number(a.principal) || a.ordem - b.ordem)
      .map((f): FormaPublica => ({
        tipo: f.tipo,
        rotulo: f.rotulo,
        url: f.url,
        tutorial: f.tutorial,
        imagem: f.imagem,
        principal: f.principal,
      }));

    return {
      plataforma: p.plataforma,
      nome: p.nome,
      forma_principal: p.forma_principal,
      disponivel: !!v,
      mensagem: v ? null : MSG_SEM_VERSAO,
      versao: v?.versao ?? null,
      codigo_build: v?.codigo_build ?? null,
      notas: v?.notas ?? null,
      obrigatoria: v?.obrigatoria ?? false,
      versao_minima: (minimas[i] as string | null) ?? null,
      publicada_em: v?.publicada_em ?? null,
      tamanho: v?.tamanho ?? null,
      sha256: v?.sha256 ?? null,
      link,
      formas: fs,
      // Só o Windows ganha os campos; as outras plataformas ficam exatamente como antes.
      ...(p.plataforma === "windows"
        ? { assinatura: v?.assinatura_atualizacao ?? null, chave_id: v?.chave_id ?? null }
        : {}),
    };
  });
}

/** Cabeçalhos das respostas públicas: cache curto e liberado para o site (CORS). */
export const CABECALHOS_PUBLICOS = {
  "Cache-Control": "public, max-age=30, s-maxage=60",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
