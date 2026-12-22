"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/painel/toast";
import { carregarConexaoUsuario } from "@/app/(painel)/falhas/acoes";
import {
  CLASSE_RESULTADO,
  NOME_RESULTADO,
  dataHora,
  falhasTexto,
  linhaIndicios,
  nomeAparelho,
  nomeRede,
  num,
  textoRelatorio,
  type ResumoConexao,
} from "@/lib/conexao";

/**
 * Seção "Conexão (últimos 90 dias)" da ficha do cliente (prompt 15, fora do protótipo).
 * Usa só .dsec, .kv, .pill, .abtn e .adesc. Mostra indícios, nunca culpa.
 */
export function ConexaoFicha({ usuarioId, nome, inicial }: { usuarioId: string; nome: string; inicial?: ResumoConexao }) {
  const toast = useToast();
  const [r, setR] = useState<ResumoConexao | null | undefined>(inicial);

  useEffect(() => {
    if (inicial) return;
    let vivo = true;
    carregarConexaoUsuario(usuarioId).then((x) => vivo && setR(x));
    return () => {
      vivo = false;
    };
  }, [usuarioId, inicial]);

  async function copiar() {
    if (!r) return;
    try {
      await navigator.clipboard.writeText(textoRelatorio(nome, r));
      toast("Relatório copiado");
    } catch {
      toast("Não foi possível copiar");
    }
  }

  return (
    <div className="dsec">
      <h5>Conexão (últimos 90 dias)</h5>
      {r === undefined ? (
        <p className="adesc" style={{ margin: 0 }}>
          Carregando…
        </p>
      ) : r === null ? (
        <p className="adesc rd-t" style={{ margin: 0 }}>
          Não foi possível carregar as medições.
        </p>
      ) : (
        <>
          {r.ultimas.length ? (
            <div style={{ margin: "4px 0 8px" }}>
              {r.ultimas.map((m) => (
                <div className="kv" key={m.id}>
                  <span>
                    <span className={CLASSE_RESULTADO[m.resultado] ?? "pill bloqueado"}>{NOME_RESULTADO[m.resultado] ?? m.resultado}</span>{" "}
                    {dataHora(m.medido_em)} · {nomeAparelho(m)} · {nomeRede(m.tipo_rede)}
                    <br />
                    <small>
                      Download {num(m.download_mbps)} Mbps · Upload {num(m.upload_mbps)} Mbps · Latência {num(m.latencia_ms)} ms
                      {m.latencia_carga_ms != null ? ` (com uso: ${num(m.latencia_carga_ms)} ms)` : ""} · Variação {num(m.jitter_ms, 1)} ms · Falhas{" "}
                      {falhasTexto(m)}
                    </small>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="adesc" style={{ margin: "0 0 8px" }}>
              Nenhum teste de conexão nos últimos 90 dias
            </p>
          )}
          {r.total > 0 && (
            <p className="adesc" style={{ margin: "0 0 6px" }}>
              Testes no período: {r.total} ({r.instaveis_ou_ruins} com resultado instável ou ruim).
            </p>
          )}
          <p className="adesc" style={{ margin: 0 }}>
            {linhaIndicios(r)}
          </p>
          <button className="abtn sm ghost" style={{ marginTop: 10 }} onClick={copiar}>
            Copiar relatório
          </button>
          <p className="adesc" style={{ margin: "10px 0 0" }}>
            Medições apagadas automaticamente após 90 dias; falhas, após 15 dias. São indícios técnicos, não um diagnóstico.
          </p>
        </>
      )}
    </div>
  );
}
