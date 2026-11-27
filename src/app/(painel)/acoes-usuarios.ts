"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { emailDoUsuario } from "@/lib/usuario";
import { fmtD, mascararServidor, NOME_TIPO_LISTA, NOME_PLATAFORMA } from "@/lib/formato";
import type { Resultado } from "./acoes";

export type Ficha = {
  id: string;
  usuario: string;
  nome: string;
  whatsapp: string;
  status: string;
  desde: string;
  observacoes: string;
  plano_nome: string | null;
  plano_preco: number | null;
  telas: number;
  vencimento: string | null;
  status_mensalidade: string | null;
  lista: { tipo: string; servidor: string; temLogin: boolean } | null;
  aparelhos: { id: string; nome: string; assistindo: boolean; ultimo_acesso: string }[];
  pagamentos: { id: string; pago_em: string; forma: string; valor: number }[];
};

const FORMA: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão" };
const JANELA_AO_VIVO_MS = 10 * 60 * 1000;

/** Dados da gaveta "ficha do usuário". Senhas e servidores nunca saem mascarados daqui. */
export async function carregarFicha(usuario: string): Promise<Ficha | null> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { data: u } = await sb
    .from("painel_usuarios")
    .select("id, usuario, nome, whatsapp, status, criado_em, aprovado_em, plano_id, plano_nome, telas_simultaneas, vencimento, status_mensalidade")
    .eq("usuario", usuario)
    .maybeSingle();
  if (!u?.id) return null;

  const [perfil, plano, lista, aps, pags, cfg] = await Promise.all([
    sb.from("perfis").select("observacoes").eq("id", u.id).maybeSingle(),
    u.plano_id ? sb.from("planos").select("preco").eq("id", u.plano_id).maybeSingle() : Promise.resolve({ data: null }),
    sb
      .from("listas")
      .select("tipo, url_servidor, login")
      .eq("usuario_id", u.id)
      .eq("origem", "admin")
      .eq("ativo", true)
      .order("atualizado_em", { ascending: false })
      .limit(1)
      .maybeSingle(),
    sb
      .from("aparelhos")
      .select("id, nome, plataforma, ultimo_acesso, assistindo_agora")
      .eq("usuario_id", u.id)
      .eq("ativo", true)
      .order("criado_em"),
    sb
      .from("pagamentos")
      .select("id, pago_em, forma, valor")
      .eq("usuario_id", u.id)
      .order("pago_em", { ascending: false })
      .limit(4),
    sb.from("config_app").select("valor").eq("chave", "telas_padrao").maybeSingle(),
  ]);

  const limiteAoVivo = Date.now() - JANELA_AO_VIVO_MS;
  return {
    id: u.id,
    usuario: u.usuario ?? "",
    nome: u.nome ?? "",
    whatsapp: u.whatsapp ?? "",
    status: u.status ?? "",
    desde: u.aprovado_em ?? u.criado_em ?? "",
    observacoes: perfil.data?.observacoes ?? "",
    plano_nome: u.plano_nome,
    plano_preco: plano.data ? Number(plano.data.preco) : null,
    telas: u.telas_simultaneas ?? (parseInt(cfg.data?.valor ?? "", 10) || 1),
    vencimento: u.vencimento,
    status_mensalidade: u.status_mensalidade,
    lista: lista.data
      ? {
          tipo: NOME_TIPO_LISTA[lista.data.tipo] ?? lista.data.tipo,
          servidor: mascararServidor(lista.data.url_servidor),
          temLogin: !!lista.data.login,
        }
      : null,
    aparelhos: (aps.data ?? []).map((a) => ({
      id: a.id,
      nome: `${a.nome} · ${NOME_PLATAFORMA[a.plataforma] ?? a.plataforma}`,
      assistindo: a.assistindo_agora && Date.parse(a.ultimo_acesso) >= limiteAoVivo,
      ultimo_acesso: a.ultimo_acesso,
    })),
    pagamentos: (pags.data ?? []).map((p) => ({
      id: p.id,
      pago_em: p.pago_em,
      forma: FORMA[p.forma] ?? p.forma,
      valor: Number(p.valor),
    })),
  };
}

async function usuarioDe(sb: Awaited<ReturnType<typeof criarClienteServidor>>, id: string) {
  const { data } = await sb.from("perfis").select("usuario, status").eq("id", id).maybeSingle();
  return data;
}

/** Bloquear / Desbloquear (o app reage na hora pelo tempo real). */
export async function alternarBloqueio(usuarioId: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const p = await usuarioDe(sb, usuarioId);
  if (!p) return { ok: false, erro: "Usuário não encontrado." };
  if (p.status === "bloqueado") {
    const { error } = await sb.rpc("admin_aprovar_usuario", { p_usuario_id: usuarioId });
    if (error) return { ok: false, erro: error.message };
    revalidatePath("/", "layout");
    return { ok: true, mensagem: `@${p.usuario} desbloqueado` };
  }
  const { error } = await sb.rpc("admin_bloquear_usuario", { p_usuario_id: usuarioId });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: `@${p.usuario} bloqueado: o app dele parou na hora` };
}

export async function desconectarAparelho(aparelhoId: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { error } = await sb.rpc("admin_desconectar_aparelho", { p_aparelho_id: aparelhoId });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Aparelho desconectado" };
}

export async function removerLista(usuarioId: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const p = await usuarioDe(sb, usuarioId);
  const { error } = await sb.rpc("admin_remover_lista", { p_usuario_id: usuarioId });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: `Lista removida do app de @${p?.usuario ?? ""}` };
}

export async function salvarAnotacoes(usuarioId: string, texto: string): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { error } = await sb
    .from("perfis")
    .update({ observacoes: texto.trim() || null })
    .eq("id", usuarioId);
  if (error) return { ok: false, erro: error.message };
  return { ok: true, mensagem: "" };
}

/**
 * Novo usuário criado pelo painel: conta com o mesmo login do app (usuário + senha),
 * já aprovada no plano escolhido. Precisa da SUPABASE_SECRET_KEY no servidor.
 */
export async function criarUsuario(dados: {
  nome: string;
  usuario: string;
  whatsapp: string;
  senha: string;
  planoId: string;
}): Promise<Resultado> {
  await exigirAdmin();
  const usuario = dados.usuario.trim().toLowerCase().replace(/^@/, "");
  const nome = dados.nome.trim();
  if (!nome) return { ok: false, erro: "Informe o nome." };
  if (!/^[a-z0-9._]{3,24}$/.test(usuario))
    return { ok: false, erro: "Usuário: 3 a 24 caracteres (letras minúsculas, números, ponto ou _)." };
  if (dados.senha.length < 6) return { ok: false, erro: "A senha precisa ter pelo menos 6 caracteres." };

  const sb = await criarClienteServidor();
  const { data: livre } = await sb.rpc("usuario_disponivel", { p_usuario: usuario });
  if (!livre) return { ok: false, erro: `O usuário @${usuario} já existe.` };

  const admin = criarClienteAdmin();
  if (!admin) return { ok: false, erro: "Falta configurar a chave secreta do Supabase (SUPABASE_SECRET_KEY)." };

  const { data: criado, error } = await admin.auth.admin.createUser({
    email: emailDoUsuario(usuario),
    password: dados.senha,
    email_confirm: true,
    user_metadata: { usuario, nome, whatsapp: dados.whatsapp.trim() },
    app_metadata: { criado_pelo_painel: true },
  });
  if (error || !criado.user) return { ok: false, erro: error?.message || "Não foi possível criar a conta." };

  const { error: e2 } = await sb.rpc("admin_aprovar_usuario", {
    p_usuario_id: criado.user.id,
    p_plano_id: dados.planoId,
  });
  if (e2) return { ok: false, erro: "Conta criada, mas não foi possível aprovar: " + e2.message };

  const { data: m } = await sb.from("mensalidades").select("vencimento").eq("usuario_id", criado.user.id).maybeSingle();
  revalidatePath("/", "layout");
  return { ok: true, mensagem: `@${usuario} liberado · vence em ${fmtD(m?.vencimento)}` };
}
