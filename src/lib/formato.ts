// Funções de formatação e regras de exibição copiadas do protótipo
// (fmtD, brl, uStatus, uav). Datas sempre no fuso de Brasília.

export const FUSO = "America/Sao_Paulo";
const DIA = 864e5;

/** Hoje no fuso de Brasília, como "AAAA-MM-DD". */
export function hojeISO(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
}

/** "AAAA-MM-DD" (ou timestamp) → data no fuso de Brasília "AAAA-MM-DD". */
export function diaISO(valor: string): string {
  return valor.length === 10 ? valor : hojeISO(new Date(valor));
}

/** Diferença em dias entre duas datas "AAAA-MM-DD" (b − a). */
export function difDias(a: string, b: string): number {
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / DIA);
}

export function somarDias(iso: string, dias: number): string {
  return new Date(Date.parse(iso + "T12:00:00Z") + dias * DIA).toISOString().slice(0, 10);
}

/** dd/mm/aaaa (fmtD do protótipo). */
export function fmtD(valor: string | null | undefined): string {
  if (!valor) return "—";
  const [a, m, d] = diaISO(valor).split("-");
  return `${d}/${m}/${a}`;
}

/** R$ 30,00 (brl do protótipo). */
export function brl(v: number): string {
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export type ChaveStatus = "ativo" | "vencendo" | "vencido" | "bloqueado";

export type BaseStatus = {
  status: string; // status do perfil
  vencimento: string | null;
  status_mensalidade: string | null; // calculado no servidor (com tolerância)
};

/**
 * uStatus() do protótipo: bloqueado → "Bloqueado"; vencido → "Vencido";
 * faltando até (dias de aviso + 4) → "Vence em X dias"; senão "Em dia".
 * A tolerância vem do servidor (status_mensalidade = 'vencida' só depois dela).
 */
export function uStatus(u: BaseStatus, diasAviso: number, hoje = hojeISO()): [ChaveStatus, string] {
  if (u.status === "bloqueado") return ["bloqueado", "Bloqueado"];
  if (!u.vencimento || u.status_mensalidade === "vencida") return ["vencido", "Vencido"];
  const d = difDias(hoje, u.vencimento);
  if (d < 0) return ["vencendo", "Venceu há " + -d + (d === -1 ? " dia" : " dias")]; // em tolerância
  if (d <= diasAviso + 4) return ["vencendo", "Vence em " + d + (d === 1 ? " dia" : " dias")];
  return ["ativo", "Em dia"];
}

/** Marca da conta de administrador, no lugar do status da mensalidade (prompt 22). */
export const ST_ADMIN: [ChaveStatus, string] = ["ativo", "Admin"];
/** Dica dos botões desligados e recusa do servidor para conta de administrador. */
export const SO_CLIENTE = "Não disponível para conta de administrador";

/** Cor do avatar gerada pelo nome de usuário (uav do protótipo). */
export function matiz(usuario: string): number {
  return [...usuario].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
}

export function iniciais(nome: string, usuario: string): string {
  const n = nome
    .split(" ")
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join("");
  return n || usuario.slice(0, 2).toUpperCase();
}

/** Link do WhatsApp com a mensagem do protótipo. */
export function linkWhatsApp(whatsapp: string): string {
  return (
    "https://wa.me/55" + whatsapp.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "") +
    "?text=" + encodeURIComponent("Olá! Aqui é da VNEXUS TV.")
  );
}

export const NOME_PLATAFORMA: Record<string, string> = {
  android_tv: "Android TV",
  celular: "Celular",
  tv_box: "TV Box",
  webos: "Smart TV LG",
  tizen: "Smart TV Samsung",
  fire_tv: "Fire TV",
  windows: "Computador",
  ios: "iPhone / iPad",
};

/** Instante (ISO) de `ms` milissegundos atrás. */
export function haMs(ms: number): string {
  return new Date(Date.now() - ms).toISOString();
}

/** Tipo da lista como aparece no painel (ltag do protótipo). */
export const NOME_TIPO_LISTA: Record<string, string> = { xtream: "Xtream", m3u: "M3U", mac: "Portal MAC" };

/** Servidor mascarado (ex.: http://••••••.com:8080). Nunca mostra o endereço real. */
export function mascararServidor(url: string): string {
  try {
    const u = new URL(url.includes("://") ? url : "http://" + url);
    const partes = u.hostname.split(".");
    const fim = partes.length > 1 ? "." + partes[partes.length - 1] : "";
    return `${u.protocol}//••••••${fim}${u.port ? ":" + u.port : ""}`;
  } catch {
    return "••••••";
  }
}

/** "hoje, 21:40" · "ontem, 21:40" · "25/11/2026, 21:40" (fuso de Brasília). */
export function quando(ts: string, hoje = hojeISO()): string {
  const dia = diaISO(ts);
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
  const d = difDias(dia, hoje);
  return (d === 0 ? "hoje" : d === 1 ? "ontem" : fmtD(dia)) + ", " + hora;
}
