"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/icones";
import { useToast } from "@/components/painel/toast";
import { brl } from "@/lib/formato";
import { alternarPlano, salvarPlano } from "./acoes";

export type PlanoCartao = {
  id: string;
  nome: string;
  preco: number;
  dias: number;
  telas: number;
  ativo: boolean;
  usuarios: number;
};

/** Cartões de planos (AV.plans do protótipo) com Editar plano e Novo plano funcionando. */
export function CartoesPlanos({ planos }: { planos: PlanoCartao[] }) {
  const toast = useToast();
  const [, iniciar] = useTransition();
  const [editando, setEditando] = useState<PlanoCartao | "novo" | null>(null);
  const [ativos, setAtivos] = useState<Record<string, boolean>>({});

  function alternar(p: PlanoCartao) {
    const novo = !(ativos[p.id] ?? p.ativo);
    setAtivos((a) => ({ ...a, [p.id]: novo }));
    iniciar(async () => {
      const r = await alternarPlano(p.id, novo);
      if (!r.ok) {
        setAtivos((a) => ({ ...a, [p.id]: !novo }));
        toast(r.erro);
      }
    });
  }

  return (
    <>
      <div className="plans">
        {planos.map((p) => {
          const ativo = ativos[p.id] ?? p.ativo;
          return (
            <div className="acard plan" key={p.id}>
              <span className="ltag">{p.dias} dias</span>
              <h3>{p.nome}</h3>
              <div className="price">{brl(p.preco)}</div>
              <div className="kv">
                <span>Telas simultâneas</span>
                <b>{p.telas}</b>
              </div>
              <div className="kv">
                <span>Usuários neste plano</span>
                <b>{p.usuarios}</b>
              </div>
              <div className="kv">
                <span>Ativo</span>
                <span className={ativo ? "tg on" : "tg"} role="switch" aria-checked={ativo} onClick={() => alternar(p)} />
              </div>
              <button className="abtn ghost" style={{ width: "100%", marginTop: 12 }} onClick={() => setEditando(p)}>
                Editar plano
              </button>
            </div>
          );
        })}
        <div className="acard plan add" onClick={() => setEditando("novo")}>
          <Icone nome="plus" />
          <b>Novo plano</b>
        </div>
      </div>
      {editando && (
        <ModalPlano plano={editando === "novo" ? null : editando} fechar={() => setEditando(null)} />
      )}
    </>
  );
}

function ModalPlano({ plano, fechar }: { plano: PlanoCartao | null; fechar: () => void }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [nome, setNome] = useState(plano?.nome ?? "");
  const [preco, setPreco] = useState(plano ? String(plano.preco).replace(".", ",") : "");
  const [dias, setDias] = useState(plano ? String(plano.dias) : "30");
  const [telas, setTelas] = useState(plano ? String(plano.telas) : "2");
  const [erro, setErro] = useState("");

  function salvar() {
    setErro("");
    iniciar(async () => {
      const r = await salvarPlano({
        id: plano?.id,
        nome,
        preco: Number(preco.replace(/\./g, "").replace(",", ".")),
        dias: Number(dias),
        telas: Number(telas),
      });
      if (r.ok) {
        fechar();
        toast(r.mensagem);
      } else setErro(r.erro);
    });
  }

  return (
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="acard" style={{ width: 440 }}>
        <div className="ach">
          <b>{plano ? "Editar plano" : "Novo plano"}</b>
          <button className="aicon" onClick={fechar} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <label className="al">Nome do plano</label>
        <input className="ainput" placeholder="ex.: Mensal" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        <div className="two">
          <div>
            <label className="al">Preço (R$)</label>
            <input className="ainput" inputMode="decimal" placeholder="30,00" value={preco} onChange={(e) => setPreco(e.target.value)} />
          </div>
          <div>
            <label className="al">Duração (dias)</label>
            <input className="ainput" inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value.replace(/\D/g, ""))} />
          </div>
        </div>
        <label className="al">Telas simultâneas</label>
        <input className="ainput" inputMode="numeric" value={telas} onChange={(e) => setTelas(e.target.value.replace(/\D/g, ""))} />
        {plano && (
          <p className="adesc" style={{ marginTop: 12 }}>
            A mudança vale para os próximos pagamentos. O vencimento de quem já pagou não muda.
          </p>
        )}
        {erro && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: 8 }}>
            {erro}
          </p>
        )}
        <button className="abtn pri" style={{ width: "100%", marginTop: 12 }} onClick={salvar} disabled={pendente}>
          {pendente ? "Salvando…" : plano ? "Salvar plano" : "Criar plano"}
        </button>
      </div>
    </div>
  );
}
