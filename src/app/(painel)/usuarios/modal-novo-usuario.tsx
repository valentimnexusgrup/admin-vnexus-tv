"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/icones";
import { useToast } from "@/components/painel/toast";
import { brl } from "@/lib/formato";
import { criarUsuario } from "../acoes-usuarios";

export type PlanoNovo = { id: string; nome: string; preco: number; dias: number };

/**
 * Novo usuário (no protótipo só mostrava um toast). Mesmo estilo do modal
 * "Registrar pagamento": a conta já nasce liberada no plano escolhido.
 */
export function ModalNovoUsuario({ planos, fechar }: { planos: PlanoNovo[]; fechar: () => void }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [nome, setNome] = useState("");
  const [usuario, setUsuario] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [senha, setSenha] = useState("");
  const [planoId, setPlanoId] = useState(planos[0]?.id ?? "");
  const [erro, setErro] = useState("");

  function criar() {
    setErro("");
    iniciar(async () => {
      const r = await criarUsuario({ nome, usuario, whatsapp, senha, planoId });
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
          <b>Novo usuário</b>
          <button className="aicon" onClick={fechar} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <label className="al">Nome</label>
        <input className="ainput" placeholder="ex.: João Silva" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        <div className="two">
          <div>
            <label className="al">Usuário</label>
            <input
              className="ainput"
              placeholder="joao.silva"
              autoCapitalize="none"
              spellCheck={false}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/\s+/g, "."))}
            />
          </div>
          <div>
            <label className="al">WhatsApp</label>
            <input className="ainput" placeholder="(91) 9 0000-0000" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
          </div>
        </div>
        <div className="two">
          <div>
            <label className="al">Senha do app</label>
            <input className="ainput" type="password" placeholder="mínimo 6" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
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
        </div>
        <p className="adesc" style={{ marginTop: 12 }}>
          A pessoa entra no app com este usuário e senha. A conta já nasce liberada e o vencimento é calculado pelo plano.
        </p>
        {erro && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: -6 }}>
            {erro}
          </p>
        )}
        <button className="abtn pri" style={{ width: "100%", marginTop: 6 }} onClick={criar} disabled={pendente}>
          {pendente ? "Criando…" : "Criar usuário"}
        </button>
      </div>
    </div>
  );
}
