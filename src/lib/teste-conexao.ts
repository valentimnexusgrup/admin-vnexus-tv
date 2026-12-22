import "server-only";
import { createClient } from "@supabase/supabase-js";
import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Teste de velocidade do app (prompt 15, PAI-12). Arquivo fixo de 10 MB no R2
 * para o download, envio direto ao R2 para o upload e /api/conexao/ping para a latência.
 * Nada disso passa o conteúdo pela Vercel nem guarda dado da lista ou IP.
 */
export const ARQUIVO_DOWNLOAD = "teste-conexao/10mb.bin";
export const BYTES_TESTE = 10485760;
export const PASTA_UPLOAD = "teste-upload/";
export const VALIDADE_SEGUNDOS = 600;
export const LIMITE_POR_HORA = 10;
export const JANELA_CONCLUIR_MIN = 30;
export const SEM_CACHE = { "Cache-Control": "no-store" };

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function resposta(status: number, corpo: unknown) {
  return Response.json(corpo, { status, headers: SEM_CACHE });
}

/** Confere o "Authorization: Bearer <token do Supabase>". Devolve o id da conta (com perfil) ou null. */
export async function contaDoToken(req: Request): Promise<string | null> {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "");
  if (!m) return null;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb.auth.getUser(m[1].trim());
  if (error || !data.user) return null;
  const adm = criarClienteAdmin();
  if (!adm) throw new Error("Chave secreta do Supabase ausente no servidor.");
  const { data: perfil } = await adm.from("perfis").select("id").eq("id", data.user.id).maybeSingle();
  return perfil ? data.user.id : null;
}
