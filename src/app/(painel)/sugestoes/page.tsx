import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { TelaSugestoes, type Filtros } from "./tela";

export const dynamic = "force-dynamic";

const POR_PAGINA = 50;

/** Sugestões e problemas enviados pelo app (função nova, prompt 20; não existe no protótipo). */
export default async function PaginaSugestoes({ searchParams }: PageProps<"/sugestoes">) {
  await exigirAdmin();
  const sp = await searchParams;
  const texto = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const filtros: Filtros = {
    status: texto(sp.status) === "lidas" || texto(sp.status) === "nao_lidas" ? texto(sp.status) : "",
    plataforma: texto(sp.plataforma),
    versao: texto(sp.versao),
    cliente: texto(sp.cliente),
  };
  const pagina = Math.max(1, parseInt(texto(sp.p), 10) || 1);

  const sb = await criarClienteServidor();
  let q = sb
    .from("sugestoes")
    .select("id, texto, plataforma, versao_app, criado_em, lida_em, perfis!inner(usuario, nome), aparelhos(nome)", { count: "exact" });
  if (filtros.status === "lidas") q = q.not("lida_em", "is", null);
  if (filtros.status === "nao_lidas") q = q.is("lida_em", null);
  if (filtros.plataforma) q = q.eq("plataforma", filtros.plataforma);
  if (filtros.versao) q = q.eq("versao_app", filtros.versao);
  if (filtros.cliente) q = q.eq("perfis.usuario", filtros.cliente);

  const [{ data, count, error }, { data: valores }] = await Promise.all([
    q
      .order("criado_em", { ascending: false })
      .order("id")
      .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1),
    // Opções dos filtros: as que aparecem nos 1000 envios mais recentes.
    sb.from("sugestoes").select("plataforma, versao_app").order("criado_em", { ascending: false }).limit(1000),
  ]);

  // Página que deixou de existir (ex.: a última foi marcada como lida): volta para a primeira.
  if (pagina > 1 && (error?.code === "PGRST103" || (!error && !data?.length))) {
    const p = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v));
    redirect(`/sugestoes${p.size ? `?${p}` : ""}`);
  }
  if (error) console.error("[sugestoes] lista:", error.message);

  const unicos = (l: (string | null)[]) => [...new Set(l.filter((x): x is string => !!x))].sort();
  return (
    <TelaSugestoes
      itens={(data ?? []).map((s) => ({
        id: s.id,
        texto: s.texto,
        plataforma: s.plataforma,
        versao: s.versao_app,
        criadoEm: s.criado_em,
        lida: !!s.lida_em,
        usuario: s.perfis.usuario,
        nome: s.perfis.nome,
        aparelho: s.aparelhos?.nome ?? null,
      }))}
      total={count ?? 0}
      pagina={pagina}
      paginas={Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA))}
      filtros={filtros}
      plataformas={unicos((valores ?? []).map((v) => v.plataforma))}
      versoes={unicos((valores ?? []).map((v) => v.versao_app))}
      erro={!!error}
    />
  );
}
