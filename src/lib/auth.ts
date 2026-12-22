import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Administrador = {
  id: string;
  usuario: string;
  nome: string;
};

/**
 * Garante que quem está no painel é administrador e passou pela verificação
 * em duas etapas (AAL2). Senão, volta para /login.
 * Chame em toda página, Server Action e Route Handler do painel.
 *
 * Prompt 17: `getClaims()` confere a assinatura do token aqui mesmo (chave ES256 do projeto,
 * sem ida ao servidor de login) e o perfil vem junto com a configuração, em paralelo.
 * O RLS continua valendo em todas as consultas.
 */
export const exigirAdmin = cache(async (): Promise<Administrador> => {
  const supabase = await criarClienteServidor();

  const { data: c } = await supabase.auth.getClaims();
  const id = c?.claims?.sub;
  if (!id) redirect("/login");

  // Verificação em duas etapas: obrigatória, a não ser que o admin desligue em Configurações.
  // O nível (aal) vem do próprio token, já conferido pela assinatura acima.
  const [{ data: cfg2fa }, { data: perfil }] = await Promise.all([
    supabase.from("config_app").select("valor").eq("chave", "admin_2fa").maybeSingle(),
    supabase.from("perfis").select("id, usuario, nome, papel").eq("id", id).maybeSingle(),
  ]);
  if (cfg2fa?.valor !== "false" && c?.claims?.aal !== "aal2") redirect("/login");
  if (!perfil || perfil.papel !== "admin") redirect("/login?erro=restrito");

  return { id: perfil.id, usuario: perfil.usuario, nome: perfil.nome };
});
