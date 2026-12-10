/**
 * Leitor de .apk: versão, build, pacote e minSdk do AndroidManifest.xml
 * (XML binário do Android) e a impressão digital SHA-256 do certificado de
 * assinatura, nos esquemas v3.1/v3/v2 (bloco de assinatura antes do diretório
 * central) com o v1 (META-INF/*.RSA|DSA|EC) como reserva.
 *
 * O resultado é o mesmo do `apksigner verify --print-certs`
 * ("certificate SHA-256 digest") e do `aapt2 dump badging`.
 */
import { abrirZip, ErroLeitura, extrair, sha256Hex, u16, u32, type Fonte, type Zip } from "./zip";

export type InfoApk = {
  versao: string | null;
  build: number | null;
  pacote: string | null;
  minSdk: number | null;
  assinatura: string | null;
  esquema: "v3.1" | "v3" | "v2" | "v1" | null;
};

/* ------------------------------------------------------------------ */
/* AndroidManifest.xml binário                                          */
/* ------------------------------------------------------------------ */
const ID_VERSION_CODE = 0x0101021b;
const ID_VERSION_NAME = 0x0101021c;
const ID_MIN_SDK = 0x0101020c;

type Valor = { texto: string | null; numero: number | null };

function lerStrings(b: Uint8Array, ini: number): string[] {
  const cabTam = u16(b, ini + 2);
  const qtd = u32(b, ini + 8);
  const flags = u32(b, ini + 16);
  const inicioStrings = u32(b, ini + 20);
  const utf8 = (flags & 0x100) !== 0;
  const dec8 = new TextDecoder("utf-8");
  const dec16 = new TextDecoder("utf-16le");
  const lista: string[] = [];
  for (let i = 0; i < qtd; i++) {
    let p = ini + inicioStrings + u32(b, ini + cabTam + i * 4);
    if (utf8) {
      // tamanho em caracteres (1 ou 2 bytes), depois em bytes (1 ou 2 bytes)
      p += b[p] & 0x80 ? 2 : 1;
      let n = b[p];
      if (n & 0x80) {
        n = ((n & 0x7f) << 8) | b[p + 1];
        p += 2;
      } else p += 1;
      lista.push(dec8.decode(b.subarray(p, p + n)));
    } else {
      let n = u16(b, p);
      if (n & 0x8000) {
        n = ((n & 0x7fff) << 16) | u16(b, p + 2);
        p += 4;
      } else p += 2;
      lista.push(dec16.decode(b.subarray(p, p + n * 2)));
    }
  }
  return lista;
}

export function lerManifesto(b: Uint8Array) {
  if (b.length < 8 || u16(b, 0) !== 0x0003) throw new ErroLeitura("O AndroidManifest.xml não está no formato binário do Android.");
  let strings: string[] = [];
  let ids: number[] = [];
  const res: { pacote: string | null; versionCode: Valor | null; versionName: Valor | null; minSdk: Valor | null } = {
    pacote: null,
    versionCode: null,
    versionName: null,
    minSdk: null,
  };
  let p = u16(b, 2);
  const fim = Math.min(b.length, u32(b, 4));
  while (p + 8 <= fim) {
    const tipo = u16(b, p);
    const cabTam = u16(b, p + 2);
    const tam = u32(b, p + 4);
    if (tam < 8 || p + tam > fim) break;
    if (tipo === 0x0001) strings = lerStrings(b, p);
    else if (tipo === 0x0180) {
      ids = [];
      for (let o = p + cabTam; o + 4 <= p + tam; o += 4) ids.push(u32(b, o));
    } else if (tipo === 0x0102) {
      const ext = p + cabTam;
      const nomeEl = strings[u32(b, ext + 4)] ?? "";
      const inicioAttr = u16(b, ext + 8);
      const tamAttr = u16(b, ext + 10);
      const qtdAttr = u16(b, ext + 12);
      if (nomeEl === "manifest" || nomeEl === "uses-sdk") {
        for (let a = 0; a < qtdAttr; a++) {
          const o = ext + inicioAttr + a * tamAttr;
          const idxNome = u32(b, o + 4);
          const nome = strings[idxNome] ?? "";
          const id = ids[idxNome] ?? 0;
          const bruto = u32(b, o + 8);
          const tipoDado = b[o + 15];
          const dado = u32(b, o + 16);
          const valor: Valor = {
            texto: tipoDado === 0x03 ? (strings[dado] ?? null) : bruto !== 0xffffffff ? (strings[bruto] ?? null) : null,
            numero: tipoDado === 0x10 || tipoDado === 0x11 ? dado | 0 : null,
          };
          if (nomeEl === "manifest") {
            if (nome === "package" && id === 0) res.pacote = valor.texto;
            else if (id === ID_VERSION_CODE || (id === 0 && nome === "versionCode")) res.versionCode = valor;
            else if (id === ID_VERSION_NAME || (id === 0 && nome === "versionName")) res.versionName = valor;
          } else if (id === ID_MIN_SDK || (id === 0 && nome === "minSdkVersion")) res.minSdk = valor;
        }
      }
    }
    p += tam;
  }
  const num = (v: Valor | null) => v?.numero ?? (v?.texto && /^\d+$/.test(v.texto) ? Number(v.texto) : null);
  return {
    pacote: res.pacote,
    build: num(res.versionCode),
    versao: res.versionName?.texto ?? null,
    minSdk: num(res.minSdk),
  };
}

/* ------------------------------------------------------------------ */
/* Assinatura v2 / v3 / v3.1 (APK Signing Block)                        */
/* ------------------------------------------------------------------ */
const MAGICA = "APK Sig Block 42";
const IDS: [number, InfoApk["esquema"]][] = [
  [0x1b93ad61, "v3.1"],
  [0xf05368c0, "v3"],
  [0x7109871a, "v2"],
];
const MAX_BLOCO = 32 * 1024 * 1024;

/** Lê um item "com tamanho na frente" (uint32 LE) a partir de p. */
function prefixado(b: Uint8Array, p: number): [Uint8Array, number] {
  if (p + 4 > b.length) throw new ErroLeitura("Bloco de assinatura corrompido.");
  const n = u32(b, p);
  if (p + 4 + n > b.length) throw new ErroLeitura("Bloco de assinatura corrompido.");
  return [b.subarray(p + 4, p + 4 + n), p + 4 + n];
}

/** Certificado (DER) do primeiro assinante de um valor v2/v3. */
function certificadoDoEsquema(valor: Uint8Array): Uint8Array | null {
  const [assinantes] = prefixado(valor, 0);
  if (!assinantes.length) return null;
  const [assinante] = prefixado(assinantes, 0);
  const [dadosAssinados] = prefixado(assinante, 0);
  const [, depoisDigests] = prefixado(dadosAssinados, 0);
  const [certs] = prefixado(dadosAssinados, depoisDigests);
  if (!certs.length) return null;
  const [cert] = prefixado(certs, 0);
  return cert;
}

async function assinaturaDoBloco(zip: Zip): Promise<{ cert: Uint8Array; esquema: InfoApk["esquema"] } | null> {
  const fimBloco = zip.inicioDiretorio;
  if (fimBloco < 32) return null;
  const rodape = await zip.fonte.ler(fimBloco - 24, fimBloco);
  if (new TextDecoder().decode(rodape.subarray(8)) !== MAGICA) return null;
  const tam = u32(rodape, 0) + u32(rodape, 4) * 2 ** 32;
  if (tam < 24 || tam > MAX_BLOCO || tam + 8 > fimBloco) throw new ErroLeitura("Bloco de assinatura corrompido.");
  const bloco = await zip.fonte.ler(fimBloco - tam - 8, fimBloco);
  const pares = new Map<number, Uint8Array>();
  let p = 8;
  const fimPares = bloco.length - 24;
  while (p + 12 <= fimPares) {
    const n = u32(bloco, p) + u32(bloco, p + 4) * 2 ** 32;
    if (n < 4 || p + 8 + n > fimPares) throw new ErroLeitura("Bloco de assinatura corrompido.");
    pares.set(u32(bloco, p + 8), bloco.subarray(p + 12, p + 8 + n));
    p += 8 + n;
  }
  for (const [id, esquema] of IDS) {
    const valor = pares.get(id);
    if (valor) {
      const cert = certificadoDoEsquema(valor);
      if (cert) return { cert, esquema };
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Assinatura v1 (PKCS#7 em META-INF), só como reserva                  */
/* ------------------------------------------------------------------ */
type Tlv = { tag: number; inicio: number; conteudo: number; fim: number };

function tlv(b: Uint8Array, p: number): Tlv {
  const tag = b[p];
  let n = b[p + 1];
  let c = p + 2;
  if (n & 0x80) {
    const k = n & 0x7f;
    if (k < 1 || k > 4) throw new ErroLeitura("Certificado v1 inválido.");
    n = 0;
    for (let i = 0; i < k; i++) n = n * 256 + b[c + i];
    c += k;
  }
  if (c + n > b.length) throw new ErroLeitura("Certificado v1 inválido.");
  return { tag, inicio: p, conteudo: c, fim: c + n };
}

function filhos(b: Uint8Array, t: Tlv): Tlv[] {
  const r: Tlv[] = [];
  for (let p = t.conteudo; p < t.fim; ) {
    const f = tlv(b, p);
    r.push(f);
    p = f.fim;
  }
  return r;
}

/** Primeiro certificado de um ContentInfo PKCS#7 SignedData. */
export function certificadoPkcs7(b: Uint8Array): Uint8Array | null {
  const ci = tlv(b, 0);
  const [, explicito] = filhos(b, ci);
  if (!explicito || explicito.tag !== 0xa0) return null;
  const [sd] = filhos(b, explicito);
  const partes = filhos(b, sd);
  const certs = partes.find((x) => x.tag === 0xa0);
  if (!certs) return null;
  const [primeiro] = filhos(b, certs);
  return primeiro ? b.subarray(primeiro.inicio, primeiro.fim) : null;
}

async function assinaturaV1(zip: Zip): Promise<Uint8Array | null> {
  const nome = [...zip.entradas.keys()].find((n) => /^META-INF\/[^/]+\.(RSA|DSA|EC)$/i.test(n));
  if (!nome) return null;
  const dados = await extrair(zip, nome, 1024 * 1024);
  return dados ? certificadoPkcs7(dados) : null;
}

/* ------------------------------------------------------------------ */
export async function lerApk(fonte: Fonte): Promise<InfoApk> {
  const zip = await abrirZip(fonte);
  const manifesto = await extrair(zip, "AndroidManifest.xml");
  if (!manifesto) throw new ErroLeitura("O arquivo não é um APK válido (não tem AndroidManifest.xml).");
  const m = lerManifesto(manifesto);

  let assinatura: string | null = null;
  let esquema: InfoApk["esquema"] = null;
  const bloco = await assinaturaDoBloco(zip);
  if (bloco) {
    assinatura = await sha256Hex(bloco.cert);
    esquema = bloco.esquema;
  } else {
    const cert = await assinaturaV1(zip);
    if (cert) {
      assinatura = await sha256Hex(cert);
      esquema = "v1";
    }
  }
  return { ...m, assinatura, esquema };
}
