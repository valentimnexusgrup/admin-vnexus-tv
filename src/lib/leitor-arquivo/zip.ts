/**
 * Leitura de ZIP por partes (o arquivo nunca é lido inteiro na memória).
 * Funciona no navegador (File.slice) e no servidor (pedidos com Range ao R2):
 * quem chama só precisa entregar uma Fonte.
 */

export type Fonte = {
  tamanho: number;
  /** Bytes de [inicio, fim) do arquivo. */
  ler(inicio: number, fim: number): Promise<Uint8Array>;
};

export class ErroLeitura extends Error {}

/** Mensagem de "não é ZIP"; o leitor do formato troca por "não é um .apk válido". */
export const NAO_ZIP = "O arquivo não é um pacote válido.";

export type EntradaZip = {
  nome: string;
  metodo: number;
  comprimido: number;
  original: number;
  offsetLocal: number;
};

export type Zip = {
  fonte: Fonte;
  entradas: Map<string, EntradaZip>;
  /** Onde começa o diretório central (o bloco de assinatura v2/v3 fica logo antes). */
  inicioDiretorio: number;
};

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

export { u16, u32 };

const MAX_EOCD = 22 + 0xffff;

export async function abrirZip(fonte: Fonte): Promise<Zip> {
  if (fonte.tamanho < 22) throw new ErroLeitura(NAO_ZIP);
  const inicioCauda = Math.max(0, fonte.tamanho - MAX_EOCD);
  const cauda = await fonte.ler(inicioCauda, fonte.tamanho);
  let eocd = -1;
  for (let i = cauda.length - 22; i >= 0; i--) {
    if (cauda[i] === 0x50 && cauda[i + 1] === 0x4b && cauda[i + 2] === 0x05 && cauda[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ErroLeitura(NAO_ZIP);
  const total = u16(cauda, eocd + 10);
  const tamDir = u32(cauda, eocd + 12);
  const inicioDir = u32(cauda, eocd + 16);
  if (total === 0xffff || tamDir === 0xffffffff || inicioDir === 0xffffffff)
    throw new ErroLeitura("Pacote ZIP64 não suportado.");
  if (inicioDir + tamDir > inicioCauda + eocd) throw new ErroLeitura("O diretório do pacote está corrompido.");

  const dir =
    inicioDir >= inicioCauda
      ? cauda.subarray(inicioDir - inicioCauda, inicioDir - inicioCauda + tamDir)
      : await fonte.ler(inicioDir, inicioDir + tamDir);

  const entradas = new Map<string, EntradaZip>();
  const dec = new TextDecoder();
  let p = 0;
  for (let n = 0; n < total; n++) {
    if (p + 46 > dir.length || u32(dir, p) !== 0x02014b50) throw new ErroLeitura("O diretório do pacote está corrompido.");
    const metodo = u16(dir, p + 10);
    const comprimido = u32(dir, p + 20);
    const original = u32(dir, p + 24);
    const tamNome = u16(dir, p + 28);
    const tamExtra = u16(dir, p + 30);
    const tamComent = u16(dir, p + 32);
    const offsetLocal = u32(dir, p + 42);
    const nome = dec.decode(dir.subarray(p + 46, p + 46 + tamNome));
    entradas.set(nome, { nome, metodo, comprimido, original, offsetLocal });
    p += 46 + tamNome + tamExtra + tamComent;
  }
  return { fonte, entradas, inicioDiretorio: inicioDir };
}

async function inflar(dados: Uint8Array): Promise<Uint8Array> {
  const fluxo = new Blob([dados as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

/** Conteúdo de um arquivo de dentro do ZIP (até `limite` bytes descompactados). */
export async function extrair(zip: Zip, nome: string, limite = 8 * 1024 * 1024): Promise<Uint8Array | null> {
  const e = zip.entradas.get(nome);
  if (!e) return null;
  if (e.original > limite || e.comprimido > limite) throw new ErroLeitura(`O arquivo ${nome} dentro do pacote é grande demais.`);
  const cab = await zip.fonte.ler(e.offsetLocal, e.offsetLocal + 30);
  if (u32(cab, 0) !== 0x04034b50) throw new ErroLeitura("O pacote está corrompido.");
  const inicio = e.offsetLocal + 30 + u16(cab, 26) + u16(cab, 28);
  const dados = await zip.fonte.ler(inicio, inicio + e.comprimido);
  if (e.metodo === 0) return dados;
  if (e.metodo === 8) {
    try {
      return await inflar(dados);
    } catch {
      throw new ErroLeitura(`Não foi possível descompactar ${nome}.`);
    }
  }
  throw new ErroLeitura(`Compactação não suportada em ${nome}.`);
}

/** Fonte a partir de um File/Blob do navegador. */
export function fonteDeBlob(b: Blob): Fonte {
  return {
    tamanho: b.size,
    ler: async (i, f) => new Uint8Array(await b.slice(i, f).arrayBuffer()),
  };
}

export async function sha256Hex(dados: Uint8Array): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", dados as BufferSource);
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
