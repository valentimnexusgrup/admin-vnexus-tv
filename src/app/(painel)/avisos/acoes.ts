"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Resultado } from "../acoes";

export async function publicarAviso(dados: {
  titulo: string;
  mensagem: string;
  publico: "todos" | "vencendo" | "usuario";
  usuarioId: string;
  tipo: "info" | "urgente";
  enviarPush: boolean;
}): Promise<Resultado> {
  await exigirAdmin();
  const titulo = dados.titulo.trim();
  const mensagem = dados.mensagem.trim();
  if (!titulo || !mensagem) return { ok: false, erro: "Preencha o título e a mensagem." };
  if (dados.publico === "usuario" && !dados.usuarioId) return { ok: false, erro: "Escolha o usuário." };

  const sb = await criarClienteServidor();
  const { error } = await sb.from("avisos").insert({
    titulo,
    mensagem,
    publico: dados.publico,
    usuario_id: dados.publico === "usuario" ? dados.usuarioId : null,
    tipo: dados.tipo,
    enviar_push: dados.enviarPush,
  });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/avisos");
  return { ok: true, mensagem: "Aviso publicado no app" };
}
