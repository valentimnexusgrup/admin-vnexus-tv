/**
 * Leitor de .exe (instalador do Windows, Inno Setup): lê o recurso VS_VERSION_INFO
 * do executável (formato PE) por partes, sem carregar o arquivo inteiro.
 *
 * - versão = 3 primeiros números da FileVersion do VS_FIXEDFILEINFO (x.y.z);
 * - build  = 4º número da FileVersion;
 * - "pacote" = ProductName da tabela de textos (StringFileInfo).
 *
 * No Inno Setup isso vem de `VersionInfoVersion=<versão>.<build>` (ex.: 1.0.0.1)
 * e `VersionInfoProductName=VNEXUS TV`.
 *
 * Assinatura: o instalador ainda não é assinado (o Eliel decidiu não comprar o
 * certificado por enquanto). Quando houver certificado, conferir aqui a assinatura
 * Authenticode (diretório 4, "Certificate Table") e devolver a impressão digital.
 */
import { ErroLeitura, u16, u32, type Fonte } from "./zip";

export type InfoExe = { versao: string; build: number; produto: string | null };

/** Mensagem de "não é PE"; o índice troca por "não é um .exe válido". */
export const NAO_PE = "O arquivo não é um executável do Windows.";
export const SEM_VERSAO = "O instalador não tem informações de versão (VS_VERSION_INFO). No Inno Setup, preencha VersionInfoVersion e VersionInfoProductName.";

const RT_VERSION = 16;
const ASSINATURA_FIXA = 0xfeef04bd;
const MAX_CABECALHO = 64 * 1024;
const MAX_RECURSOS = 16 * 1024 * 1024;

type Secao = { va: number; tamVirtual: number; tamBruto: number; ptrBruto: number };

function deRva(secoes: Secao[], rva: number): number | null {
  for (const s of secoes) {
    const tam = Math.max(s.tamVirtual, s.tamBruto);
    if (rva >= s.va && rva < s.va + tam) return s.ptrBruto + (rva - s.va);
  }
  return null;
}

/** Lê o cabeçalho PE e devolve onde está o diretório de recursos no arquivo. */
async function localizarRecursos(fonte: Fonte) {
  if (fonte.tamanho < 64) throw new ErroLeitura(NAO_PE);
  const cab = await fonte.ler(0, Math.min(fonte.tamanho, MAX_CABECALHO));
  if (cab[0] !== 0x4d || cab[1] !== 0x5a) throw new ErroLeitura(NAO_PE); // "MZ"
  const pe = u32(cab, 0x3c);
  if (pe + 24 > cab.length || u32(cab, pe) !== 0x00004550) throw new ErroLeitura(NAO_PE); // "PE\0\0"
  const qtdSecoes = u16(cab, pe + 6);
  const tamOpcional = u16(cab, pe + 20);
  const opt = pe + 24;
  const magic = u16(cab, opt);
  if (magic !== 0x10b && magic !== 0x20b) throw new ErroLeitura(NAO_PE);
  const qtdDiretorios = u32(cab, opt + (magic === 0x10b ? 92 : 108));
  const diretorios = opt + (magic === 0x10b ? 96 : 112);
  const tabela = opt + tamOpcional;
  if (tabela + qtdSecoes * 40 > cab.length) throw new ErroLeitura(NAO_PE);
  const secoes: Secao[] = [];
  for (let i = 0; i < qtdSecoes; i++) {
    const s = tabela + i * 40;
    secoes.push({ tamVirtual: u32(cab, s + 8), va: u32(cab, s + 12), tamBruto: u32(cab, s + 16), ptrBruto: u32(cab, s + 20) });
  }
  if (qtdDiretorios < 3) return null;
  const rva = u32(cab, diretorios + 2 * 8);
  const tam = u32(cab, diretorios + 2 * 8 + 4);
  if (!rva || !tam) return null;
  const inicio = deRva(secoes, rva);
  if (inicio == null || inicio >= fonte.tamanho) return null;
  return { secoes, rva, inicio, tam: Math.min(tam, MAX_RECURSOS, fonte.tamanho - inicio) };
}

/** Procura o primeiro recurso RT_VERSION (tipo → nome → idioma) e devolve os bytes dele. */
async function lerRecursoVersao(fonte: Fonte): Promise<Uint8Array | null> {
  const loc = await localizarRecursos(fonte);
  if (!loc) return null;
  const r = await fonte.ler(loc.inicio, loc.inicio + loc.tam);
  const entradas = (dir: number) => {
    if (dir + 16 > r.length) return [];
    const n = u16(r, dir + 12) + u16(r, dir + 14);
    const lista: { id: number; alvo: number; sub: boolean }[] = [];
    for (let i = 0; i < n; i++) {
      const e = dir + 16 + i * 8;
      if (e + 8 > r.length) break;
      const nome = u32(r, e);
      const dado = u32(r, e + 4);
      lista.push({ id: nome & 0x80000000 ? -1 : nome, alvo: dado & 0x7fffffff, sub: (dado & 0x80000000) !== 0 });
    }
    return lista;
  };
  const tipo = entradas(0).find((e) => e.id === RT_VERSION && e.sub);
  if (!tipo) return null;
  const nome = entradas(tipo.alvo).find((e) => e.sub);
  if (!nome) return null;
  const idioma = entradas(nome.alvo)[0];
  if (!idioma || idioma.sub || idioma.alvo + 16 > r.length) return null;
  const rvaDado = u32(r, idioma.alvo);
  const tamDado = u32(r, idioma.alvo + 4);
  const off = deRva(loc.secoes, rvaDado);
  if (off == null || !tamDado || off + tamDado > fonte.tamanho) return null;
  return fonte.ler(off, off + Math.min(tamDado, 64 * 1024));
}

const alinhar = (n: number) => (n + 3) & ~3;
const dec16 = new TextDecoder("utf-16le");

/** Bloco do VS_VERSIONINFO: { wLength, wValueLength, wType, szKey, Padding, Value, Padding, Children }. */
type Bloco = { chave: string; valor: number; tamValor: number; tipo: number; filhos: number; fim: number };

function lerBloco(b: Uint8Array, ini: number, limite: number): Bloco | null {
  if (ini + 6 > limite) return null;
  const tam = u16(b, ini);
  if (tam < 6 || ini + tam > limite) return null;
  const tamValor = u16(b, ini + 2);
  const tipo = u16(b, ini + 4);
  let p = ini + 6;
  while (p + 1 < ini + tam && (b[p] || b[p + 1])) p += 2;
  const chave = dec16.decode(b.subarray(ini + 6, p));
  const valor = alinhar(p + 2);
  const bytesValor = tipo === 1 ? tamValor * 2 : tamValor;
  return { chave, valor, tamValor, tipo, filhos: alinhar(valor + bytesValor), fim: ini + tam };
}

function filhos(b: Uint8Array, pai: Bloco): Bloco[] {
  const lista: Bloco[] = [];
  let p = pai.filhos;
  while (p < pai.fim) {
    const f = lerBloco(b, p, pai.fim);
    if (!f) break;
    lista.push(f);
    p = alinhar(f.fim);
  }
  return lista;
}

function produtoDe(b: Uint8Array, raiz: Bloco): string | null {
  for (const sfi of filhos(b, raiz)) {
    if (sfi.chave !== "StringFileInfo") continue;
    for (const tabela of filhos(b, sfi)) {
      for (const s of filhos(b, tabela)) {
        if (s.chave !== "ProductName") continue;
        const bytes = s.tipo === 1 ? s.tamValor * 2 : s.tamValor;
        return dec16.decode(b.subarray(s.valor, s.valor + bytes)).replace(/\0+$/, "").trim();
      }
    }
  }
  return null;
}

export async function lerExe(fonte: Fonte): Promise<InfoExe> {
  const b = await lerRecursoVersao(fonte);
  if (!b) throw new ErroLeitura(SEM_VERSAO);
  const raiz = lerBloco(b, 0, b.length);
  if (!raiz || raiz.chave !== "VS_VERSION_INFO" || raiz.tamValor < 52 || u32(b, raiz.valor) !== ASSINATURA_FIXA)
    throw new ErroLeitura(SEM_VERSAO);
  const ms = u32(b, raiz.valor + 8);
  const ls = u32(b, raiz.valor + 12);
  const [a, c, d, build] = [ms >>> 16, ms & 0xffff, ls >>> 16, ls & 0xffff];
  return { versao: `${a}.${c}.${d}`, build, produto: produtoDe(b, raiz) };
}
