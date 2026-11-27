/** Domínio do e-mail interno usado pelo app (lib/core/constants.dart do app). */
export const DOMINIO_EMAIL_INTERNO = "usuarios.vnexustv.app";

/**
 * O login é pelo nome de usuário, igual ao app: o Supabase Auth recebe
 * `<usuario>@usuarios.vnexustv.app`. Se já vier um e-mail, usa como está.
 */
export function emailDoUsuario(usuario: string): string {
  const u = usuario.trim().toLowerCase().replace(/^@/, "");
  return u.includes("@") ? u : `${u}@${DOMINIO_EMAIL_INTERNO}`;
}
