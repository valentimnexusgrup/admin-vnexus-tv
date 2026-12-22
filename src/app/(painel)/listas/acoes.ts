"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Resultado } from "../acoes";
import { ChaveAusente, CIFRA_VERSAO, cifrar, validarDados } from "@/lib/cifra-listas";

/** Nome do campo do formulário para cada campo do contrato (erro sem mostrar o valor). */
const CAMPO_FORM: Record<string, string> = {
  servidor: "Servidor / URL",
  url: "Servidor / URL",
  portal: "Servidor / URL",
  usuario: "Login da lista",
  mac: "Login da lista",
  senha: "Senha da lista",
  epg: "EPG",
};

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
  // Prompt 17: grava as duas formas na mesma linha (texto aberto para a 1.0.10 e a cifrada).
  const tipo = TIPOS[dados.tipo];
  const campos =
    tipo === "xtream"
      ? { servidor: dados.servidor, usuario: dados.login, senha: dados.senha, epg: dados.epg }
      : tipo === "m3u"
        ? { url: dados.servidor, epg: dados.epg }
        : { portal: dados.servidor, mac: dados.login, epg: dados.epg };
  const v = validarDados(tipo, campos);
  if (!v.ok) return { ok: false, erro: `Confira o campo "${CAMPO_FORM[v.campo] ?? v.campo}".` };
  let cifrado: string | null = null;
  try {
    cifrado = cifrar(v.dados);
  } catch (e) {
    // Sem a chave, segue só com o texto aberto (a rota do app lê por ele na transição).
    if (!(e instanceof ChaveAusente)) throw e;
    console.error("[listas] LISTAS_CHAVE_V1 ausente: lista gravada sem a forma cifrada");
  }
  const { error } = await sb.rpc("admin_definir_lista", {
    p_usuario_id: dados.usuarioId,
    p_nome: dados.nome,
    p_tipo: tipo,
    p_url_servidor: dados.servidor,
    p_login: dados.login,
    p_senha: dados.senha,
    p_epg_url: dados.epg,
    p_credenciais_cifradas: cifrado ?? undefined,
    p_cifra_versao: cifrado ? CIFRA_VERSAO : undefined,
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
