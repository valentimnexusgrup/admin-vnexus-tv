/**
 * Um leitor por formato de arquivo. Usado no navegador (para preencher o modal)
 * e no servidor (a conferência que vale, lendo o arquivo do R2).
 *
 * - .apk (Android, Fire TV): implementado (assinatura obrigatória).
 * - .exe (Windows, instalador Inno Setup): implementado; sem assinatura por enquanto.
 * - .ipk (webOS: appinfo.json), .wgt (Tizen: config.xml) e .ipa (iOS: Info.plist,
 *   CFBundleShortVersionString/CFBundleVersion): ainda não; a versão é digitada.
 */
import { lerApk } from "./apk";
import { lerExe, NAO_PE } from "./exe";
import { ErroLeitura, NAO_ZIP, type Fonte } from "./zip";

export { ErroLeitura, fonteDeBlob, type Fonte } from "./zip";

export type InfoArquivo = {
  versao: string;
  build: number;
  pacote: string;
  minSdk: number | null;
  /** SHA-256 do certificado. Obrigatória no .apk; null no .exe (instalador ainda sem assinatura). */
  assinatura: string | null;
  esquema: string | null;
};

type Leitor = (fonte: Fonte) => Promise<InfoArquivo>;

const REGEX_VERSAO = /^\d+\.\d+\.\d+$/;

async function lerApkConferido(fonte: Fonte): Promise<InfoArquivo> {
  const i = await lerApk(fonte);
  if (!i.pacote) throw new ErroLeitura("O APK não informa o nome do pacote.");
  if (!i.versao) throw new ErroLeitura("O APK não tem versionName (a versão).");
  if (i.build == null || i.build < 1) throw new ErroLeitura("O APK não tem versionCode (o código do build).");
  if (!REGEX_VERSAO.test(i.versao))
    throw new ErroLeitura(`A versão deste APK é "${i.versao}". Ela precisa ter o formato número.número.número (ex.: 1.0.8).`);
  if (!i.assinatura || !i.esquema) throw new ErroLeitura("O APK não está assinado.");
  return { versao: i.versao, build: i.build, pacote: i.pacote, minSdk: i.minSdk, assinatura: i.assinatura, esquema: i.esquema };
}

/** Nome de produto que o instalador do Windows precisa ter (VersionInfoProductName). */
export const PRODUTO_WINDOWS = "VNEXUS TV";

async function lerExeConferido(fonte: Fonte): Promise<InfoArquivo> {
  const i = await lerExe(fonte);
  if (!REGEX_VERSAO.test(i.versao))
    throw new ErroLeitura(`A versão deste instalador é "${i.versao}". Ela precisa ter o formato número.número.número.build (ex.: 1.0.0.1).`);
  if (i.build < 1)
    throw new ErroLeitura(`A versão deste instalador é "${i.versao}.0": o 4º número (o build) não pode ser 0. No Inno Setup, use VersionInfoVersion=${i.versao}.1 ou maior.`);
  if (i.produto !== PRODUTO_WINDOWS)
    throw new ErroLeitura(
      `O nome do produto deste instalador é "${i.produto ?? "(vazio)"}". Ele precisa ser exatamente "${PRODUTO_WINDOWS}" (VersionInfoProductName no Inno Setup).`,
    );
  // Sem certificado ainda: assinatura null. Quando houver, conferir o Authenticode no lerExe.
  return { versao: i.versao, build: i.build, pacote: i.produto, minSdk: null, assinatura: null, esquema: null };
}

export const LEITORES: Record<string, Leitor | null> = {
  apk: lerApkConferido,
  exe: lerExeConferido,
  ipk: null,
  wgt: null,
  ipa: null,
};

export function temLeitor(ext: string) {
  return !!LEITORES[ext];
}

export const AVISO_SEM_LEITOR = "Leitura automática ainda não disponível para este formato. Confira a versão com cuidado.";

/** Lê o arquivo; erros de formato viram ErroLeitura com mensagem para o administrador. */
export async function lerArquivo(ext: string, fonte: Fonte): Promise<InfoArquivo> {
  const leitor = LEITORES[ext];
  if (!leitor) throw new ErroLeitura(AVISO_SEM_LEITOR);
  try {
    return await leitor(fonte);
  } catch (e) {
    if (e instanceof ErroLeitura && e.message !== NAO_ZIP && e.message !== NAO_PE) throw e;
    throw new ErroLeitura(`O arquivo não é um .${ext} válido.`);
  }
}

/** Impressão digital no formato do apksigner/keytool, em grupos: D3:4E:EE:… */
export function fmtDigital(hex: string) {
  return hex.toUpperCase().match(/.{2}/g)?.join(":") ?? hex;
}
