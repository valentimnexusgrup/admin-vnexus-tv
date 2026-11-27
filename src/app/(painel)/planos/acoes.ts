"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Resultado } from "../acoes";

export async function salvarPlano(dados: {
  id?: string;
  nome: string;
  preco: number;
  dias: number;
  telas: number;
}): Promise<Resultado> {
  await exigirAdmin();
  const nome = dados.nome.trim();
  if (!nome) return { ok: false, erro: "Informe o nome do plano." };
  if (!(dados.preco >= 0)) return { ok: false, erro: "Preço inválido." };
  if (!Number.isInteger(dados.dias) || dados.dias < 1) return { ok: false, erro: "Dias: número inteiro maior que zero." };
  if (!Number.isInteger(dados.telas) || dados.telas < 1) return { ok: false, erro: "Telas: número inteiro maior que zero." };

  const sb = await criarClienteServidor();
  const linha = { nome, preco: dados.preco, dias: dados.dias, telas_simultaneas: dados.telas };
  const { error } = dados.id
    ? await sb.from("planos").update(linha).eq("id", dados.id)
    : await sb.from("planos").insert({ ...linha, ativo: true });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: dados.id ? `Plano ${nome} salvo` : `Plano ${nome} criado` };
}

export async function alternarPlano(id: string, ativo: boolean): Promise<Resultado> {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const { error } = await sb.from("planos").update({ ativo }).eq("id", id);
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "" };
}
