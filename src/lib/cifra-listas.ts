import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Cifra das listas (prompt 17, PAI-08). Só no servidor.
 * AES-256-GCM, nonce de 12 bytes novo a cada gravação; texto = base64(nonce + cifrado + tag).
 * A chave vem de LISTAS_CHAVE_V1 (32 bytes em base64) e nunca vai a log, erro ou tela.
 */
export const CIFRA_VERSAO = 1;

export type TipoLista = "xtream" | "m3u" | "mac";
export type DadosXtream = { servidor: string; usuario: string; senha: string; epg?: string };
export type DadosM3u = { url: string; epg?: string };
export type DadosMac = { portal: string; mac: string; epg?: string };
export type DadosLista = DadosXtream | DadosM3u | DadosMac;

export class ChaveAusente extends Error {
  constructor() {
    super("chave_ausente");
  }
}

const LIMITE_URL = 2048;
const LIMITE_TEXTO = 200;
const RE_MAC = /^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/;

function chaveDoAmbiente(): Buffer {
  const b64 = process.env.LISTAS_CHAVE_V1 ?? "";
  const k = Buffer.from(b64, "base64");
  if (k.length !== 32) throw new ChaveAusente();
  return k;
}

export function chaveDisponivel(): boolean {
  try {
    chaveDoAmbiente();
    return true;
  } catch {
    return false;
  }
}

export function cifrar(dados: DadosLista, chave: Buffer = chaveDoAmbiente(), nonce: Buffer = randomBytes(12)): string {
  if (chave.length !== 32 || nonce.length !== 12) throw new Error("parametros_cifra");
  const c = createCipheriv("aes-256-gcm", chave, nonce);
  const cifrado = Buffer.concat([c.update(JSON.stringify(dados), "utf8"), c.final()]);
  return Buffer.concat([nonce, cifrado, c.getAuthTag()]).toString("base64");
}

/** Decifra; lança erro (sem detalhes) se a chave estiver errada ou o texto adulterado. */
export function decifrar(texto: string, chave: Buffer = chaveDoAmbiente()): DadosLista {
  const b = Buffer.from(texto, "base64");
  if (b.length < 12 + 16 + 2) throw new Error("cifra_invalida");
  const d = createDecipheriv("aes-256-gcm", chave, b.subarray(0, 12));
  d.setAuthTag(b.subarray(b.length - 16));
  const claro = Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString("utf8");
  return JSON.parse(claro) as DadosLista;
}

// ---------- validação ----------

export type Validacao = { ok: true; dados: DadosLista } | { ok: false; campo: string };

function texto(v: unknown): string | null {
  return typeof v === "string" ? v.trim() : null;
}

function endereco(v: unknown): string | null {
  const t = texto(v);
  if (!t || t.length > LIMITE_URL || /\s/.test(t)) return null;
  try {
    const u = new URL(t);
    if ((u.protocol !== "http:" && u.protocol !== "https:") || !u.hostname) return null;
  } catch {
    return null;
  }
  return t;
}

function epgOpcional(v: unknown): { ok: boolean; valor?: string } {
  if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) return { ok: true };
  const e = endereco(v);
  return e ? { ok: true, valor: e } : { ok: false };
}

/** Confere os campos do tipo. Erro devolve só o nome do campo. */
export function validarDados(tipo: unknown, dados: unknown): Validacao {
  if (tipo !== "xtream" && tipo !== "m3u" && tipo !== "mac") return { ok: false, campo: "tipo" };
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return { ok: false, campo: "dados" };
  const d = dados as Record<string, unknown>;
  const epg = epgOpcional(d.epg);
  if (tipo === "xtream") {
    const servidor = endereco(d.servidor);
    if (!servidor) return { ok: false, campo: "servidor" };
    const usuario = texto(d.usuario);
    if (!usuario || usuario.length > LIMITE_TEXTO) return { ok: false, campo: "usuario" };
    const senha = typeof d.senha === "string" ? d.senha : "";
    if (!senha || senha.length > LIMITE_TEXTO) return { ok: false, campo: "senha" };
    if (!epg.ok) return { ok: false, campo: "epg" };
    return { ok: true, dados: { servidor, usuario, senha, ...(epg.valor ? { epg: epg.valor } : {}) } };
  }
  if (tipo === "m3u") {
    const url = endereco(d.url);
    if (!url) return { ok: false, campo: "url" };
    if (!epg.ok) return { ok: false, campo: "epg" };
    return { ok: true, dados: { url, ...(epg.valor ? { epg: epg.valor } : {}) } };
  }
  const portal = endereco(d.portal);
  if (!portal) return { ok: false, campo: "portal" };
  const mac = texto(d.mac)?.toUpperCase().replace(/-/g, ":") ?? "";
  if (!RE_MAC.test(mac)) return { ok: false, campo: "mac" };
  if (!epg.ok) return { ok: false, campo: "epg" };
  return { ok: true, dados: { portal, mac, ...(epg.valor ? { epg: epg.valor } : {}) } };
}

/** Dados de uma lista do admin a partir das colunas abertas (as que a 1.0.10 lê). */
export function dadosDoTextoAberto(l: {
  tipo: string;
  url_servidor: string | null;
  login: string | null;
  senha: string | null;
  epg_url: string | null;
}): DadosLista | null {
  const epg = l.epg_url ? { epg: l.epg_url } : {};
  if (!l.url_servidor) return null;
  if (l.tipo === "xtream") return { servidor: l.url_servidor, usuario: l.login ?? "", senha: l.senha ?? "", ...epg };
  if (l.tipo === "mac") return { portal: l.url_servidor, mac: l.login ?? "", ...epg };
  return { url: l.url_servidor, ...epg };
}

// ---------- máscara (para o painel; a senha nunca aparece) ----------

function mascaraTexto(t: string): string {
  return t.slice(0, 2) + "***";
}

/** "ab***.com": 2 primeiras letras do domínio + o final (.com, .shop…). Nunca caminho, porta ou usuário. */
function mascaraDominio(endereco: string): string {
  let host = "";
  try {
    host = new URL(endereco).hostname;
  } catch {
    return "***";
  }
  const ponto = host.lastIndexOf(".");
  const fim = ponto > 0 && /^[a-z]{2,}$/i.test(host.slice(ponto + 1)) ? host.slice(ponto) : "";
  return host.slice(0, 2) + "***" + fim;
}

function mascaraMac(mac: string): string {
  const p = mac.split(":");
  return p.length === 6 ? `${p[0]}:${p[1]}:${p[2]}:**:**:**` : "**:**:**:**:**:**";
}

export type CampoMascarado = { rotulo: string; valor: string };

export function mascarar(tipo: string, dados: DadosLista): CampoMascarado[] {
  const d = dados as Partial<DadosXtream & DadosM3u & DadosMac>;
  const out: CampoMascarado[] = [];
  if (tipo === "xtream") {
    out.push({ rotulo: "Servidor", valor: mascaraDominio(d.servidor ?? "") });
    out.push({ rotulo: "Usuário", valor: mascaraTexto(d.usuario ?? "") });
    out.push({ rotulo: "Senha", valor: "••••" });
  } else if (tipo === "mac") {
    out.push({ rotulo: "Portal", valor: mascaraDominio(d.portal ?? "") });
    out.push({ rotulo: "MAC", valor: mascaraMac(d.mac ?? "") });
  } else {
    out.push({ rotulo: "URL", valor: mascaraDominio(d.url ?? "") });
  }
  if (d.epg) out.push({ rotulo: "EPG", valor: mascaraDominio(d.epg) });
  return out;
}
