"use server";

import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Falha } from "@/lib/falhas";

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
