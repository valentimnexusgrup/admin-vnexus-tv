"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import {
  CHAVES_APARELHOS,
  LIMITES,
  TEXTOS_PADRAO,
  erroDaEmpresa,
  erroDeTexto,
  erroDosTextos,
  idDoYoutube,
  segundos,
  type Empresa,
  type TextosSite,
} from "@/lib/site-padrao";
import { normalizarTextos } from "@/lib/site-dados";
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
/** Lê os textos guardados (para trocar só uma parte sem apagar a outra). */
async function textosGuardados(sb: Awaited<ReturnType<typeof criarClienteServidor>>) {
  const { data, error } = await sb.from("site_conteudo").select("textos").eq("id", 1).maybeSingle();
  if (error || !data) throw new Error(error?.message || "Conteúdo do site não encontrado.");
  return normalizarTextos(data.textos);
}

export async function salvarPagina(textos: TextosSite): Promise<Resultado> {
  const eu = await exigirAdmin();
  const novo = { secoes: textos.secoes, seo: textos.seo, empresa: TEXTOS_PADRAO.empresa };
  const e = erroDosTextos(novo);
  if (e) return { ok: false, erro: e };
  const sb = await criarClienteServidor();
  // Os dados da empresa têm aba própria: aqui ficam os que já estão guardados.
  const atual = await textosGuardados(sb);
  return concluir(sb, eu.id, { textos: { ...novo, empresa: atual.empresa } as unknown as Json });
}

/* ------------------------- Aba Dados da empresa ------------------------- */
export async function salvarEmpresa(dados: Empresa): Promise<Resultado> {
  const eu = await exigirAdmin();
  const limpo = Object.fromEntries(
    Object.keys(TEXTOS_PADRAO.empresa).map((k) => [k, String((dados as Record<string, unknown>)[k] ?? "").trim()]),
  ) as Empresa;
  limpo.cnpj = limpo.cnpj.replace(/\D/g, "");
  limpo.telefone = limpo.telefone.replace(/\D/g, "");
  const e = erroDaEmpresa(limpo);
  if (e) return { ok: false, erro: e };
  const sb = await criarClienteServidor();
  const atual = await textosGuardados(sb);
  return concluir(sb, eu.id, { textos: { ...atual, empresa: limpo } as unknown as Json });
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
// Prompt 16: o Eliel edita um rascunho; o site só muda ao publicar.
export type Documento = "termos" | "privacidade";
const NOME_DOC: Record<Documento, string> = { termos: "Termos de uso", privacidade: "Política de privacidade" };
const docValido = (d: unknown): d is Documento => d === "termos" || d === "privacidade";

/** Salva o rascunho. Não muda o site, a rota pública nem as datas. */
export async function salvarRascunho(doc: Documento, texto: string): Promise<Resultado> {
  await exigirAdmin();
  if (!docValido(doc)) return { ok: false, erro: "Documento inválido." };
  const limpo = texto.replace(/\r\n/g, "\n").trim();
  if (!limpo) return { ok: false, erro: `${NOME_DOC[doc]}: o rascunho está vazio.` };
  const e = erroDeTexto(NOME_DOC[doc], limpo, LIMITES.documento);
  if (e) return { ok: false, erro: e };
  const sb = await criarClienteServidor();
  const campo = doc === "termos" ? { termos_rascunho: limpo } : { privacidade_rascunho: limpo };
  const { error } = await sb.from("site_conteudo").update(campo).eq("id", 1);
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/site");
  return { ok: true, mensagem: "Rascunho salvo · o site não mudou" };
}

/** Apaga o rascunho (o editor volta ao texto publicado). */
export async function descartarRascunho(doc: Documento): Promise<Resultado> {
  await exigirAdmin();
  if (!docValido(doc)) return { ok: false, erro: "Documento inválido." };
  const sb = await criarClienteServidor();
  const campo = doc === "termos" ? { termos_rascunho: null } : { privacidade_rascunho: null };
  const { error } = await sb.from("site_conteudo").update(campo).eq("id", 1);
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/site");
  return { ok: true, mensagem: "Rascunho descartado" };
}

/** Publica o rascunho salvo: troca o texto do site e grava a data (função do banco, de uma vez). */
export async function publicarRascunho(doc: Documento): Promise<Resultado> {
  await exigirAdmin();
  if (!docValido(doc)) return { ok: false, erro: "Documento inválido." };
  const sb = await criarClienteServidor();
  const { error } = await sb.rpc("admin_publicar_rascunho", { p_documento: doc });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/site");
  return { ok: true, mensagem: `${NOME_DOC[doc]} publicado · aparece em até 1 minuto` };
}
