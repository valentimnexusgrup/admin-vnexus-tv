"use server";

import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Falha } from "@/lib/falhas";
import type { ResumoConexao } from "@/lib/conexao";

/** Falhas dos últimos 15 dias de um cliente (ficha da gaveta). Só admin. */
export async function carregarFalhasUsuario(usuarioId: string): Promise<Falha[] | null> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb.rpc("admin_falhas_do_usuario", { p_usuario_id: usuarioId });
  if (error) {
    console.error("[falhas] ficha:", error.message);
    return null;
  }
  return (data ?? []) as Falha[];
}

/** Medições de conexão (90 dias) e indícios de conexão nas falhas (15 dias). Só admin. */
export async function carregarConexaoUsuario(usuarioId: string): Promise<ResumoConexao | null> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data, error } = await sb.rpc("admin_conexao_usuario", { p_usuario_id: usuarioId });
  if (error) {
    console.error("[conexao] ficha:", error.message);
    return null;
  }
  return data as unknown as ResumoConexao;
}
