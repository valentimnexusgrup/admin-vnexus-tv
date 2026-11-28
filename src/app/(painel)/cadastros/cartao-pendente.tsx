"use client";

import { useState, useTransition } from "react";
import { Avatar } from "@/components/painel/comuns";
import { Icone } from "@/components/icones";
import { BotaoAprovar, BotaoWhatsApp } from "@/components/painel/botoes";
import { useToast } from "@/components/painel/toast";
import { brl, fmtD } from "@/lib/formato";
import { recusarCadastro } from "../acoes";

type Props = {
  id: string;
  usuario: string;
  nome: string;
  whatsapp: string;
  criadoEm: string;
  planos: { id: string; nome: string; dias: number; preco: number }[];
};

/** Cartão de cadastro pendente (AV.pending do protótipo). */
export function CartaoPendente({ id, usuario, nome, whatsapp, criadoEm, planos }: Props) {
  const toast = useToast();
  const [planoId, setPlanoId] = useState(planos[0]?.id ?? "");
  const [pendente, iniciar] = useTransition();
  const [confirmar, setConfirmar] = useState(false);

  return (
    <div className="acard pend">
      <div className="ucell">
        <Avatar usuario={usuario} nome={nome} tam={46} />
        <div>
          <b>@{usuario}</b>
          <span>{nome}</span>
        </div>
      </div>
      <div className="kv">
        <span>WhatsApp</span>
        <b>{whatsapp}</b>
      </div>
      <div className="kv">
        <span>Cadastro</span>
        <b>{fmtD(criadoEm)}</b>
      </div>
      <label className="al">Plano</label>
      <select className="ainput" value={planoId} onChange={(e) => setPlanoId(e.target.value)}>
        {planos.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nome} · {x.dias} dias · {brl(x.preco)}
          </option>
        ))}
      </select>
      <div className="pacts">
        <BotaoAprovar usuarioId={id} planoId={planoId} className="abtn ok" comIcone />
        <BotaoWhatsApp usuario={usuario} whatsapp={whatsapp} sm={false} />
        <button className="abtn ghost danger" disabled={pendente} onClick={() => setConfirmar(true)}>
          Recusar
        </button>
      </div>
      {confirmar && (
        <div className="amodal" onClick={(e) => e.target === e.currentTarget && !pendente && setConfirmar(false)}>
          <div className="acard" style={{ width: 440 }}>
            <div className="ach">
              <b>Recusar cadastro</b>
              <button className="aicon" onClick={() => setConfirmar(false)} disabled={pendente} aria-label="Fechar">
                <Icone nome="close" s />
              </button>
            </div>
            <p className="adesc" style={{ margin: "0 0 14px" }}>
              Recusar e apagar o cadastro de @{usuario}? Essa ação não pode ser desfeita.
            </p>
            <div className="two">
              <button className="abtn ghost" onClick={() => setConfirmar(false)} disabled={pendente}>
                Cancelar
              </button>
              <button
                className="abtn ghost danger"
                disabled={pendente}
                onClick={() =>
                  iniciar(async () => {
                    const r = await recusarCadastro(id);
                    if (r.ok) setConfirmar(false);
                    toast(r.ok ? r.mensagem : r.erro);
                  })
                }
              >
                {pendente ? "Apagando…" : "Recusar e apagar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
