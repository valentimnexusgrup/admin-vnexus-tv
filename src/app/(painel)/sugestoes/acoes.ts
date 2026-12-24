"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Resultado } from "../acoes";

export async function marcarSugestao(id: string, lida: boolean): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { error } = await sb.rpc("admin_marcar_sugestao", { p_id: id, p_lida: lida });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout"); // o contador do menu fica no layout
  return { ok: true, mensagem: lida ? "Marcada como lida" : "Marcada como não lida" };
}
