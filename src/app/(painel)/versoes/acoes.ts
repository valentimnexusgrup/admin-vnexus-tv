"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { apagarObjeto, copiarObjeto, fonteR2, lerSha256, tamanhoObjeto, urlEnvio } from "@/lib/r2";
import { AVISO_LIMPEZA, limparDepoisDePublicar } from "@/lib/retencao";
import { assinarSha256Windows, chaveWindowsConfigurada, ERRO_SEM_CHAVE } from "@/lib/assinatura-windows";
import { ErroLeitura, fmtDigital, lerArquivo, temLeitor, type InfoArquivo } from "@/lib/leitor-arquivo";
import {
  EXTENSAO,
  NOME_CURTO,
  NOME_FORMA,
  REGEX_VERSAO,
  TIPOS_FORMA,
  ehPlataforma,
  formatoConfere,
  type Plataforma,
  type TipoForma,
} from "@/lib/versoes";
import type { Resultado } from "../acoes";

const TAMANHO_MAXIMO = 1024 * 1024 * 1024; // 1 GB

type Sb = Awaited<ReturnType<typeof criarClienteServidor>>;

function atualizar() {
  revalidatePath("/versoes");
}

/** Plataformas que recebem a versão: a escolhida e, no Android, também o Fire TV (mesmo arquivo). */
function destinos(plataforma: Plataforma, tambemFiretv: boolean): Plataforma[] {
  return plataforma === "android" && tambemFiretv ? ["android", "firetv"] : [plataforma];
}

/**
 * Confere versão, build e (quando o arquivo foi lido) pacote e assinatura
 * contra a versão publicada da plataforma. A primeira versão publicada vira a referência.
 * .apk (Android, Fire TV): assinatura obrigatória e igual à publicada.
 * .exe (Windows): "pacote" = ProductName; sem assinatura por enquanto (instalador não assinado).
 */
async function conferir(
  sb: Sb,
  plataforma: Plataforma,
  versao: string,
  build: number,
  lido: Pick<InfoArquivo, "pacote" | "assinatura"> | null,
  comNome: boolean,
): Promise<string | null> {
  const prefixo = comNome ? `${NOME_CURTO[plataforma]}: ` : "";
  if (!REGEX_VERSAO.test(versao)) return `${prefixo}Versão no formato 1.2.0 (três números separados por ponto).`;
  if (!Number.isInteger(build) || build < 1) return `${prefixo}Código de build: número inteiro maior que zero.`;

  const [{ data: pub }, { data: ultima }] = await Promise.all([
    sb
      .from("versoes_app")
      .select("versao, codigo_build, pacote, assinatura_sha256")
      .eq("plataforma", plataforma)
      .eq("status", "publicada")
      .maybeSingle(),
    sb
      .from("versoes_app")
      .select("codigo_build")
      .eq("plataforma", plataforma)
      .order("codigo_build", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (pub && build <= pub.codigo_build)
    return build === pub.codigo_build
      ? `${prefixo}Este arquivo é o build ${build}, igual ao publicado. Gere uma versão nova no app.`
      : `${prefixo}Este arquivo é o build ${build}, menor que o publicado (build ${pub.codigo_build}). Gere uma versão nova no app.`;
  if (ultima && build <= ultima.codigo_build)
    return `${prefixo}Este arquivo é o build ${build}, mas já existe o build ${ultima.codigo_build} nesta plataforma (rascunho ou arquivada). O build precisa ser maior.`;

  const ehExe = EXTENSAO[plataforma] === "exe";
  if (lido && !ehExe && !lido.assinatura) return `${prefixo}O APK não está assinado.`;
  if (pub && lido) {
    if (pub.pacote && lido.pacote !== pub.pacote)
      return ehExe
        ? `${prefixo}O nome do produto deste instalador é "${lido.pacote}", diferente do da versão publicada ("${pub.pacote}").`
        : `${prefixo}Este APK é do pacote ${lido.pacote}, diferente do da versão publicada (${pub.pacote}). O Android trataria como outro app.`;
    if (!ehExe && pub.assinatura_sha256 && lido.assinatura !== pub.assinatura_sha256)
      return `${prefixo}A assinatura deste APK é diferente da versão publicada. O Android não instalaria por cima. Este arquivo: ${fmtDigital(lido.assinatura ?? "")} · Publicada (${pub.versao}): ${fmtDigital(pub.assinatura_sha256)}`;
  }
  return null;
}

const regexChaveEnvio = (p: Plataforma) => new RegExp(`^envios/${p}-[0-9a-f-]{36}\\.${EXTENSAO[p]}$`);

/**
 * Gera a URL assinada para o navegador enviar o arquivo direto ao R2, numa
 * chave temporária (envios/…). Antes, confere os números que o navegador leu
 * do arquivo (só para recusar cedo; quem decide é criarVersao, lendo o arquivo).
 */
export async function pedirUrlEnvio(dados: {
  plataforma: string;
  versao: string;
  build: number;
  pacote?: string;
  assinatura?: string;
  tambemFiretv?: boolean;
  nomeArquivo: string;
  tamanho: number;
}): Promise<{ ok: true; chave: string; url: string } | { ok: false; erro: string }> {
  await exigirAdmin();
  if (!ehPlataforma(dados.plataforma)) return { ok: false, erro: "Plataforma inválida." };
  const plataforma = dados.plataforma;
  const ext = EXTENSAO[plataforma];
  // Windows: sem a chave da assinatura da atualização, nem sobe o arquivo (prompt 14).
  if (plataforma === "windows" && !chaveWindowsConfigurada()) return { ok: false, erro: ERRO_SEM_CHAVE };
  if (!dados.nomeArquivo.toLowerCase().endsWith("." + ext))
    return { ok: false, erro: `Para esta plataforma o arquivo precisa ser .${ext}.` };
  if (!(dados.tamanho > 0)) return { ok: false, erro: "O arquivo está vazio." };
  if (dados.tamanho > TAMANHO_MAXIMO) return { ok: false, erro: "Arquivo maior que 1 GB." };

  const sb = await criarClienteServidor();
  // .apk: só confere cedo quando o navegador leu pacote e assinatura. .exe: não tem assinatura (null).
  const lido =
    ext === "exe"
      ? dados.pacote
        ? { pacote: dados.pacote, assinatura: null }
        : null
      : dados.pacote && dados.assinatura
        ? { pacote: dados.pacote, assinatura: dados.assinatura }
        : null;
  const alvos = destinos(plataforma, !!dados.tambemFiretv);
  for (const p of alvos) {
    const erro = await conferir(sb, p, String(dados.versao ?? "").trim(), Number(dados.build), lido, alvos.length > 1);
    if (erro) return { ok: false, erro };
  }

  const chave = `envios/${plataforma}-${randomUUID()}.${ext}`;
  try {
    return { ok: true, chave, url: await urlEnvio(chave) };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

/**
 * Cria a versão depois do envio. Para formatos com leitor (.apk), versão,
 * build, pacote e assinatura vêm SEMPRE do arquivo guardado no R2: os números
 * mandados pelo navegador são ignorados. Confere o formato, calcula tamanho e
 * SHA-256, copia o arquivo para a chave final de cada plataforma (cópia própria)
 * e, se pedido, publica.
 */
export async function criarVersao(dados: {
  plataforma: string;
  versao: string;
  build: number;
  notas: string;
  obrigatoria: boolean;
  chave: string | null;
  publicar: boolean;
  tambemFiretv?: boolean;
}): Promise<Resultado> {
  const eu = await exigirAdmin();
  if (!ehPlataforma(dados.plataforma)) return { ok: false, erro: "Plataforma inválida." };
  const plataforma = dados.plataforma;
  const ext = EXTENSAO[plataforma];
  const lerDoArquivo = temLeitor(ext);
  const alvos = destinos(plataforma, !!dados.tambemFiretv);
  const sb = await criarClienteServidor();

  if (lerDoArquivo && !dados.chave) return { ok: false, erro: `Escolha o arquivo .${ext}.` };
  if (dados.chave && !regexChaveEnvio(plataforma).test(dados.chave))
    return { ok: false, erro: "Arquivo enviado não confere com a plataforma." };

  const temporaria = dados.chave;
  const descartar = async () => {
    if (temporaria) await apagarObjeto(temporaria).catch(() => {});
  };

  let versao = String(dados.versao ?? "").trim();
  let build = Number(dados.build);
  let lido: InfoArquivo | null = null;
  let arquivo: { tamanho: number; sha256: string } | null = null;
  let assinaturaWindows: { assinatura: string; chave_id: string } | null = null;

  if (temporaria) {
    try {
      const tamanho = await tamanhoObjeto(temporaria);
      if (tamanho == null) return { ok: false, erro: "O arquivo não chegou ao armazenamento. Envie de novo." };
      if (lerDoArquivo) {
        try {
          lido = await lerArquivo(ext, fonteR2(temporaria, tamanho));
        } catch (e) {
          await descartar();
          return { ok: false, erro: e instanceof ErroLeitura ? e.message : `O arquivo não é um .${ext} válido.` };
        }
        versao = lido.versao;
        build = lido.build;
      }
      const sha = await lerSha256(temporaria);
      if (!formatoConfere(ext, sha.inicio)) {
        await descartar();
        return { ok: false, erro: `O arquivo não é um .${ext} válido.` };
      }
      arquivo = { tamanho, sha256: sha.sha256 };
      // Windows: assinatura própria (Ed25519) dos 32 bytes brutos do sha256 calculado aqui (prompt 14).
      if (plataforma === "windows") {
        try {
          assinaturaWindows = assinarSha256Windows(sha.sha256);
        } catch (e) {
          await descartar();
          return { ok: false, erro: (e as Error).message };
        }
      }
    } catch (e) {
      return { ok: false, erro: (e as Error).message };
    }
  }

  for (const p of alvos) {
    const erro = await conferir(sb, p, versao, build, lido, alvos.length > 1);
    if (erro) {
      await descartar();
      return { ok: false, erro };
    }
  }

  // Cópia própria do arquivo para cada plataforma (arquivar/apagar uma nunca afeta a outra).
  const chaves = new Map<Plataforma, string>();
  const criadas: string[] = [];
  const desfazer = async () => {
    if (criadas.length) await sb.from("versoes_app").delete().in("id", criadas);
    await Promise.all([...chaves.values()].map((c) => apagarObjeto(c).catch(() => {})));
  };
  try {
    if (temporaria) {
      for (const p of alvos) {
        const final = `${p}/${versao}-${build}-${randomUUID().slice(0, 8)}.${ext}`;
        await copiarObjeto(temporaria, final);
        chaves.set(p, final);
      }
      await descartar();
    }

    for (const p of alvos) {
      const { data: nova, error } = await sb
        .from("versoes_app")
        .insert({
          plataforma: p,
          versao,
          codigo_build: build,
          notas: String(dados.notas ?? "").trim(),
          obrigatoria: !!dados.obrigatoria,
          criado_por: eu.id,
          ...(arquivo ? { arquivo_chave: chaves.get(p), tamanho: arquivo.tamanho, sha256: arquivo.sha256 } : {}),
          ...(lido ? { pacote: lido.pacote, assinatura_sha256: lido.assinatura, min_sdk: lido.minSdk } : {}),
          ...(assinaturaWindows
            ? { assinatura_atualizacao: assinaturaWindows.assinatura, chave_id: assinaturaWindows.chave_id }
            : {}),
        })
        .select("id")
        .single();
      if (error || !nova) throw new Error(error?.message ?? "Não foi possível salvar a versão.");
      criadas.push(nova.id);
    }
  } catch (e) {
    await desfazer();
    await descartar();
    return { ok: false, erro: (e as Error).message };
  }

  const onde = alvos.length > 1 ? " no Android e no Fire TV" : "";
  if (dados.publicar) {
    for (const id of criadas) {
      const { error } = await sb.rpc("admin_publicar_versao", { p_versao_id: id });
      if (error) {
        atualizar();
        return { ok: false, erro: `Versão salva como rascunho. ${error.message}` };
      }
    }
    const limpou = await limparDepoisDePublicar(sb, alvos);
    atualizar();
    if (!limpou) return { ok: true, mensagem: AVISO_LIMPEZA };
    return { ok: true, mensagem: `Versão ${versao} publicada${onde} · o site e o app mostram a nova versão em até 1 minuto` };
  }
  atualizar();
  return { ok: true, mensagem: `Versão ${versao} salva como rascunho${onde}` };
}

/** Publica uma versão (ou volta para uma antiga). A publicada atual vira arquivada. */
export async function publicarVersao(id: string, voltar: boolean): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb.rpc("admin_publicar_versao", { p_versao_id: id });
  if (error) return { ok: false, erro: error.message };
  const publicada = data as { versao?: string; plataforma?: string } | null;
  const limpou = publicada?.plataforma ? await limparDepoisDePublicar(sb, [publicada.plataforma]) : true;
  atualizar();
  if (!limpou) return { ok: true, mensagem: AVISO_LIMPEZA };
  const versao = publicada?.versao ?? "";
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
