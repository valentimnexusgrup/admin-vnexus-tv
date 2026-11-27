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
 */
export const exigirAdmin = cache(async (): Promise<Administrador> => {
  const supabase = await criarClienteServidor();

  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/login");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect("/login");

  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, usuario, nome, papel")
    .eq("id", u.user.id)
    .maybeSingle();
  if (!perfil || perfil.papel !== "admin") redirect("/login?erro=restrito");

  return { id: perfil.id, usuario: perfil.usuario, nome: perfil.nome };
});
