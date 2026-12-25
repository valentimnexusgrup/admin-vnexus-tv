"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icone } from "@/components/icones";
import { Avatar, Pilula } from "@/components/painel/comuns";
import { LinhaUsuario } from "@/components/painel/botoes";
import { fmtD, type ChaveStatus } from "@/lib/formato";
import { ModalNovoUsuario, type PlanoNovo } from "./modal-novo-usuario";

export type LinhaTabela = {
  id: string;
  usuario: string;
  nome: string;
  whatsapp: string;
  plano: string;
  vencimento: string | null;
  st: [ChaveStatus, string];
  telas: string;
  lista: string | null;
  /** Conta de administrador (prompt 22): fora das contagens dos filtros. */
  admin?: boolean;
};

const FILTROS = ["Todos", "Em dia", "Vencendo", "Vencidos", "Bloqueados"] as const;
const MAPA: Record<string, ChaveStatus> = { "Em dia": "ativo", Vencendo: "vencendo", Vencidos: "vencido", Bloqueados: "bloqueado" };

/** Tela Usuários (AV.users do protótipo): busca, filtros e tabela. */
export function TabelaUsuarios({ linhas, planos }: { linhas: LinhaTabela[]; planos: PlanoNovo[] }) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>("Todos");
  const [q, setQ] = useState("");
  const [novo, setNovo] = useState(false);
  const sel = useSearchParams().get("u");

  const busca = q.toLowerCase();
  const clientes = linhas.filter((u) => !u.admin);
  const lista = linhas.filter(
    (u) =>
      (filtro === "Todos" || (!u.admin && u.st[0] === MAPA[filtro])) &&
      (u.usuario + u.nome + u.whatsapp).toLowerCase().includes(busca),
  );

  return (
    <>
      <div className="atool">
        <div className="asearch">
          <Icone nome="search" s />
          <input placeholder="Buscar por usuário, nome ou WhatsApp…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {FILTROS.map((f) => (
          <button key={f} className={filtro === f ? "achip on" : "achip"} onClick={() => setFiltro(f)}>
            {f} <em>{f === "Todos" ? clientes.length : clientes.filter((u) => u.st[0] === MAPA[f]).length}</em>
          </button>
        ))}
        <span className="sp" />
        <button className="abtn pri" onClick={() => setNovo(true)}>
          <Icone nome="plus" s />
          Novo usuário
        </button>
      </div>

      <div className="acard np">
        <table className="atable">
          <thead>
            <tr>
              <th>Usuário</th>
              <th>WhatsApp</th>
              <th>Plano</th>
              <th>Vencimento</th>
              <th>Status</th>
              <th>Telas</th>
              <th>Lista</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {lista.length ? (
              lista.map((u) => (
                <LinhaUsuario key={u.id} usuario={u.usuario} className={sel === u.usuario ? "sel" : ""}>
                  <td>
                    <div className="ucell">
                      <Avatar usuario={u.usuario} nome={u.nome} />
                      <div>
                        <b>@{u.usuario}</b>
                        <span>{u.nome}</span>
                      </div>
                    </div>
                  </td>
                  <td>{u.whatsapp}</td>
                  <td>{u.plano}</td>
                  <td>{fmtD(u.vencimento)}</td>
                  <td>
                    <Pilula st={u.st} />
                  </td>
                  <td>{u.telas}</td>
                  <td>{u.lista ? <span className="ltag">{u.lista} · enviada</span> : <span className="muted">própria</span>}</td>
                  <td className="r">
                    <button className="abtn sm ghost">
                      Gerenciar <Icone nome="next" s />
                    </button>
                  </td>
                </LinhaUsuario>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="aempty">
                  Nenhum usuário encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {novo && <ModalNovoUsuario planos={planos} fechar={() => setNovo(false)} />}
    </>
  );
}
