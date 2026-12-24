import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { chaveDisponivel } from "@/lib/cifra-listas";

/**
 * Rotas do app para a lista da conta (prompt 17, contrato PAI-08 item 3).
 * Toda resposta é `no-store`; erro é só `{ erro }` (e `campo` em dados_invalidos).
 * O corpo do pedido nunca é registrado em log.
 */
export const SEM_CACHE = { "Cache-Control": "no-store" };
export const LIMITE_CORPO = 16 * 1024;

export function resposta(status: number, corpo: unknown) {
  return Response.json(corpo, { status, headers: SEM_CACHE });
}

/**
 * Confere o `Authorization: Bearer <token do Supabase>`.
 * O cliente devolvido age como o próprio usuário (RLS e `auth.uid()` dele).
 */
export async function loginDoToken(req: Request) {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "");
  if (!m) return resposta(401, { erro: "sem_login" });
  const token = m[1];
  const sb = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  try {
    const { data: c, error } = await sb.auth.getClaims(token);
    const uid = error ? undefined : c?.claims?.sub;
    if (uid) return { uid, sb };
  } catch {
    // token malformado
  }
  return resposta(401, { erro: "sem_login" });
}

export type Conta = { uid: string; adm: NonNullable<ReturnType<typeof criarClienteAdmin>> };

/**
 * Confere token, aparelho e acesso com o `verificar_acesso` do próprio usuário.
 * Devolve a conta ou a resposta de erro pronta.
 */
export async function contaComAcesso(req: Request): Promise<Conta | Response> {
  const adm = criarClienteAdmin();
  if (!adm || !chaveDisponivel()) return resposta(503, { erro: "indisponivel" });

  const login = await loginDoToken(req);
  if (login instanceof Response) return login;
  const { uid, sb } = login;

  const deviceId = (req.headers.get("x-device-id") ?? "").trim();
  if (!deviceId || deviceId.length > 200) return resposta(403, { erro: "aparelho_nao_registrado" });

  const { data: acesso, error } = await sb.rpc("verificar_acesso", { p_device_id: deviceId });
  if (error) {
    if (error.code === "PGRST301" || /jwt/i.test(error.message)) return resposta(401, { erro: "sem_login" });
    console.error("[app/lista] verificar_acesso:", error.code);
    return resposta(503, { erro: "indisponivel" });
  }
  const a = (acesso ?? {}) as Record<string, unknown>;
  if (a.autenticado !== true || a.perfil_encontrado !== true) return resposta(401, { erro: "sem_login" });
  if (a.papel !== "admin") {
    if (a.aparelho_registrado !== true || a.aparelho_ativo !== true) return resposta(403, { erro: "aparelho_nao_registrado" });
    if (a.aparelho_permitido !== true) return resposta(403, { erro: "fora_das_vagas" });
    if (a.pode_usar !== true) return resposta(403, { erro: "acesso_bloqueado" });
  }
  return { uid, adm };
}

/** Lê o corpo JSON com limite de tamanho. null = corpo inválido. */
export async function corpoJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const t = await req.text();
    if (t.length > LIMITE_CORPO) return null;
    const j = JSON.parse(t);
    return j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Erros que as funções do banco devolvem → status HTTP. */
export const STATUS_ERRO: Record<string, number> = {
  sem_lista: 404,
  lista_do_admin: 403,
  dados_invalidos: 400,
  conflito: 409,
  muitas_gravacoes: 429,
  nao_e_do_admin: 400,
  muitos_pedidos: 429,
};
