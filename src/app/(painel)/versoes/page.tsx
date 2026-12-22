import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { fmtD } from "@/lib/formato";
import { NOME_CURTO, NOME_FORMA, PLATAFORMAS, ehPlataforma, fmtTamanho, type Plataforma } from "@/lib/versoes";
import { FormaPrincipal, FormasInstalacao, HistoricoVersoes } from "./componentes";

// Ao criar a versão: leitura do arquivo, SHA-256 (lê o arquivo inteiro do R2) e cópias no R2.
export const maxDuration = 120;

const PLATAFORMAS_APARELHOS: Plataforma[] = ["android", "firetv", "windows"];
/** Tipo de aparelho (tabela aparelhos) → plataforma do app. */
const DO_APARELHO: Record<string, Plataforma> = {
  android_tv: "android",
  celular: "android",
  tv_box: "android",
  fire_tv: "firetv",
  windows: "windows",
};

export default async function PaginaVersoes({ searchParams }: PageProps<"/versoes">) {
  await exigirAdmin();
  const q = await searchParams;
  const p = typeof q.p === "string" && ehPlataforma(q.p) ? q.p : "android";
  const sb = await criarClienteServidor();

  const [{ data: plataformas }, { data: versoes }, { data: formas }, { data: porVersao }, ...contagens] = await Promise.all([
    sb.from("plataformas_app").select("plataforma, nome, forma_principal, ordem").order("ordem"),
    sb
      .from("versoes_app")
      .select("id, plataforma, versao, codigo_build, notas, obrigatoria, status, arquivo_chave, tamanho, sha256, criado_em, publicada_em, arquivo_removido_em")
      .order("codigo_build", { ascending: false }),
    sb
      .from("formas_instalacao")
      .select("id, plataforma, tipo, rotulo, url, tutorial, imagem, ativo, ordem")
      .order("ordem"),
    sb.rpc("admin_aparelhos_por_versao"),
    ...PLATAFORMAS.map((pl) =>
      sb.from("downloads_app").select("id", { count: "exact", head: true }).eq("plataforma", pl),
    ),
  ]);
  const downloads = new Map(PLATAFORMAS.map((pl, i) => [pl, contagens[i].count ?? 0]));
  const atual = (plataformas ?? []).find((x) => x.plataforma === p);
  const daPlataforma = (versoes ?? []).filter((v) => v.plataforma === p);
  const formasDaPlataforma = (formas ?? []).filter((f) => f.plataforma === p);
  const tiposDisponiveis = [...new Set(formasDaPlataforma.map((f) => f.tipo))];
  // Prompt 17 (condição c do PAI-10): aparelhos ativos nos últimos 30 dias por versão do app.
  const aparelhosPorVersao = new Map<Plataforma, { versao: string; n: number }[]>(PLATAFORMAS_APARELHOS.map((pl) => [pl, []]));
  for (const l of porVersao ?? []) {
    const pl = DO_APARELHO[l.plataforma] ?? null;
    const lista = pl ? aparelhosPorVersao.get(pl) : undefined;
    if (!lista) continue;
    const ja = lista.find((x) => x.versao === l.versao_app);
    if (ja) ja.n += Number(l.aparelhos);
    else lista.push({ versao: l.versao_app, n: Number(l.aparelhos) });
  }

  return (
    <>
      <p className="adesc">
        Envie aqui cada versão oficial do app. O site de divulgação e o próprio app pegam a versão publicada sozinhos.
      </p>
      <div className="plans">
        {(plataformas ?? []).map((pl) => {
          const chave = pl.plataforma as Plataforma;
          const pub = (versoes ?? []).find((v) => v.plataforma === chave && v.status === "publicada");
          const aberta = chave === p;
          return (
            <div className="acard plan" key={chave}>
              <span className="ltag">{NOME_FORMA[pl.forma_principal]}</span>
              <h3>{NOME_CURTO[chave]}</h3>
              <div className="price">{pub ? pub.versao : "—"}</div>
              <div className="kv">
                <span>Publicada em</span>
                <b>{pub ? fmtD(pub.publicada_em) : "Nenhuma versão"}</b>
              </div>
              <div className="kv">
                <span>Tamanho</span>
                <b>{fmtTamanho(pub?.tamanho)}</b>
              </div>
              <div className="kv">
                <span>Downloads pelo link fixo</span>
                <b>{downloads.get(chave) ?? 0}</b>
              </div>
              <Link
                className={aberta ? "abtn pri" : "abtn ghost"}
                style={{ width: "100%", marginTop: 12, justifyContent: "center" }}
                href={`/versoes?p=${chave}`}
                scroll={false}
              >
                {aberta ? "Aberta" : "Abrir"}
              </Link>
            </div>
          );
        })}
      </div>

      <div className="acard" style={{ marginTop: 16 }}>
        <div className="ach">
          <b>Aparelhos por versão</b>
          <span>ativos nos últimos 30 dias</span>
        </div>
        <div className="agrid">
          {PLATAFORMAS_APARELHOS.map((pl) => {
            const linhas = aparelhosPorVersao.get(pl) ?? [];
            return (
              <div key={pl}>
                <h5 className="adesc" style={{ margin: "0 0 6px" }}>
                  {NOME_CURTO[pl]}
                </h5>
                {linhas.length ? (
                  linhas.map((x) => (
                    <div className="kv" key={x.versao}>
                      <span>{x.versao}</span>
                      <b>{x.n}</b>
                    </div>
                  ))
                ) : (
                  <div className="kv">
                    <span>Nenhum aparelho</span>
                    <b>0</b>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {atual && (
        <>
          <div className="agrid g2" style={{ marginTop: 16 }}>
            <FormaPrincipal
              key={`${p}-${atual.forma_principal}`}
              plataforma={p}
              nome={atual.nome}
              forma={atual.forma_principal}
              tipos={tiposDisponiveis}
            />
            <FormasInstalacao plataforma={p} formas={formasDaPlataforma} />
          </div>
          <HistoricoVersoes plataforma={p} nome={NOME_CURTO[p]} versoes={daPlataforma} />
        </>
      )}
    </>
  );
}
