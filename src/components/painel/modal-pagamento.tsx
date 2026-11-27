"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { Icone } from "@/components/icones";
import { useToast } from "@/components/painel/toast";
import { brl } from "@/lib/formato";
import { registrarPagamento } from "@/app/(painel)/acoes";

export type OpcaoUsuario = { id: string; usuario: string; nome: string; plano_id: string | null };
export type OpcaoPlano = { id: string; nome: string; preco: number };

const Contexto = createContext<(usuarioId?: string) => void>(() => {});

/** Abre o modal "Registrar pagamento" (payModal do protótipo) de qualquer tela. */
export function useModalPagamento() {
  return useContext(Contexto);
}

export function ProvedorModalPagamento({
  usuarios,
  planos,
  children,
}: {
  usuarios: OpcaoUsuario[];
  planos: OpcaoPlano[];
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState<{ usuarioId: string } | null>(null);
  return (
    <Contexto value={(usuarioId) => setAberto({ usuarioId: usuarioId ?? "" })}>
      {children}
      {aberto && (
        <Modal
          key={aberto.usuarioId}
          usuarioInicial={aberto.usuarioId}
          usuarios={usuarios}
          planos={planos}
          fechar={() => setAberto(null)}
        />
      )}
    </Contexto>
  );
}

function Modal({
  usuarioInicial,
  usuarios,
  planos,
  fechar,
}: {
  usuarioInicial: string;
  usuarios: OpcaoUsuario[];
  planos: OpcaoPlano[];
  fechar: () => void;
}) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const inicial = usuarios.find((u) => u.id === usuarioInicial) ?? usuarios[0];
  const [usuarioId, setUsuarioId] = useState(inicial?.id ?? "");
  const planoDoUsuario = (id: string) => {
    const p = usuarios.find((u) => u.id === id)?.plano_id;
    return planos.some((x) => x.id === p) ? p! : (planos[0]?.id ?? "");
  };
  const [planoId, setPlanoId] = useState(planoDoUsuario(usuarioId));
  const [forma, setForma] = useState<"pix" | "dinheiro" | "cartao">("pix");

  function confirmar() {
    if (!usuarioId || !planoId) return;
    iniciar(async () => {
      const r = await registrarPagamento(usuarioId, planoId, forma);
      if (r.ok) {
        fechar();
        toast(r.mensagem);
        window.dispatchEvent(new Event("painel:atualizar"));
      } else toast(r.erro);
    });
  }

  return (
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="acard" style={{ width: 440 }}>
        <div className="ach">
          <b>Registrar pagamento</b>
          <button className="aicon" onClick={fechar} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <label className="al">Usuário</label>
        <select
          className="ainput"
          value={usuarioId}
          onChange={(e) => {
            setUsuarioId(e.target.value);
            setPlanoId(planoDoUsuario(e.target.value));
          }}
        >
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              @{u.usuario} — {u.nome}
            </option>
          ))}
        </select>
        <div className="two">
          <div>
            <label className="al">Plano</label>
            <select className="ainput" value={planoId} onChange={(e) => setPlanoId(e.target.value)}>
              {planos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} · {brl(p.preco)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="al">Forma</label>
            <select className="ainput" value={forma} onChange={(e) => setForma(e.target.value as typeof forma)}>
              <option value="pix">Pix</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="cartao">Cartão</option>
            </select>
          </div>
        </div>
        <p className="adesc" style={{ marginTop: 12 }}>
          O novo vencimento é calculado a partir do vencimento atual (ou de hoje, se já venceu). O app do usuário
          libera na hora.
        </p>
        <button
          className="abtn pri"
          style={{ width: "100%", marginTop: 6 }}
          onClick={confirmar}
          disabled={pendente || !usuarioId}
        >
          {pendente ? "Registrando…" : "Confirmar pagamento"}
        </button>
      </div>
    </div>
  );
}
