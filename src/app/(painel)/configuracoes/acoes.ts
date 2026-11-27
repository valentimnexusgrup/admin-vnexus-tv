"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { emailDoUsuario } from "@/lib/usuario";
import type { Resultado } from "../acoes";

/** Chaves que o painel pode alterar em config_app (o app lê todas). */
const PERMITIDAS = new Set([
  "whatsapp_suporte",
  "mensagem_aguardando",
  "dias_aviso_vencimento",
  "tolerancia_dias",
  "horas_offline",
  "telas_padrao",
  "manutencao",
  "versao_minima",
  "novos_cadastros",
  "avisar_admin_cadastro",
  "admin_2fa",
]);

function validar(chave: string, valor: string): string | null {
  if (!PERMITIDAS.has(chave)) return "Configuração desconhecida.";
  if (chave === "whatsapp_suporte" && !/^\d{10,13}$/.test(valor)) return "WhatsApp do suporte: só números, com DDD.";
  if (chave === "versao_minima" && !/^\d+\.\d+\.\d+$/.test(valor)) return "Versão mínima no formato 1.0.0.";
  if (["dias_aviso_vencimento", "tolerancia_dias", "horas_offline", "telas_padrao"].includes(chave) && !/^\d+$/.test(valor))
    return "Valor inválido.";
  if (["manutencao", "novos_cadastros", "avisar_admin_cadastro", "admin_2fa"].includes(chave) && !["true", "false"].includes(valor))
    return "Valor inválido.";
  return null;
}

/** Grava uma ou mais configurações. O app recebe na hora (tempo real em config_app). */
export async function salvarConfig(valores: Record<string, string>, mensagem: string): Promise<Resultado> {
  await exigirAdmin();
  const linhas = Object.entries(valores).map(([chave, v]) => ({ chave, valor: String(v).trim() }));
  for (const l of linhas) {
    const e = validar(l.chave, l.valor);
    if (e) return { ok: false, erro: e };
  }
  const sb = await criarClienteServidor();
  const { error } = await sb.from("config_app").upsert(linhas, { onConflict: "chave" });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensagem };
}

/** Convida outro administrador: cria a conta (usuário + senha) já com papel admin. */
export async function convidarAdmin(dados: { nome: string; usuario: string; senha: string }): Promise<Resultado> {
  await exigirAdmin();
  const usuario = dados.usuario.trim().toLowerCase().replace(/^@/, "");
  const nome = dados.nome.trim();
  if (!nome) return { ok: false, erro: "Informe o nome." };
  if (!/^[a-z0-9._]{3,24}$/.test(usuario))
    return { ok: false, erro: "Usuário: 3 a 24 caracteres (letras minúsculas, números, ponto ou _)." };
  if (dados.senha.length < 8) return { ok: false, erro: "A senha do administrador precisa ter pelo menos 8 caracteres." };

  const sb = await criarClienteServidor();
  const { data: livre } = await sb.rpc("usuario_disponivel", { p_usuario: usuario });
  if (!livre) return { ok: false, erro: `O usuário @${usuario} já existe.` };
  const admin = criarClienteAdmin();
  if (!admin) return { ok: false, erro: "Falta configurar a chave secreta do Supabase (SUPABASE_SECRET_KEY)." };

  const { data: criado, error } = await admin.auth.admin.createUser({
    email: emailDoUsuario(usuario),
    password: dados.senha,
    email_confirm: true,
    user_metadata: { usuario, nome, whatsapp: "" },
    app_metadata: { criado_pelo_painel: true },
  });
  if (error || !criado.user) return { ok: false, erro: error?.message || "Não foi possível criar a conta." };

  const { error: e2 } = await sb
    .from("perfis")
    .update({ papel: "admin", status: "ativo" })
    .eq("id", criado.user.id);
  if (e2) return { ok: false, erro: "Conta criada, mas não foi possível torná-la administradora: " + e2.message };
  revalidatePath("/configuracoes");
  return { ok: true, mensagem: `@${usuario} agora é administrador` };
}
