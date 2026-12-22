"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Resultado } from "../acoes";

const TIPOS = { "Xtream Codes": "xtream", "URL M3U": "m3u", "Portal MAC": "mac" } as const;
export type RotuloTipo = keyof typeof TIPOS;

/** Envia (ou troca) a lista do usuário. A senha vai direto para o banco e nunca volta ao navegador. */
export async function enviarLista(dados: {
  usuarioId: string;
  tipo: RotuloTipo;
  nome: string;
  servidor: string;
  login: string;
  senha: string;
  epg: string;
}): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data: perfil } = await sb.from("perfis").select("usuario").eq("id", dados.usuarioId).maybeSingle();
  if (!perfil) return { ok: false, erro: "Escolha o usuário." };
  const { error } = await sb.rpc("admin_definir_lista", {
    p_usuario_id: dados.usuarioId,
    p_nome: dados.nome,
    p_tipo: TIPOS[dados.tipo],
    p_url_servidor: dados.servidor,
    p_login: dados.login,
    p_senha: dados.senha,
    p_epg_url: dados.epg,
  });
  if (error) return { ok: false, erro: error.message };
  // Prompt 17: a lista não muda menu, contadores nem o modal de pagamento.
  revalidatePath("/listas");
  revalidatePath("/usuarios");
  return { ok: true, mensagem: `Lista enviada · já aparece no app de @${perfil.usuario}` };
}

/** "Atualizar": o app recebe o aviso em tempo real e recarrega a lista. */
export async function atualizarLista(usuarioId: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data: perfil } = await sb.from("perfis").select("usuario").eq("id", usuarioId).maybeSingle();
  const { error } = await sb.rpc("admin_atualizar_lista", { p_usuario_id: usuarioId });
  if (error) return { ok: false, erro: error.message };
  // Prompt 17: a lista não muda menu, contadores nem o modal de pagamento.
  revalidatePath("/listas");
  revalidatePath("/usuarios");
  return { ok: true, mensagem: `Lista de @${perfil?.usuario ?? ""} atualizada no app` };
}
