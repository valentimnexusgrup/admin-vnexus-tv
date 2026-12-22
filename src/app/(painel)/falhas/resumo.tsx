"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { LinhaUsuario } from "@/components/painel/botoes";
import { useToast } from "@/components/painel/toast";
import { hojeISO, quando } from "@/lib/formato";
import {
  ABAS_RESUMO,
  CATEGORIAS,
  CLASSE_CATEGORIA,
  NOME_CATEGORIA,
  NOME_CONTEUDO,
  nomeCodigo,
  textoCausa,
  textoResumo,
  versaoTexto,
  type AbaResumo,
  type ResumoFalhas,
} from "@/lib/falhas";

/** Tela "Falhas de reprodução" (função nova, prompt 08; não existe no protótipo). */
export function ResumoFalhasTela({ resumo, erro }: { resumo: ResumoFalhas; erro: boolean }) {
  const [aba, setAba] = useState<AbaResumo>("codigo");
  const toast = useToast();
  const sel = useSearchParams().get("u");
  const hoje = hojeISO();

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoResumo(resumo, aba, hoje));
      toast("Resumo copiado");
    } catch {
      toast("Não foi possível copiar");
    }
  }

  const n = (x: { total: number; clientes: number }) => (
    <>
      <td>{x.total === 1 ? "1 falha" : `${x.total} falhas`}</td>
      <td>{x.clientes === 1 ? "1 cliente" : `${x.clientes} clientes`}</td>
    </>
  );
  const vazio = (cols: number) => (
    <tr>
      <td colSpan={cols} className="aempty">
        Nenhuma falha nos últimos 15 dias.
      </td>
    </tr>
  );

  return (
    <>
      <p className="adesc">
        Falhas do tipo App e Indeterminado que se repetem em vários clientes indicam defeito no app. Copie e envie ao chat do
        app.
      </p>
      {erro && <p className="adesc rd-t">Não foi possível carregar o resumo agora.</p>}

      <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))" }}>
        {CATEGORIAS.map((c) => {
          const x = resumo.categorias.find((y) => y.categoria === c);
          return (
            <div className="acard" key={c}>
              <span className={CLASSE_CATEGORIA[c]}>{NOME_CATEGORIA[c]}</span>
              <div className="kpi" style={{ padding: 0, border: 0, background: "none" }}>
                <b>{x?.total ?? 0}</b>
                <em>
                  {x?.clientes ?? 0} {(x?.clientes ?? 0) === 1 ? "cliente afetado" : "clientes afetados"} · 15 dias
                </em>
              </div>
            </div>
          );
        })}
      </div>

      <div className="atool">
        <div className="aseg" style={{ flex: 1, flexWrap: "wrap" }}>
          {ABAS_RESUMO.map((a) => (
            <button key={a.chave} className={aba === a.chave ? "on" : ""} onClick={() => setAba(a.chave)}>
              {a.rotulo}
            </button>
          ))}
        </div>
        <button className="abtn" onClick={copiar}>
          Copiar resumo
        </button>
      </div>

      <div className="acard np">
        <table className="atable">
          {aba === "codigo" && (
            <>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Tipo</th>
                  <th>Falhas</th>
                  <th>Clientes</th>
                </tr>
              </thead>
              <tbody>
                {resumo.codigos.length
                  ? resumo.codigos.map((x) => (
                      <tr key={x.codigo}>
                        <td>{nomeCodigo(x.codigo)}</td>
                        <td>
                          <span className={CLASSE_CATEGORIA[x.categoria]}>{NOME_CATEGORIA[x.categoria]}</span>
                        </td>
                        {n(x)}
                      </tr>
                    ))
                  : vazio(4)}
              </tbody>
            </>
          )}
          {aba === "titulo" && (
            <>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Conteúdo</th>
                  <th>Falhas</th>
                  <th>Clientes</th>
                </tr>
              </thead>
              <tbody>
                {resumo.titulos.length
                  ? resumo.titulos.map((x) => (
                      <tr key={x.titulo}>
                        <td>{x.titulo}</td>
                        <td>{x.tipo_conteudo ? NOME_CONTEUDO[x.tipo_conteudo] : "—"}</td>
                        {n(x)}
                      </tr>
                    ))
                  : vazio(4)}
              </tbody>
            </>
          )}
          {aba === "versao" && (
            <>
              <thead>
                <tr>
                  <th>Versão do app</th>
                  <th>Falhas</th>
                  <th>Clientes</th>
                </tr>
              </thead>
              <tbody>
                {resumo.versoes.length
                  ? resumo.versoes.map((x) => (
                      <tr key={`${x.versao_app}-${x.build_app}`}>
                        <td>{versaoTexto(x.versao_app, x.build_app)}</td>
                        {n(x)}
                      </tr>
                    ))
                  : vazio(3)}
              </tbody>
            </>
          )}
          {aba === "aparelho" && (
            <>
              <thead>
                <tr>
                  <th>Modelo do aparelho</th>
                  <th>Falhas</th>
                  <th>Clientes</th>
                </tr>
              </thead>
              <tbody>
                {resumo.aparelhos.length
                  ? resumo.aparelhos.map((x) => (
                      <tr key={x.modelo ?? "-"}>
                        <td>{x.modelo ?? <span className="muted">não informado</span>}</td>
                        {n(x)}
                      </tr>
                    ))
                  : vazio(3)}
              </tbody>
            </>
          )}
          {aba === "ultimas" && (
            <>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>Título</th>
                  <th>Quando</th>
                  <th>Código</th>
                  <th>Aparelho</th>
                  <th>App</th>
                </tr>
              </thead>
              <tbody>
                {resumo.ultimas.length
                  ? resumo.ultimas.map((x) => (
                      <LinhaUsuario key={x.id} usuario={x.usuario} className={sel === x.usuario ? "sel" : ""}>
                        <td>
                          <b>@{x.usuario}</b>
                          <br />
                          <span className="muted">{x.nome}</span>
                        </td>
                        <td>
                          <span className={CLASSE_CATEGORIA[x.categoria]}>{NOME_CATEGORIA[x.categoria]}</span>
                        </td>
                        <td>
                          {x.titulo ?? <span className="muted">sem título</span>}
                          {x.tipo_conteudo && <span className="muted"> · {NOME_CONTEUDO[x.tipo_conteudo]}</span>}
                        </td>
                        <td>
                          {quando(x.ocorrido_em, hoje)}
                          {x.repeticoes > 1 && <span className="muted"> ×{x.repeticoes}</span>}
                        </td>
                        <td>
                          {nomeCodigo(x.codigo)}
                          <br />
                          <span className="muted">{textoCausa(x)}</span>
                        </td>
                        <td>{x.aparelho ?? "—"}</td>
                        <td>{versaoTexto(x.versao_app, x.build_app)}</td>
                      </LinhaUsuario>
                    ))
                  : vazio(7)}
              </tbody>
            </>
          )}
        </table>
      </div>
    </>
  );
}
