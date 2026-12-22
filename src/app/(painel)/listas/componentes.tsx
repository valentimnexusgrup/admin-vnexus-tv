"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/icones";
import { Avatar } from "@/components/painel/comuns";
import { LinhaUsuario } from "@/components/painel/botoes";
import { useToast } from "@/components/painel/toast";
import { atualizarLista, enviarLista, type RotuloTipo } from "./acoes";

const TIPOS: RotuloTipo[] = ["Xtream Codes", "URL M3U", "Portal MAC"];

/** Formulário "Enviar lista para um usuário" (AV.lists do protótipo). */
export function FormLista({
  usuarios,
  inicial,
}: {
  usuarios: { id: string; usuario: string; nome: string }[];
  inicial: string;
}) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [usuarioId, setUsuarioId] = useState(inicial);
  const [tipo, setTipo] = useState<RotuloTipo>("Xtream Codes");
  const [nome, setNome] = useState("");
  const [servidor, setServidor] = useState("");
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [epg, setEpg] = useState("");

  function enviar() {
    iniciar(async () => {
      const r = await enviarLista({
        usuarioId,
        tipo,
        nome,
        servidor,
        login,
        senha,
        epg,
      });
      if (r.ok) {
        toast(r.mensagem);
        setNome("");
        setServidor("");
        setLogin("");
        setSenha("");
        setEpg("");
      } else toast(r.erro);
    });
  }

  return (
    <div className="acard">
      <div className="ach">
        <b>Enviar lista para um usuário</b>
      </div>
      <p className="adesc" style={{ margin: "0 0 10px" }}>
        A lista aparece automaticamente no app da pessoa, marcada como
        &quot;Enviada pelo administrador&quot;.
      </p>
      <label className="al">Usuário</label>
      <select
        className="ainput"
        value={usuarioId}
        onChange={(e) => setUsuarioId(e.target.value)}
      >
        {usuarios.map((u) => (
          <option key={u.id} value={u.id}>
            @{u.usuario} — {u.nome}
          </option>
        ))}
      </select>
      <label className="al">Tipo</label>
      <div className="aseg">
        {TIPOS.map((t) => (
          <button
            key={t}
            className={tipo === t ? "on" : ""}
            onClick={() => setTipo(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <label className="al">Nome da lista</label>
      <input
        className="ainput"
        placeholder="ex.: Lista Principal"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
      />
      <label className="al">Servidor / URL</label>
      <input
        className="ainput"
        placeholder="http://servidor.exemplo.com:8080"
        value={servidor}
        onChange={(e) => setServidor(e.target.value)}
      />
      <div className="two">
        <div>
          <label className="al">Login da lista</label>
          <input
            className="ainput"
            placeholder="usuário do provedor"
            autoComplete="off"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
          />
        </div>
        <div>
          <label className="al">Senha da lista</label>
          <input
            className="ainput"
            type="password"
            placeholder="••••••"
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>
      </div>
      <label className="al">EPG (opcional)</label>
      <input
        className="ainput"
        placeholder="https://…/epg.xml"
        value={epg}
        onChange={(e) => setEpg(e.target.value)}
      />
      <button
        className="abtn pri"
        style={{ marginTop: 16 }}
        onClick={enviar}
        disabled={pendente || !usuarioId}
      >
        <Icone nome="next" s />
        {pendente ? "Enviando…" : "Enviar para o app do usuário"}
      </button>
    </div>
  );
}

export type LinhaLista = {
  usuarioId: string;
  usuario: string;
  nome: string;
  tipo: string;
  atualizada: string;
  /** Prompt 17: lista cadastrada pelo cliente (sem editar o conteúdo dele). */
  doCliente: boolean;
  nomeLista: string;
  remocaoPedida: boolean;
};

export function TabelaListas({ linhas }: { linhas: LinhaLista[] }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  return (
    <div className="acard np">
      <div className="ach" style={{ padding: "16px 18px 6px" }}>
        <b>Listas enviadas</b>
        <span>{linhas.length} usuários</span>
      </div>
      <table className="atable">
        <thead>
          <tr>
            <th>Usuário</th>
            <th>Tipo</th>
            <th>Atualizada</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {linhas.length ? (
            linhas.map((l) => (
              <LinhaUsuario key={l.usuarioId} usuario={l.usuario}>
                <td>
                  <div className="ucell">
                    <Avatar usuario={l.usuario} nome={l.nome} tam={28} />
                    <b>@{l.usuario}</b>
                  </div>
                </td>
                <td>
                  <span className="ltag">{l.tipo}</span>
                  {l.doCliente && <span className="adesc"> {l.nomeLista}</span>}
                </td>
                <td>{l.atualizada}</td>
                <td className="r">
                  {l.remocaoPedida && (
                    <span className="pill vencendo" style={{ marginRight: 6 }}>
                      Remoção pedida
                    </span>
                  )}
                  {l.doCliente ? (
                    <span className="pill bloqueado">Do cliente</span>
                  ) : (
                    <button
                      className="abtn sm ghost"
                      disabled={pendente}
                      onClick={(e) => {
                        e.stopPropagation();
                        iniciar(async () => {
                          const r = await atualizarLista(l.usuarioId);
                          toast(r.ok ? r.mensagem : r.erro);
                        });
                      }}
                    >
                      Atualizar
                    </button>
                  )}
                </td>
              </LinhaUsuario>
            ))
          ) : (
            <tr>
              <td colSpan={4} className="aempty">
                Nenhuma lista enviada.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
