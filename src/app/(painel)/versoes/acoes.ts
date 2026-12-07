"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { apagarObjeto, lerSha256, tamanhoObjeto, urlEnvio } from "@/lib/r2";
import { EXTENSAO, NOME_FORMA, REGEX_VERSAO, TIPOS_FORMA, ehPlataforma, formatoConfere, type TipoForma } from "@/lib/versoes";
import type { Resultado } from "../acoes";

const TAMANHO_MAXIMO = 1024 * 1024 * 1024; // 1 GB

function atualizar() {
  revalidatePath("/versoes");
}

/** Confere versão e código de build antes de enviar o arquivo (evita envio à toa). */
async function conferirNumeros(plataforma: string, versao: string, build: number): Promise<string | null> {
  if (!ehPlataforma(plataforma)) return "Plataforma inválida.";
  if (!REGEX_VERSAO.test(versao)) return "Versão no formato 1.2.0 (três números separados por ponto).";
  if (!Number.isInteger(build) || build < 1) return "Código de build: número inteiro maior que zero.";
  const sb = await criarClienteServidor();
  const { data } = await sb
    .from("versoes_app")
    .select("codigo_build")
    .eq("plataforma", plataforma)
    .order("codigo_build", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (data && build <= data.codigo_build)
    return `O código de build precisa ser maior que ${data.codigo_build} (o da última versão desta plataforma).`;
  return null;
}

/**
 * Gera a URL assinada para o navegador enviar o arquivo direto ao R2.
 * Só admin (exigirAdmin). A URL vale 1 hora e só para esta chave.
 */
export async function pedirUrlEnvio(dados: {
  plataforma: string;
  versao: string;
  build: number;
  nomeArquivo: string;
  tamanho: number;
}): Promise<{ ok: true; chave: string; url: string } | { ok: false; erro: string }> {
  await exigirAdmin();
  const erro = await conferirNumeros(dados.plataforma, dados.versao.trim(), dados.build);
  if (erro) return { ok: false, erro };
  const plataforma = dados.plataforma as keyof typeof EXTENSAO;
  const ext = EXTENSAO[plataforma];
  if (!dados.nomeArquivo.toLowerCase().endsWith("." + ext))
    return { ok: false, erro: `Para esta plataforma o arquivo precisa ser .${ext}.` };
  if (!(dados.tamanho > 0)) return { ok: false, erro: "O arquivo está vazio." };
  if (dados.tamanho > TAMANHO_MAXIMO) return { ok: false, erro: "Arquivo maior que 1 GB." };
  const chave = `${plataforma}/${dados.versao.trim()}-${dados.build}-${randomUUID().slice(0, 8)}.${ext}`;
  try {
    return { ok: true, chave, url: await urlEnvio(chave) };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

/**
 * Cria a versão depois do envio: confere a extensão e o formato do arquivo,
 * salva o tamanho e calcula o SHA-256 lendo o arquivo do R2. Opcionalmente publica.
 */
export async function criarVersao(dados: {
  plataforma: string;
  versao: string;
  build: number;
  notas: string;
  obrigatoria: boolean;
  chave: string | null;
  publicar: boolean;
}): Promise<Resultado> {
  const eu = await exigirAdmin();
  const versao = dados.versao.trim();
  const erro = await conferirNumeros(dados.plataforma, versao, dados.build);
  if (erro) return { ok: false, erro };
  const plataforma = dados.plataforma as keyof typeof EXTENSAO;
  const ext = EXTENSAO[plataforma];

  let arquivo: { arquivo_chave: string; tamanho: number; sha256: string } | null = null;
  if (dados.chave) {
    const chave = dados.chave;
    // A chave precisa ser desta plataforma, desta versão e com a extensão certa.
    if (!chave.startsWith(`${plataforma}/${versao}-${dados.build}-`) || !chave.endsWith("." + ext) || chave.includes(".."))
      return { ok: false, erro: "Arquivo enviado não confere com a versão." };
    try {
      const tamanho = await tamanhoObjeto(chave);
      if (tamanho == null) return { ok: false, erro: "O arquivo não chegou ao armazenamento. Envie de novo." };
      const lido = await lerSha256(chave);
      if (!formatoConfere(ext, lido.inicio)) {
        await apagarObjeto(chave);
        return { ok: false, erro: `O arquivo não é um .${ext} válido.` };
      }
      arquivo = { arquivo_chave: chave, tamanho, sha256: lido.sha256 };
    } catch (e) {
      return { ok: false, erro: (e as Error).message };
    }
  }

  const sb = await criarClienteServidor();
  const { data: nova, error } = await sb
    .from("versoes_app")
    .insert({
      plataforma,
      versao,
      codigo_build: dados.build,
      notas: dados.notas.trim(),
      obrigatoria: dados.obrigatoria,
      criado_por: eu.id,
      ...(arquivo ?? {}),
    })
    .select("id")
    .single();
  if (error || !nova) {
    if (arquivo) await apagarObjeto(arquivo.arquivo_chave).catch(() => {});
    return { ok: false, erro: error?.message ?? "Não foi possível salvar a versão." };
  }

  if (dados.publicar) {
    const { error: e2 } = await sb.rpc("admin_publicar_versao", { p_versao_id: nova.id });
    atualizar();
    if (e2) return { ok: false, erro: `Versão salva como rascunho. ${e2.message}` };
    return { ok: true, mensagem: `Versão ${versao} publicada · o site e o app mostram a nova versão em até 1 minuto` };
  }
  atualizar();
  return { ok: true, mensagem: `Versão ${versao} salva como rascunho` };
}

/** Publica uma versão (ou volta para uma antiga). A publicada atual vira arquivada. */
export async function publicarVersao(id: string, voltar: boolean): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb.rpc("admin_publicar_versao", { p_versao_id: id });
  if (error) return { ok: false, erro: error.message };
  atualizar();
  const versao = (data as { versao?: string } | null)?.versao ?? "";
  return {
    ok: true,
    mensagem: voltar
      ? `Voltou para a versão ${versao}`
      : `Versão ${versao} publicada · o site e o app mostram a nova versão em até 1 minuto`,
  };
}

export async function arquivarVersao(id: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb.rpc("admin_arquivar_versao", { p_versao_id: id });
  if (error) return { ok: false, erro: error.message };
  atualizar();
  return { ok: true, mensagem: `Versão ${(data as { versao?: string } | null)?.versao ?? ""} arquivada` };
}

/** Troca a forma principal de instalação (a que o site mostra primeiro). */
export async function trocarFormaPrincipal(plataforma: string, forma: string): Promise<Resultado> {
  await exigirAdmin();
  if (!ehPlataforma(plataforma) || !(TIPOS_FORMA as readonly string[]).includes(forma))
    return { ok: false, erro: "Forma inválida." };
  const sb = await criarClienteServidor();

  if (forma === "arquivo") {
    const { data: pub } = await sb
      .from("versoes_app")
      .select("versao, arquivo_chave, tamanho, sha256")
      .eq("plataforma", plataforma)
      .eq("status", "publicada")
      .maybeSingle();
    if (pub && (!pub.arquivo_chave || pub.tamanho == null || !pub.sha256))
      return {
        ok: false,
        erro: `Não dá para trocar a forma principal para "Arquivo": a versão publicada (${pub.versao}) não tem arquivo. Publique uma versão com arquivo antes.`,
      };
  } else {
    // A forma escolhida precisa estar ligada e com link, senão o /baixar não tem para onde levar.
    const { data: f } = await sb
      .from("formas_instalacao")
      .select("ativo, url")
      .eq("plataforma", plataforma)
      .eq("tipo", forma)
      .order("ordem")
      .limit(1)
      .maybeSingle();
    if (!f) return { ok: false, erro: `Esta plataforma não tem a forma ${NOME_FORMA[forma]}.` };
    if (!f.ativo || !f.url?.trim())
      return { ok: false, erro: `Ligue a forma ${NOME_FORMA[forma]} e informe o link antes de torná-la a principal.` };
  }

  const { error } = await sb.from("plataformas_app").update({ forma_principal: forma }).eq("plataforma", plataforma);
  if (error) return { ok: false, erro: error.message };
  atualizar();
  return { ok: true, mensagem: `Forma principal alterada para ${NOME_FORMA[forma]}` };
}

export async function alternarForma(id: string, ativo: boolean): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data: f } = await sb.from("formas_instalacao").select("plataforma, tipo, url").eq("id", id).maybeSingle();
  if (!f) return { ok: false, erro: "Forma não encontrada." };
  if (ativo && f.tipo !== "arquivo" && !f.url?.trim())
    return { ok: false, erro: "Informe o link desta forma antes de ligar (botão Editar)." };
  if (!ativo) {
    const { data: p } = await sb.from("plataformas_app").select("forma_principal").eq("plataforma", f.plataforma).maybeSingle();
    if (p?.forma_principal === f.tipo)
      return { ok: false, erro: "Esta é a forma principal. Escolha outra forma principal antes de desligar." };
  }
  const { error } = await sb.from("formas_instalacao").update({ ativo, atualizado_em: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, erro: error.message };
  atualizar();
  return { ok: true, mensagem: "" };
}

export async function salvarForma(dados: {
  id: string;
  rotulo: string;
  url: string;
  tutorial: string;
  imagem: string;
  ordem: number;
}): Promise<Resultado> {
  await exigirAdmin();
  const rotulo = dados.rotulo.trim();
  if (!rotulo) return { ok: false, erro: "Informe o rótulo." };
  const url = dados.url.trim();
  const imagem = dados.imagem.trim();
  for (const [nome, v] of [["link", url], ["imagem", imagem]] as const)
    if (v && !/^https?:\/\/\S+$/i.test(v)) return { ok: false, erro: `O ${nome} precisa começar com https://` };
  if (!Number.isInteger(dados.ordem) || dados.ordem < 0) return { ok: false, erro: "Ordem: número inteiro." };

  const sb = await criarClienteServidor();
  const { data: f } = await sb.from("formas_instalacao").select("tipo, ativo").eq("id", dados.id).maybeSingle();
  if (!f) return { ok: false, erro: "Forma não encontrada." };
  const tipo = f.tipo as TipoForma;
  if (tipo !== "arquivo" && f.ativo && !url) return { ok: false, erro: "Uma forma ligada precisa de link." };

  const { error } = await sb
    .from("formas_instalacao")
    .update({
      rotulo,
      url: tipo === "arquivo" ? null : url || null,
      tutorial: dados.tutorial.trim(),
      imagem: imagem || null,
      ordem: dados.ordem,
      atualizado_em: new Date().toISOString(),
    })
    .eq("id", dados.id);
  if (error) return { ok: false, erro: error.message };
  atualizar();
  return { ok: true, mensagem: `Forma ${rotulo} salva` };
}
