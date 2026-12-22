import { criarClienteAdmin } from "@/lib/supabase/admin";
import { CABECALHOS_PUBLICOS } from "@/lib/versoes-publicas";
import { lerSite, whatsappComPais } from "@/lib/site-dados";
import { ENDERECO_DOWNLOADER, blocoEmpresa } from "@/lib/site-padrao";

/**
 * Público (sem login): todo o conteúdo editável do site (textos, dúvidas, cartões de
 * aparelho, contato, Downloader, Termos e Privacidade). Sem IDs internos nem atualizado_por.
 */
export const dynamic = "force-dynamic";

const INDISPONIVEL = { erro: "Indisponível no momento" };

const maior = (datas: (string | null | undefined)[]) =>
  datas.filter((d): d is string => !!d).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? new Date().toISOString();

export async function GET() {
  try {
    const sb = criarClienteAdmin();
    if (!sb) return Response.json(INDISPONIVEL, { status: 503 });
    const { conteudo: c, faq, aparelhos, whatsapp } = await lerSite(sb);

    // Prompt 16: aviso de conexão vazio → null; dados da empresa num bloco final dos textos PUBLICADOS
    // (nunca o rascunho). Sem dados da empresa, os textos saem iguais.
    const secoes = {
      ...c.textos.secoes,
      downloads: { ...c.textos.secoes.downloads, aviso_conexao: c.textos.secoes.downloads.aviso_conexao.trim() || null },
    };
    const bloco = blocoEmpresa(c.textos.empresa, whatsapp);
    const comBloco = (texto: string) => (bloco ? `${texto.trimEnd()}\n\n${bloco}` : texto);

    const corpo = {
      atualizado_em: new Date(
        maior([c.atualizado_em, ...faq.map((f) => f.atualizado_em), ...aparelhos.map((a) => a.atualizado_em)]),
      ).toISOString(),
      seo: c.textos.seo,
      contato: { whatsapp: whatsappComPais(whatsapp), mensagem: c.whatsapp_mensagem },
      downloader: { codigo: c.downloader_codigo || null, endereco: ENDERECO_DOWNLOADER },
      secoes,
      faq: faq.filter((f) => f.ativo).map((f) => ({ pergunta: f.pergunta, resposta: f.resposta })),
      aparelhos: Object.fromEntries(
        aparelhos.map((a) => [
          a.chave,
          {
            nome: a.nome,
            subtitulo: a.subtitulo,
            aviso: a.aviso,
            passos: a.passos,
            video: a.video_youtube ? { youtube: a.video_youtube } : null,
            capitulos: a.capitulos,
          },
        ]),
      ),
      termos: { texto: comBloco(c.termos), atualizado_em: c.termos_atualizado_em },
      privacidade: { texto: comBloco(c.privacidade), atualizado_em: c.privacidade_atualizado_em },
    };
    return Response.json(corpo, { headers: CABECALHOS_PUBLICOS });
  } catch {
    return Response.json(INDISPONIVEL, { status: 503 });
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CABECALHOS_PUBLICOS });
}
