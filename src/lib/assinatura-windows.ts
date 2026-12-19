import "server-only";
import { createPrivateKey, createPublicKey, sign, verify, type KeyObject } from "node:crypto";

/**
 * Assinatura própria da atualização do Windows (prompt 14, PAI-05).
 *
 * O instalador .exe ainda não tem certificado de assinatura de código. Por isso o
 * painel assina, com Ed25519, os 32 bytes brutos do sha256 do arquivo, e o app
 * confere com a chave pública abaixo (gravada no app) antes de instalar.
 *
 * - A chave privada fica SÓ na variável ATUALIZACAO_WINDOWS_CHAVE_PRIVADA (Vercel,
 *   Production) e no backup do Eliel (VNEXUS PLAY\keystore\atualizacao-windows\).
 *   Nunca em log, no Git, no R2 ou no banco.
 * - Trocar de chave no futuro: novo CHAVE_ID ("win-2") e nova pública; o app passa a
 *   aceitar as duas por um tempo antes de a antiga sair.
 */
export const CHAVE_ID_WINDOWS = "win-1";
/** 32 bytes brutos da chave pública Ed25519, em base64 padrão (não é segredo). */
export const CHAVE_PUBLICA_WINDOWS = "QvjlLCwcuzfAsvVRI33NdDswmwDRT0rhesAwuPEnXdI=";

export const NOME_VARIAVEL_CHAVE = "ATUALIZACAO_WINDOWS_CHAVE_PRIVADA";
export const ERRO_SEM_CHAVE = `A chave de assinatura do Windows não está configurada no servidor (${NOME_VARIAVEL_CHAVE}).`;
export const ERRO_CHAVE_TROCADA = "A chave do Vercel não corresponde à chave pública do app.";

/** Prefixo DER (SPKI) de uma chave pública Ed25519; os 32 bytes brutos vêm depois. */
const PREFIXO_SPKI_ED25519 = Buffer.from("302a300506032b6570032100", "hex");

export function chavePublicaDeBase64(base64: string): KeyObject {
  const bruta = Buffer.from(base64, "base64");
  if (bruta.length !== 32) throw new Error("Chave pública Ed25519 inválida (precisa ter 32 bytes).");
  return createPublicKey({ key: Buffer.concat([PREFIXO_SPKI_ED25519, bruta]), format: "der", type: "spki" });
}

export function chaveWindowsConfigurada(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env[NOME_VARIAVEL_CHAVE]?.trim();
}

/**
 * Assina o sha256 (64 caracteres hex) do instalador. Antes de devolver, confere a
 * própria assinatura com a chave pública do app (pega variável trocada na Vercel).
 * `opcoes` existe só para os testes (chave gerada na memória).
 */
export function assinarSha256Windows(
  shaHex: string,
  opcoes: { env?: NodeJS.ProcessEnv; chavePublica?: string } = {},
): { assinatura: string; chave_id: string } {
  const env = opcoes.env ?? process.env;
  const pem = env[NOME_VARIAVEL_CHAVE]?.trim();
  if (!pem) throw new Error(ERRO_SEM_CHAVE);
  if (!/^[0-9a-f]{64}$/i.test(shaHex)) throw new Error("SHA-256 inválido para assinar.");

  let privada: KeyObject;
  try {
    // A Vercel às vezes guarda as quebras de linha como "\n" literal.
    privada = createPrivateKey(pem.includes("\\n") ? pem.replace(/\\n/g, "\n") : pem);
  } catch {
    throw new Error(`A chave de assinatura do Windows (${NOME_VARIAVEL_CHAVE}) não é uma chave válida.`);
  }
  if (privada.asymmetricKeyType !== "ed25519") throw new Error(ERRO_CHAVE_TROCADA);

  const mensagem = Buffer.from(shaHex, "hex"); // 32 bytes brutos
  const assinatura = sign(null, mensagem, privada);
  const publica = chavePublicaDeBase64(opcoes.chavePublica ?? CHAVE_PUBLICA_WINDOWS);
  if (!verify(null, mensagem, publica, assinatura)) throw new Error(ERRO_CHAVE_TROCADA);

  return { assinatura: assinatura.toString("base64"), chave_id: CHAVE_ID_WINDOWS };
}
