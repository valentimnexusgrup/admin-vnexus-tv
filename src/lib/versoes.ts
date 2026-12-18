/** Regras das versões do app usadas no painel e nas rotas públicas. */

export const PLATAFORMAS = ["android", "firetv", "webos", "tizen", "ios", "windows"] as const;
export type Plataforma = (typeof PLATAFORMAS)[number];

export function ehPlataforma(p: string): p is Plataforma {
  return (PLATAFORMAS as readonly string[]).includes(p);
}

/** Extensão de arquivo aceita por plataforma. */
export const EXTENSAO: Record<Plataforma, string> = {
  android: "apk",
  firetv: "apk",
  webos: "ipk",
  tizen: "wgt",
  ios: "ipa",
  windows: "exe",
};

export const TIPOS_FORMA = ["arquivo", "loja_oficial", "testflight", "app_web", "link_externo"] as const;
export type TipoForma = (typeof TIPOS_FORMA)[number];

export const NOME_FORMA: Record<string, string> = {
  arquivo: "Arquivo",
  loja_oficial: "Loja oficial",
  testflight: "TestFlight",
  app_web: "App web",
  link_externo: "Link externo",
};

export const MSG_SEM_VERSAO = "Nenhuma versão disponível no momento";

export const REGEX_VERSAO = /^\d+\.\d+\.\d+$/;

/** Tamanho legível: 12,4 MB. */
export function fmtTamanho(bytes: number | null | undefined) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/**
 * Confere o começo do arquivo: .apk, .ipa e .wgt são ZIP ("PK\x03\x04");
 * .ipk é um pacote "ar" ("!<arch>\n"); .exe é um executável do Windows ("MZ").
 */
export function formatoConfere(ext: string, inicio: Uint8Array) {
  if (ext === "exe") return inicio[0] === 0x4d && inicio[1] === 0x5a;
  const zip = inicio[0] === 0x50 && inicio[1] === 0x4b && inicio[2] === 0x03 && inicio[3] === 0x04;
  if (ext === "ipk") return new TextDecoder().decode(inicio) === "!<arch>\n";
  return zip;
}

/** Nome curto para os cartões do painel. */
export const NOME_CURTO: Record<Plataforma, string> = {
  android: "Android",
  firetv: "Fire TV",
  webos: "Smart TV LG",
  tizen: "Smart TV Samsung",
  ios: "iPhone / iPad",
  windows: "Windows",
};
