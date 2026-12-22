/**
 * Medições de conexão (prompt 15, PAI-12; função nova, fora do protótipo).
 * Tradução dos códigos e o texto do "Copiar relatório". Sempre "indício", nunca "culpa".
 */
import { FUSO, NOME_PLATAFORMA, fmtD, hojeISO, somarDias } from "@/lib/formato";

export const NOME_RESULTADO: Record<string, string> = {
  boa_4k: "Boa para 4K",
  boa_hd: "Boa para HD",
  boa_sd: "Boa para qualidade padrão",
  instavel: "Instável, pode travar",
  ruim: "Ruim",
  sem_conexao: "Sem conexão",
  inconclusiva: "Teste inconclusivo",
};

/** Cores que o painel já tem (pílulas de status). */
export const CLASSE_RESULTADO: Record<string, string> = {
  boa_4k: "pill ativo",
  boa_hd: "pill ativo",
  boa_sd: "pill vencendo",
  instavel: "pill vencendo",
  ruim: "pill vencido",
  sem_conexao: "pill vencido",
  inconclusiva: "pill bloqueado",
};

export const NOME_REDE: Record<string, string> = {
  wifi: "Wi-Fi",
  cabo: "cabo",
  dados_moveis: "dados móveis",
  desconhecido: "rede não informada",
};

export const NOME_CAUSA: Record<string, string> = {
  conexao: "Indício: conexão",
  conta_ou_acesso: "Indício: conta ou acesso",
  lista_ou_servidor: "Indício: lista ou servidor",
  nao_identificada: "Indício: não identificado",
};
export const nomeCausa = (c: string | null | undefined) => (c ? (NOME_CAUSA[c] ?? c) : "Causa não informada");

export type Medicao = {
  id: string;
  medido_em: string;
  download_mbps: number;
  upload_mbps: number;
  latencia_ms: number;
  latencia_carga_ms: number | null;
  jitter_ms: number;
  requisicoes: number | null;
  falhas_requisicao: number;
  resultado: string;
  origem: string;
  tipo_rede: string | null;
  versao_app: string | null;
  plataforma: string | null;
  aparelho_nome: string | null;
  aparelho_plataforma: string | null;
};

export type ResumoConexao = {
  ultimas: Medicao[];
  total: number;
  instaveis_ou_ruins: number;
  primeira_em: string | null;
  falhas_conexao: number;
  ultima_falha_conexao: string | null;
};

/** 12,5 · 300 · 0,75 (até 2 casas, sem zeros sobrando). */
export const num = (v: number | null | undefined, casas = 2) =>
  v == null ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** "22/12/2026, 14:05" (fuso de Brasília). */
export function dataHora(ts: string) {
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
  return `${fmtD(ts)}, ${hora}`;
}

export const nomeRede = (r: string | null) => NOME_REDE[r ?? "desconhecido"] ?? "rede não informada";

export function nomeAparelho(m: Pick<Medicao, "aparelho_nome" | "aparelho_plataforma" | "plataforma">) {
  if (m.aparelho_nome) return m.aparelho_nome;
  const p = m.aparelho_plataforma ?? m.plataforma;
  return p ? `${NOME_PLATAFORMA[p] ?? p} (aparelho não identificado)` : "aparelho não identificado";
}

export const falhasTexto = (m: Pick<Medicao, "falhas_requisicao" | "requisicoes">) =>
  m.requisicoes != null ? `${m.falhas_requisicao} de ${m.requisicoes}` : String(m.falhas_requisicao);

/** "2 min 05 s" · "45 s" · "1,2 s" */
export function tempoParado(ms: number) {
  if (ms < 10_000) return `${num(ms / 1000, 1)} s`;
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
}

/** Linha de indícios da ficha. */
export function linhaIndicios(r: Pick<ResumoConexao, "falhas_conexao" | "ultima_falha_conexao">) {
  return r.falhas_conexao > 0
    ? `Indícios de problema de conexão: ${r.falhas_conexao} ${r.falhas_conexao === 1 ? "falha" : "falhas"} nos últimos 15 dias, a última em ${fmtD(r.ultima_falha_conexao)}.`
    : "Nenhuma falha com indício de conexão nos últimos 15 dias.";
}

/**
 * Texto do "Copiar relatório" (contrato PAI-12, item 7). Só números e códigos traduzidos:
 * nenhum endereço, usuário, senha, título de conteúdo ou dado da lista.
 */
export function textoRelatorio(nome: string, r: ResumoConexao, hoje = hojeISO()) {
  const u = r.ultimas[0];
  const ultimo = u
    ? `Último teste (${dataHora(u.medido_em)}, ${nomeAparelho(u)}, ${nomeRede(u.tipo_rede)}): download ${num(u.download_mbps)} Mbps, upload ${num(u.upload_mbps)} Mbps, latência ${num(u.latencia_ms)} ms` +
      (u.latencia_carga_ms != null ? ` (com uso: ${num(u.latencia_carga_ms)} ms)` : "") +
      `, variação ${num(u.jitter_ms, 1)} ms, falhas ${falhasTexto(u)}. Resultado: ${NOME_RESULTADO[u.resultado] ?? u.resultado}.`
    : "Último teste: nenhum teste de conexão nos últimos 90 dias.";
  return [
    `VNEXUS TV · Relatório de conexão · ${nome}`,
    `Período: ${fmtD(somarDias(hoje, -90))} a ${fmtD(hoje)}`,
    ultimo,
    `Testes no período: ${r.total} (${r.instaveis_ou_ruins} com resultado instável ou ruim).`,
    `Falhas de reprodução com indício de conexão: ${r.falhas_conexao} (últimos 15 dias).`,
    "Isto são indícios técnicos, não um diagnóstico.",
  ].join("\n");
}
