import "server-only";
import { createHash } from "node:crypto";
import { AwsClient } from "aws4fetch";

/**
 * Cloudflare R2 (API compatível com S3). As chaves ficam SÓ no servidor
 * (.env.local e variáveis da Vercel). O navegador recebe apenas URLs
 * assinadas que expiram.
 */
function config() {
  const conta = process.env.R2_ACCOUNT_ID;
  const id = process.env.R2_ACCESS_KEY_ID;
  const segredo = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!conta || !id || !segredo || !bucket) return null;
  return {
    cliente: new AwsClient({ accessKeyId: id, secretAccessKey: segredo, service: "s3", region: "auto" }),
    base: `https://${conta}.r2.cloudflarestorage.com/${bucket}`,
  };
}

export function r2Configurado() {
  return config() !== null;
}

function exigir() {
  const c = config();
  if (!c) throw new Error("O armazenamento de arquivos (Cloudflare R2) não está configurado no servidor.");
  return c;
}

function urlObjeto(base: string, chave: string) {
  return `${base}/${chave.split("/").map(encodeURIComponent).join("/")}`;
}

/** URL assinada para o navegador enviar (PUT) o arquivo direto ao R2. */
export async function urlEnvio(chave: string, segundos = 3600) {
  const { cliente, base } = exigir();
  const url = new URL(urlObjeto(base, chave));
  url.searchParams.set("X-Amz-Expires", String(segundos));
  const assinado = await cliente.sign(url.toString(), { method: "PUT", aws: { signQuery: true } });
  return assinado.url;
}

/** URL assinada para baixar o arquivo (usada pelo /baixar). */
export async function urlDownload(chave: string, nomeArquivo: string, segundos = 3600) {
  const { cliente, base } = exigir();
  const url = new URL(urlObjeto(base, chave));
  url.searchParams.set("X-Amz-Expires", String(segundos));
  url.searchParams.set("response-content-disposition", `attachment; filename="${nomeArquivo}"`);
  url.searchParams.set("response-content-type", "application/octet-stream");
  const assinado = await cliente.sign(url.toString(), { method: "GET", aws: { signQuery: true } });
  return assinado.url;
}

/** Tamanho do arquivo no R2 (null se não existe). */
export async function tamanhoObjeto(chave: string): Promise<number | null> {
  const { cliente, base } = exigir();
  const r = await cliente.fetch(urlObjeto(base, chave), { method: "HEAD" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`R2 respondeu ${r.status} ao conferir o arquivo.`);
  return Number(r.headers.get("content-length") ?? "0");
}

/**
 * Lê o arquivo do R2 em partes e calcula o SHA-256 (hex) e os primeiros bytes
 * (para conferir o formato). Não guarda o arquivo na memória.
 */
export async function lerSha256(chave: string): Promise<{ sha256: string; inicio: Uint8Array; bytes: number }> {
  const { cliente, base } = exigir();
  const r = await cliente.fetch(urlObjeto(base, chave), { method: "GET" });
  if (!r.ok || !r.body) throw new Error(`R2 respondeu ${r.status} ao ler o arquivo.`);
  const hash = createHash("sha256");
  const inicio = new Uint8Array(8);
  let lidos = 0;
  const leitor = r.body.getReader();
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    if (lidos < 8) inicio.set(value.subarray(0, 8 - lidos), lidos);
    lidos += value.length;
    hash.update(value);
  }
  return { sha256: hash.digest("hex"), inicio, bytes: lidos };
}

/**
 * "Fonte" para o leitor de arquivos: lê só os trechos pedidos (Range),
 * sem baixar o arquivo inteiro.
 */
export function fonteR2(chave: string, tamanho: number) {
  const { cliente, base } = exigir();
  return {
    tamanho,
    ler: async (inicio: number, fim: number) => {
      if (fim <= inicio) return new Uint8Array(0);
      const r = await cliente.fetch(urlObjeto(base, chave), {
        method: "GET",
        headers: { Range: `bytes=${inicio}-${fim - 1}` },
      });
      if (r.status !== 206 && r.status !== 200) throw new Error(`R2 respondeu ${r.status} ao ler o arquivo.`);
      const b = new Uint8Array(await r.arrayBuffer());
      return r.status === 200 ? b.subarray(inicio, fim) : b;
    },
  };
}

/** Cópia feita dentro do próprio R2 (o arquivo não passa pelo servidor). */
export async function copiarObjeto(origem: string, destino: string) {
  const { cliente, base } = exigir();
  const bucket = process.env.R2_BUCKET as string;
  const r = await cliente.fetch(urlObjeto(base, destino), {
    method: "PUT",
    headers: { "x-amz-copy-source": `/${bucket}/${origem.split("/").map(encodeURIComponent).join("/")}` },
  });
  if (!r.ok) throw new Error(`R2 respondeu ${r.status} ao copiar o arquivo.`);
}

export async function apagarObjeto(chave: string) {
  const { cliente, base } = exigir();
  const r = await cliente.fetch(urlObjeto(base, chave), { method: "DELETE" });
  if (!r.ok && r.status !== 404) throw new Error(`R2 respondeu ${r.status} ao apagar o arquivo.`);
}

/** URL assinada de leitura simples (GET), sem nome de arquivo (teste de conexão). */
export async function urlLeitura(chave: string, segundos = 600) {
  const { cliente, base } = exigir();
  const url = new URL(urlObjeto(base, chave));
  url.searchParams.set("X-Amz-Expires", String(segundos));
  url.searchParams.set("response-cache-control", "no-store");
  const assinado = await cliente.sign(url.toString(), { method: "GET", aws: { signQuery: true } });
  return assinado.url;
}
