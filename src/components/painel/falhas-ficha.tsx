"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/painel/toast";
import { carregarFalhasUsuario } from "@/app/(painel)/falhas/acoes";
import { quando } from "@/lib/formato";
import {
  CATEGORIAS,
  CLASSE_CATEGORIA,
  NOME_CATEGORIA,
  NOME_CONTEUDO,
  nomeCodigo,
  textoCausa,
  textoFalhasCliente,
  versaoTexto,
  type Falha,
} from "@/lib/falhas";

/**
 * Seção "Falhas de reprodução (últimos 15 dias)" da ficha do cliente.
 * Função nova (prompt 08); usa só .dsec, .kv, .ltag/.pill, .abtn e .adesc.
 */
export function FalhasFicha({ usuarioId, usuario, nome }: { usuarioId: string; usuario: string; nome: string }) {
  const toast = useToast();
  const [falhas, setFalhas] = useState<Falha[] | null | undefined>(undefined);
  const [filtro, setFiltro] = useState<string | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    carregarFalhasUsuario(usuarioId).then((f) => vivo && setFalhas(f));
    return () => {
      vivo = false;
    };
  }, [usuarioId]);

  const lista = (falhas ?? []).filter((f) => !filtro || f.categoria === filtro);
  const total = (c: string) => (falhas ?? []).filter((f) => f.categoria === c).reduce((s, f) => s + f.repeticoes, 0);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoFalhasCliente(usuario, nome, lista, filtro));
      toast("Falhas copiadas");
    } catch {
      toast("Não foi possível copiar");
    }
  }

  return (
    <div className="dsec">
      <h5>Falhas de reprodução (últimos 15 dias)</h5>
      {falhas === undefined ? (
        <p className="adesc" style={{ margin: 0 }}>
          Carregando…
        </p>
      ) : falhas === null ? (
        <p className="adesc rd-t" style={{ margin: 0 }}>
          Não foi possível carregar as falhas.
        </p>
      ) : (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "4px 0 8px" }}>
            {CATEGORIAS.map((c) => (
              <span
                key={c}
                role="button"
                aria-pressed={filtro === c}
                className={CLASSE_CATEGORIA[c]}
                style={{ cursor: "pointer", opacity: filtro && filtro !== c ? 0.45 : 1 }}
                onClick={() => setFiltro((f) => (f === c ? null : c))}
              >
                {NOME_CATEGORIA[c]} · {total(c)}
              </span>
            ))}
          </div>
          {lista.length ? (
            lista.map((f) => (
              <div key={f.id}>
                <div className="kv" style={{ cursor: "pointer" }} onClick={() => setAberta((a) => (a === f.id ? null : f.id))}>
                  <span>
                    <span className={CLASSE_CATEGORIA[f.categoria]}>{NOME_CATEGORIA[f.categoria]}</span>{" "}
                    {f.titulo ?? "(sem título)"}
                    {f.tipo_conteudo ? ` · ${NOME_CONTEUDO[f.tipo_conteudo]}` : ""}
                    <br />
                    <small>
                      {quando(f.ocorrido_em)}
                      {f.repeticoes > 1 ? ` · ×${f.repeticoes}` : ""} · {nomeCodigo(f.codigo)} · {f.aparelho_nome ?? f.modelo_aparelho ?? "aparelho não informado"} · app{" "}
                      {versaoTexto(f.versao_app, f.build_app)}
                      <br />
                      {textoCausa(f)}
                    </small>
                  </span>
                </div>
                {aberta === f.id && (
                  <p className="adesc" style={{ margin: "6px 0 8px", wordBreak: "break-word" }}>
                    {[
                      `Detalhe: ${f.detalhe ?? "—"}`,
                      `Vídeo: ${f.codec_video ?? "—"}`,
                      `Áudio: ${f.codec_audio ?? "—"}`,
                      `Extensão: ${f.extensao ?? "—"}`,
                      `Tentativas: ${f.tentativas ?? "—"}`,
                      f.versao_android ? `Android ${f.versao_android}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            ))
          ) : (
            <p className="adesc" style={{ margin: 0 }}>
              {filtro ? `Nenhuma falha do tipo ${NOME_CATEGORIA[filtro]} nos últimos 15 dias` : "Nenhuma falha nos últimos 15 dias"}
            </p>
          )}
          {lista.length > 0 && (
            <button className="abtn sm ghost" style={{ marginTop: 10 }} onClick={copiar}>
              Copiar
            </button>
          )}
          <p className="adesc" style={{ margin: "10px 0 0" }}>
            Registros apagados automaticamente após 15 dias. Não guardamos endereço, usuário ou senha da lista.
          </p>
        </>
      )}
    </div>
  );
}
