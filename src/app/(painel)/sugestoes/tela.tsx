"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/painel/toast";
import { NOME_PLATAFORMA, quando } from "@/lib/formato";
import { marcarSugestao } from "./acoes";

export type Filtros = { status: string; plataforma: string; versao: string; cliente: string };

type Item = {
  id: string;
  texto: string;
  plataforma: string | null;
  versao: string | null;
  criadoEm: string;
  lida: boolean;
  usuario: string;
  nome: string;
  aparelho: string | null;
};

const STATUS = [
  ["", "Todas"],
  ["nao_lidas", "Não lidas"],
  ["lidas", "Lidas"],
] as const;

const nomePlataforma = (p: string) => NOME_PLATAFORMA[p] ?? p;

/** Tela "Sugestões e problemas" (prompt 20, fora do protótipo): só componentes que o painel já tem. */
export function TelaSugestoes({
  itens,
  total,
  pagina,
  paginas,
  filtros,
  plataformas,
  versoes,
  erro,
}: {
  itens: Item[];
  total: number;
  pagina: number;
  paginas: number;
  filtros: Filtros;
  plataformas: string[];
  versoes: string[];
  erro: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pendente, iniciar] = useTransition();

  /** Endereço com os filtros atuais; trocar um filtro volta para a página 1. */
  const endereco = (muda: Partial<Filtros> & { p?: number; u?: string }) => {
    const { p, u, ...f } = muda;
    const q = new URLSearchParams(Object.entries({ ...filtros, ...f }).filter(([, v]) => v));
    if (p && p > 1) q.set("p", String(p));
    if (u) q.set("u", u);
    return q.size ? `/sugestoes?${q}` : "/sugestoes";
  };

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      toast("Texto copiado");
    } catch {
      toast("Não foi possível copiar");
    }
  }

  const marcar = (s: Item) =>
    iniciar(async () => {
      const r = await marcarSugestao(s.id, !s.lida);
      toast(r.ok ? r.mensagem : r.erro);
    });

  const temFiltro = Object.values(filtros).some(Boolean);

  return (
    <>
      <p className="adesc">Textos enviados pelos clientes na tela do app. Ficam guardados por 90 dias.</p>
      {erro && <p className="adesc rd-t">Não foi possível carregar as sugestões agora.</p>}

      <div className="atool">
        <div className="aseg sm">
          {STATUS.map(([chave, rotulo]) => (
            <button key={chave} className={filtros.status === chave ? "on" : ""} onClick={() => router.push(endereco({ status: chave }))}>
              {rotulo}
            </button>
          ))}
        </div>
        <select
          className="ainput"
          style={{ width: "auto" }}
          aria-label="Plataforma"
          value={filtros.plataforma}
          onChange={(e) => router.push(endereco({ plataforma: e.target.value }))}
        >
          <option value="">Todas as plataformas</option>
          {comAtual(plataformas, filtros.plataforma).map((p) => (
            <option key={p} value={p}>
              {nomePlataforma(p)}
            </option>
          ))}
        </select>
        <select
          className="ainput"
          style={{ width: "auto" }}
          aria-label="Versão do app"
          value={filtros.versao}
          onChange={(e) => router.push(endereco({ versao: e.target.value }))}
        >
          <option value="">Todas as versões</option>
          {comAtual(versoes, filtros.versao).map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        {filtros.cliente && (
          <button className="achip on" onClick={() => router.push(endereco({ cliente: "" }))} title="Mostrar todos os clientes">
            Só @{filtros.cliente} ×
          </button>
        )}
        <span className="sp" />
        <span className="muted">{total === 1 ? "1 sugestão" : `${total} sugestões`}</span>
      </div>

      {itens.length ? (
        itens.map((s) => (
          <div className="acard" key={s.id} style={{ marginBottom: 14 }}>
            <div className="ach">
              <Link href={endereco({ p: pagina, u: s.usuario })}>
                <b>@{s.usuario}</b> <span className="muted">{s.nome}</span>
              </Link>
              <span className={s.lida ? "pill bloqueado" : "pill vencendo"}>{s.lida ? "Lida" : "Não lida"}</span>
            </div>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.6, margin: "0 0 12px" }}>{s.texto}</p>
            <p className="muted" style={{ margin: "0 0 12px" }}>
              {[
                quando(s.criadoEm),
                s.plataforma && nomePlataforma(s.plataforma),
                s.versao && `app ${s.versao}`,
                `aparelho: ${s.aparelho ?? "—"}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="abtn sm" disabled={pendente} onClick={() => marcar(s)}>
                {s.lida ? "Marcar como não lida" : "Marcar como lida"}
              </button>
              <button className="abtn sm ghost" onClick={() => copiar(s.texto)}>
                Copiar texto
              </button>
            </div>
          </div>
        ))
      ) : (
        <div className="acard aempty">{temFiltro ? "Nenhuma sugestão com estes filtros." : "Nenhuma sugestão recebida."}</div>
      )}

      {paginas > 1 && (
        <div className="atool" style={{ justifyContent: "center" }}>
          <button className="abtn sm ghost" disabled={pagina <= 1} onClick={() => router.push(endereco({ p: pagina - 1 }))}>
            Anterior
          </button>
          <span className="muted">
            Página {pagina} de {paginas}
          </span>
          <button className="abtn sm ghost" disabled={pagina >= paginas} onClick={() => router.push(endereco({ p: pagina + 1 }))}>
            Próxima
          </button>
        </div>
      )}
    </>
  );
}

/** Mantém o valor filtrado na lista mesmo que ele não apareça mais. */
function comAtual(lista: string[], atual: string) {
  return atual && !lista.includes(atual) ? [atual, ...lista] : lista;
}
