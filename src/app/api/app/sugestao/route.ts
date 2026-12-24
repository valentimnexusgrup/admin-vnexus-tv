import { loginDoToken, resposta } from "@/lib/app-lista";

export const dynamic = "force-dynamic";

const LIMITE = 8 * 1024;

const STATUS: Record<string, number> = {
  texto_vazio: 400,
  texto_longo: 400,
  dados_invalidos: 400,
  sem_login: 401,
  conta_pendente: 403,
  limite_diario: 429,
};

/** Lê no máximo 8 KB (recusa pelo Content-Length antes de ler). null = inválido. */
async function lerCorpo(req: Request): Promise<Record<string, unknown> | null> {
  if (Number(req.headers.get("content-length") ?? 0) > LIMITE || !req.body) return null;
  try {
    const leitor = req.body.getReader();
    const partes: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.byteLength;
      if (total > LIMITE) {
        await leitor.cancel();
        return null;
      }
      partes.push(value);
    }
    const j = JSON.parse(Buffer.concat(partes).toString("utf8"));
    return j && typeof j === "object" && !Array.isArray(j) ? j : null;
  } catch {
    return null;
  }
}

const opcional = (v: unknown) => v === undefined || v === null || typeof v === "string";

/**
 * POST /api/app/sugestao — sugestão ou problema enviado pelo cliente (prompt 20, PAI-09).
 * Não exige mensalidade em dia nem vaga: quem está bloqueado também precisa conseguir relatar.
 * O corpo nunca é registrado em log.
 */
export async function POST(req: Request) {
  const login = await loginDoToken(req);
  if (login instanceof Response) return login;

  const c = await lerCorpo(req);
  if (!c || typeof c.texto !== "string" || !opcional(c.plataforma) || !opcional(c.versao_app))
    return resposta(400, { erro: "dados_invalidos" });

  const semNulo = (v: unknown) => (typeof v === "string" ? v.replaceAll("\0", "") : undefined);
  const { data, error } = await login.sb.rpc("enviar_sugestao", {
    p_texto: semNulo(c.texto)!,
    p_plataforma: semNulo(c.plataforma),
    p_versao_app: semNulo(c.versao_app),
    p_device_id: req.headers.get("x-device-id")?.trim() || undefined,
  });
  if (error) {
    if (error.code === "PGRST301" || /jwt/i.test(error.message)) return resposta(401, { erro: "sem_login" });
    console.error("[app/sugestao] enviar_sugestao:", error.code);
    return resposta(503, { erro: "indisponivel" });
  }
  const r = (data ?? {}) as { ok?: boolean; id?: string; removeu_dados?: boolean; motivo?: string };
  if (r.ok) return resposta(200, { ok: true, id: r.id, removeu_dados: r.removeu_dados === true });
  const status = STATUS[r.motivo ?? ""];
  return status ? resposta(status, { erro: r.motivo }) : resposta(503, { erro: "indisponivel" });
}
