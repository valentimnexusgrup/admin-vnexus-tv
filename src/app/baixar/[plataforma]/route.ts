import { criarClienteAdmin } from "@/lib/supabase/admin";
import { urlDownload } from "@/lib/r2";
import { EXTENSAO, MSG_SEM_VERSAO, ehPlataforma } from "@/lib/versoes";

/**
 * Link fixo público (sem login): leva sempre ao arquivo publicado mais novo
 * (ou à loja/link, conforme a forma principal) e conta 1 download.
 * O endereço nunca muda; por isso o código do Downloader no Fire Stick também não.
 */
export const dynamic = "force-dynamic";

const SEM_CACHE = { "Cache-Control": "no-store" };

function texto(msg: string, status: number) {
  return new Response(msg, { status, headers: { ...SEM_CACHE, "Content-Type": "text/plain; charset=utf-8" } });
}

async function destino(plataforma: string): Promise<{ url: string; versao: string | null } | Response> {
  if (!ehPlataforma(plataforma)) return texto("Plataforma não encontrada", 404);
  const sb = criarClienteAdmin();
  if (!sb) return texto("Serviço indisponível no momento", 503);

  const [{ data: plat }, { data: v }] = await Promise.all([
    sb.from("plataformas_app").select("forma_principal, ativo").eq("plataforma", plataforma).maybeSingle(),
    sb.from("versoes_app").select("versao, arquivo_chave").eq("plataforma", plataforma).eq("status", "publicada").maybeSingle(),
  ]);
  if (!plat || !plat.ativo) return texto("Plataforma não encontrada", 404);

  if (plat.forma_principal === "arquivo") {
    if (!v?.arquivo_chave) return texto(MSG_SEM_VERSAO, 404);
    const nome = `vnexus-tv-${v.versao}.${EXTENSAO[plataforma]}`;
    return { url: await urlDownload(v.arquivo_chave, nome), versao: v.versao };
  }

  const { data: f } = await sb
    .from("formas_instalacao")
    .select("url")
    .eq("plataforma", plataforma)
    .eq("tipo", plat.forma_principal)
    .eq("ativo", true)
    .order("ordem")
    .limit(1)
    .maybeSingle();
  if (!f?.url) return texto(MSG_SEM_VERSAO, 404);
  return { url: f.url, versao: v?.versao ?? null };
}

export async function GET(_req: Request, ctx: RouteContext<"/baixar/[plataforma]">) {
  const { plataforma } = await ctx.params;
  try {
    const d = await destino(plataforma);
    if (d instanceof Response) return d;
    // Só a contagem: plataforma, versão e data (nada que identifique a pessoa).
    await criarClienteAdmin()!.from("downloads_app").insert({ plataforma, versao: d.versao });
    return new Response(null, { status: 302, headers: { ...SEM_CACHE, Location: d.url } });
  } catch {
    return texto("Serviço indisponível no momento", 503);
  }
}

/** HEAD (alguns baixadores conferem antes): redireciona sem contar download. */
export async function HEAD(_req: Request, ctx: RouteContext<"/baixar/[plataforma]">) {
  const { plataforma } = await ctx.params;
  try {
    const d = await destino(plataforma);
    if (d instanceof Response) return new Response(null, { status: d.status, headers: SEM_CACHE });
    return new Response(null, { status: 302, headers: { ...SEM_CACHE, Location: d.url } });
  } catch {
    return new Response(null, { status: 503, headers: SEM_CACHE });
  }
}
