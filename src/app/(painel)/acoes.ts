"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { fmtD, SO_CLIENTE } from "@/lib/formato";

export type Resultado = { ok: true; mensagem: string } | { ok: false; erro: string };

function falha(e: { message?: string } | null | undefined, padrao: string): Resultado {
  return { ok: false, erro: e?.message || padrao };
}

/** Aprova um cadastro com o plano escolhido (vencimento = hoje + dias do plano). */
export async function aprovarCadastro(usuarioId: string, planoId: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data: perfil } = await sb.from("perfis").select("usuario, papel").eq("id", usuarioId).maybeSingle();
  if (!perfil) return { ok: false, erro: "Cadastro não encontrado." };
  if (perfil.papel === "admin") return { ok: false, erro: SO_CLIENTE + "." };
  const { error } = await sb.rpc("admin_aprovar_usuario", { p_usuario_id: usuarioId, p_plano_id: planoId });
  if (error) return falha(error, "Não foi possível aprovar.");
  const { data: m } = await sb.from("mensalidades").select("vencimento").eq("usuario_id", usuarioId).maybeSingle();
  revalidatePath("/", "layout");
  return { ok: true, mensagem: `@${perfil.usuario} liberado · vence em ${fmtD(m?.vencimento)}` };
}

/** Registra o pagamento (RPC no banco, numa transação). Se estava bloqueado, libera na hora. */
export async function registrarPagamento(
  usuarioId: string,
  planoId: string,
  forma: "pix" | "dinheiro" | "cartao",
): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const [{ data: plano }, { data: perfil }] = await Promise.all([
    sb.from("planos").select("preco").eq("id", planoId).maybeSingle(),
    sb.from("perfis").select("usuario, status, papel").eq("id", usuarioId).maybeSingle(),
  ]);
  if (perfil?.papel === "admin") return { ok: false, erro: SO_CLIENTE + "." };
  if (!plano || !perfil) return { ok: false, erro: "Usuário ou plano não encontrado." };

  const { data, error } = await sb.rpc("admin_registrar_pagamento", {
    p_usuario_id: usuarioId,
    p_valor: Number(plano.preco),
    p_forma: forma,
    p_plano_id: planoId,
  });
  if (error) return falha(error, "Não foi possível registrar o pagamento.");

  if (perfil.status === "bloqueado") {
    const { error: e2 } = await sb.rpc("admin_aprovar_usuario", { p_usuario_id: usuarioId });
    if (e2) return falha(e2, "Pagamento registrado, mas não foi possível desbloquear.");
  }

  revalidatePath("/", "layout");
  const venc = (data as { vencimento?: string } | null)?.vencimento;
  return { ok: true, mensagem: `Pagamento registrado · @${perfil.usuario} vence em ${fmtD(venc)}` };
}

/**
 * Recusa um cadastro APAGANDO a conta (Auth + perfil e tudo ligado a ele, em cascata).
 * Só para cadastros pendentes: qualquer outro status é recusado aqui no servidor.
 * A pessoa pode se cadastrar de novo com o mesmo nome de usuário.
 */
export async function recusarCadastro(usuarioId: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data: perfil } = await sb.from("perfis").select("usuario, status, papel").eq("id", usuarioId).maybeSingle();
  if (!perfil) return { ok: false, erro: "Cadastro não encontrado." };
  if (perfil.status !== "pendente" || perfil.papel !== "usuario")
    return { ok: false, erro: "Só cadastros pendentes podem ser recusados." };

  const admin = criarClienteAdmin();
  if (!admin) return { ok: false, erro: "Falta configurar a chave secreta do Supabase (SUPABASE_SECRET_KEY)." };
  const { error } = await admin.auth.admin.deleteUser(usuarioId);
  if (error) return falha(error, "Não foi possível recusar.");
  revalidatePath("/", "layout");
  return { ok: true, mensagem: `Cadastro de @${perfil.usuario} recusado` };
}
