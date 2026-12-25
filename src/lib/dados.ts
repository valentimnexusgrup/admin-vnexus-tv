import "server-only";
import { cache } from "react";
import { criarClienteServidor } from "@/lib/supabase/server";
import { exigirAdmin } from "@/lib/auth";

export type UsuarioPainel = {
  id: string;
  usuario: string;
  nome: string;
  whatsapp: string;
  status: string;
  papel: string;
  criado_em: string;
  aprovado_em: string | null;
  plano_id: string | null;
  plano_nome: string | null;
  telas_simultaneas: number | null;
  vencimento: string | null;
  status_mensalidade: string | null;
  aparelhos_ativos: number;
  tem_lista_admin: boolean;
};

export type Plano = {
  id: string;
  nome: string;
  preco: number;
  dias: number;
  telas_simultaneas: number;
  ativo: boolean;
};

export type Config = Record<string, string>;

/** Todos os perfis (menos admins) com mensalidade calculada. Só admin enxerga (RLS). */
export const carregarUsuarios = cache(async (): Promise<UsuarioPainel[]> => {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb
    .from("painel_usuarios")
    .select(
      "id, usuario, nome, whatsapp, status, papel, criado_em, aprovado_em, plano_id, plano_nome, telas_simultaneas, vencimento, status_mensalidade, aparelhos_ativos, tem_lista_admin",
    )
    .neq("papel", "admin")
    .order("criado_em", { ascending: false });
  if (error) throw new Error("Não foi possível carregar os usuários: " + error.message);
  return (data ?? []).map((u) => ({
    ...u,
    id: u.id!,
    usuario: u.usuario ?? "",
    nome: u.nome ?? "",
    whatsapp: u.whatsapp ?? "",
    status: u.status ?? "pendente",
    papel: u.papel ?? "usuario",
    criado_em: u.criado_em ?? "",
    aparelhos_ativos: Number(u.aparelhos_ativos ?? 0),
    tem_lista_admin: !!u.tem_lista_admin,
  })) as UsuarioPainel[];
});

/**
 * Contas de administrador (prompt 22). Separadas de `carregarUsuarios` de propósito: elas só
 * aparecem na tabela de Usuários e no envio de lista, nunca nos números, Mensalidades ou Avisos.
 */
export const carregarAdmins = cache(async () => {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb
    .from("painel_usuarios")
    .select("id, usuario, nome, whatsapp, aparelhos_ativos")
    .eq("papel", "admin")
    .order("criado_em");
  if (error) throw new Error("Não foi possível carregar os administradores: " + error.message);
  return (data ?? []).map((u) => ({
    id: u.id!,
    usuario: u.usuario ?? "",
    nome: u.nome ?? "",
    whatsapp: u.whatsapp ?? "",
    aparelhos_ativos: Number(u.aparelhos_ativos ?? 0),
  }));
});

/** Planos ordenados por duração (Mensal, Trimestral, Anual…). */
export const carregarPlanos = cache(async (): Promise<Plano[]> => {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb
    .from("planos")
    .select("id, nome, preco, dias, telas_simultaneas, ativo")
    .order("dias")
    .order("criado_em");
  if (error) throw new Error("Não foi possível carregar os planos: " + error.message);
  return (data ?? []).map((p) => ({ ...p, preco: Number(p.preco) }));
});

export const carregarConfig = cache(async (): Promise<Config> => {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data } = await sb.from("config_app").select("chave, valor");
  return Object.fromEntries((data ?? []).map((l) => [l.chave, l.valor]));
});

/** Sugestões do app ainda não lidas (contador do menu, prompt 20). */
export const contarSugestoesNaoLidas = cache(async (): Promise<number> => {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { count } = await sb.from("sugestoes").select("id", { count: "exact", head: true }).is("lida_em", null);
  return count ?? 0;
});

export function cfgInt(cfg: Config, chave: string, padrao: number): number {
  const n = parseInt(cfg[chave] ?? "", 10);
  return Number.isFinite(n) ? n : padrao;
}

/** Usuários liberados (a lista "Usuários" do protótipo): ativos e bloqueados. */
export function liberados(lista: UsuarioPainel[]) {
  return lista.filter((u) => u.status === "ativo" || u.status === "bloqueado");
}
