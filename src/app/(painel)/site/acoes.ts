"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import {
  CHAVES_APARELHOS,
  LIMITES,
  erroDeTexto,
  erroDosTextos,
  idDoYoutube,
  segundos,
  type TextosSite,
} from "@/lib/site-padrao";
import type { Json } from "@/lib/supabase/tipos";
import type { Resultado } from "../acoes";

const OK = "Site atualizado · aparece em até 1 minuto";

/** Marca a última alteração do site (e quem fez) e atualiza as telas. */
async function concluir(sb: Awaited<ReturnType<typeof criarClienteServidor>>, adminId: string, extra: Record<string, unknown> = {}) {
  const { error } = await sb
    .from("site_conteudo")
    .update({ ...extra, atualizado_em: new Date().toISOString(), atualizado_por: adminId })
    .eq("id", 1);
  if (error) return { ok: false as const, erro: error.message };
  revalidatePath("/site");
  return { ok: true as const, mensagem: OK };
}

/* ---------------------------- Aba Página ---------------------------- */
export async function salvarPagina(textos: TextosSite): Promise<Resultado> {
  const eu = await exigirAdmin();
  const e = erroDosTextos(textos);
  if (e) return { ok: false, erro: e };
  const sb = await criarClienteServidor();
  return concluir(sb, eu.id, { textos: textos as unknown as Json });
}

/* ---------------------- Aba Perguntas frequentes ---------------------- */
export type PerguntaEditada = { id: string | null; pergunta: string; resposta: string; ativo: boolean };

export async function salvarFaq(itens: PerguntaEditada[]): Promise<Resultado> {
  const eu = await exigirAdmin();
  if (!Array.isArray(itens) || itens.length > 50) return { ok: false, erro: "Lista de perguntas inválida." };
  for (const [i, f] of itens.entries()) {
    const n = `Pergunta ${i + 1}`;
    if (!f.pergunta.trim() || !f.resposta.trim()) return { ok: false, erro: `${n}: preencha a pergunta e a resposta.` };
    const e = erroDeTexto(n, f.pergunta, LIMITES.medio) || erroDeTexto(`Resposta da ${n.toLowerCase()}`, f.resposta, LIMITES.longo);
    if (e) return { ok: false, erro: e };
    if (f.id && !/^[0-9a-f-]{36}$/i.test(f.id)) return { ok: false, erro: "Lista de perguntas inválida." };
  }
  const sb = await criarClienteServidor();
  const { error } = await sb.rpc("admin_salvar_site_faq", {
    p_itens: itens.map((f) => ({ id: f.id ?? "", pergunta: f.pergunta.trim(), resposta: f.resposta.trim(), ativo: !!f.ativo })),
  });
  if (error) return { ok: false, erro: error.message };
  return concluir(sb, eu.id);
}

/* ---------------------------- Aba Aparelhos ---------------------------- */
export type AparelhoEditado = {
  chave: string;
  nome: string;
  subtitulo: string;
  aviso: string;
  passos: { titulo: string; texto: string }[];
  video: string; // link do YouTube (vazio = sem vídeo)
  inicios: string[]; // mm:ss, um por passo
};

export async function salvarAparelhos(lista: AparelhoEditado[]): Promise<Resultado> {
  const eu = await exigirAdmin();
  if (!Array.isArray(lista) || lista.length !== CHAVES_APARELHOS.length) return { ok: false, erro: "Lista de aparelhos inválida." };
  const linhas = [];
  for (const a of lista) {
    if (!(CHAVES_APARELHOS as readonly string[]).includes(a.chave)) return { ok: false, erro: "Aparelho desconhecido." };
    const nome = a.nome.trim() || a.chave;
    const e =
      erroDeTexto(`${nome}: nome`, a.nome, LIMITES.curto) ||
      erroDeTexto(`${nome}: subtítulo`, a.subtitulo, LIMITES.curto) ||
      erroDeTexto(`${nome}: aviso`, a.aviso, LIMITES.medio);
    if (e) return { ok: false, erro: e };
    if (!a.nome.trim()) return { ok: false, erro: "Todo aparelho precisa de nome." };
    if (a.passos.length > 12) return { ok: false, erro: `${nome}: no máximo 12 passos.` };
    for (const [i, p] of a.passos.entries()) {
      const ep =
        erroDeTexto(`${nome}, passo ${i + 1}: título`, p.titulo, LIMITES.curto) ||
        erroDeTexto(`${nome}, passo ${i + 1}: texto`, p.texto, LIMITES.medio);
      if (ep) return { ok: false, erro: ep };
      if (!p.titulo.trim()) return { ok: false, erro: `${nome}, passo ${i + 1}: preencha o título.` };
    }
    let video: string | null = null;
    if (a.video.trim()) {
      video = idDoYoutube(a.video);
      if (!video)
        return { ok: false, erro: `${nome}: o vídeo precisa ser um link do YouTube (youtube.com/watch, youtu.be ou youtube.com/shorts).` };
    }
    // Capítulos: todos os passos com início, ou nenhum (lista vazia = o site não mostra capítulos).
    const capitulos = [];
    const inicios = a.passos.map((_, i) => (a.inicios[i] ?? "").trim());
    if (inicios.some((t) => t)) {
      for (let i = 0; i < inicios.length; i++) {
        const s = segundos(inicios[i]);
        if (s === null)
          return {
            ok: false,
            erro: `${nome}, passo ${i + 1}: início do capítulo no formato mm:ss (ex.: 1:05). Preencha todos os passos ou deixe todos vazios.`,
          };
        capitulos.push({ passo: i + 1, inicio: s });
      }
    }
    linhas.push({
      chave: a.chave,
      nome: a.nome.trim(),
      subtitulo: a.subtitulo.trim(),
      aviso: a.aviso.trim() || null,
      passos: a.passos.map((p) => ({ titulo: p.titulo.trim(), texto: p.texto.trim() })),
      video_youtube: video,
      capitulos,
      atualizado_em: new Date().toISOString(),
    });
  }
  const sb = await criarClienteServidor();
  const { error } = await sb.from("site_aparelhos").upsert(linhas, { onConflict: "chave" });
  if (error) return { ok: false, erro: error.message };
  return concluir(sb, eu.id);
}

/* ---------------------- Aba Contato e Downloader ---------------------- */
export async function salvarContato(dados: { whatsapp: string; mensagem: string; codigo: string }): Promise<Resultado> {
  const eu = await exigirAdmin();
  const whatsapp = dados.whatsapp.replace(/\D/g, "");
  if (!/^\d{10,13}$/.test(whatsapp)) return { ok: false, erro: "WhatsApp: só números, com DDD." };
  const e = erroDeTexto("Mensagem do WhatsApp", dados.mensagem, LIMITES.medio);
  if (e) return { ok: false, erro: e };
  const codigo = dados.codigo.trim();
  if (codigo && !/^\d{1,12}$/.test(codigo)) return { ok: false, erro: "Código do Downloader: só números." };
  const sb = await criarClienteServidor();
  // Mesmo campo de Configurações do app: o app recebe na hora.
  const { error } = await sb.from("config_app").upsert({ chave: "whatsapp_suporte", valor: whatsapp }, { onConflict: "chave" });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout");
  return concluir(sb, eu.id, { whatsapp_mensagem: dados.mensagem.trim(), downloader_codigo: codigo || null });
}

/* ---------------------- Aba Termos e Privacidade ---------------------- */
export async function salvarDocumentos(dados: { termos: string; privacidade: string }): Promise<Resultado> {
  const eu = await exigirAdmin();
  const termos = dados.termos.replace(/\r\n/g, "\n").trim();
  const privacidade = dados.privacidade.replace(/\r\n/g, "\n").trim();
  const e = erroDeTexto("Termos de uso", termos, LIMITES.documento) || erroDeTexto("Política de privacidade", privacidade, LIMITES.documento);
  if (e) return { ok: false, erro: e };
  const sb = await criarClienteServidor();
  const { data: atual, error: e1 } = await sb.from("site_conteudo").select("termos, privacidade").eq("id", 1).maybeSingle();
  if (e1 || !atual) return { ok: false, erro: e1?.message || "Conteúdo do site não encontrado." };
  const agora = new Date().toISOString();
  // A data de atualização muda sozinha, só no documento que mudou.
  return concluir(sb, eu.id, {
    termos,
    privacidade,
    ...(termos !== atual.termos ? { termos_atualizado_em: agora } : {}),
    ...(privacidade !== atual.privacidade ? { privacidade_atualizado_em: agora } : {}),
  });
}
