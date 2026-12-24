import type { NomeIcone } from "@/components/icones";

/** Itens do menu na ordem do protótipo (AMENU) com as rotas (AURL). */
export const MENU: { chave: string; rotulo: string; icone: NomeIcone; rota: string }[] = [
  { chave: "dash", rotulo: "Visão geral", icone: "grid", rota: "/" },
  // Função nova pedida pelo Eliel (09/12/2026); não existe no protótipo.
  // Posição no topo pedida pelo Eliel em 16/12/2026.
  { chave: "site", rotulo: "Site público", icone: "globe", rota: "/site" },
  { chave: "users", rotulo: "Usuários", icone: "user", rota: "/usuarios" },
  // Função nova pedida pelo Eliel (10/12/2026, pedido nº 3); não existe no protótipo.
  { chave: "falhas", rotulo: "Falhas de reprodução", icone: "live", rota: "/falhas" },
  // Função nova (prompt 20, PAI-09); não existe no protótipo.
  { chave: "sugestoes", rotulo: "Sugestões e problemas", icone: "mic", rota: "/sugestoes" },
  { chave: "pending", rotulo: "Cadastros pendentes", icone: "bell", rota: "/cadastros" },
  { chave: "payments", rotulo: "Mensalidades", icone: "refresh", rota: "/mensalidades" },
  { chave: "lists", rotulo: "Listas enviadas", icone: "list", rota: "/listas" },
  { chave: "notices", rotulo: "Avisos no app", icone: "info", rota: "/avisos" },
  { chave: "plans", rotulo: "Planos", icone: "hd", rota: "/planos" },
  { chave: "versions", rotulo: "Versões do app", icone: "phone", rota: "/versoes" },
  { chave: "config", rotulo: "Configurações do app", icone: "gear", rota: "/configuracoes" },
];

export function itemDaRota(pathname: string) {
  return MENU.find((m) => (m.rota === "/" ? pathname === "/" : pathname.startsWith(m.rota))) ?? MENU[0];
}
