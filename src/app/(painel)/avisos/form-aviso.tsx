"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/icones";
import { useToast } from "@/components/painel/toast";
import { publicarAviso } from "./acoes";

const PUBLICOS = [
  ["Todos", "todos"],
  ["Vencendo", "vencendo"],
  ["Usuário específico", "usuario"],
] as const;
const TIPOS = [
  ["Informativo", "info"],
  ["Urgente", "urgente"],
] as const;

/** Formulário "Novo aviso" (AV.notices do protótipo). */
export function FormAviso({ usuarios }: { usuarios: { id: string; usuario: string; nome: string }[] }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [titulo, setTitulo] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [publico, setPublico] = useState<(typeof PUBLICOS)[number][1]>("todos");
  const [usuarioId, setUsuarioId] = useState(usuarios[0]?.id ?? "");
  const [tipo, setTipo] = useState<(typeof TIPOS)[number][1]>("info");
  const [push, setPush] = useState(true);

  function publicar() {
    iniciar(async () => {
      const r = await publicarAviso({ titulo, mensagem, publico, usuarioId, tipo, enviarPush: push });
      if (r.ok) {
        toast(r.mensagem);
        setTitulo("");
        setMensagem("");
      } else toast(r.erro);
    });
  }

  return (
    <div className="acard">
      <div className="ach">
        <b>Novo aviso</b>
      </div>
      <label className="al">Título</label>
      <input className="ainput" placeholder="Novidade no VNEXUS TV" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      <label className="al">Mensagem</label>
      <textarea
        className="ainput"
        rows={3}
        style={{ resize: "none" }}
        placeholder="Agora o player tem controle de velocidade em filmes e séries!"
        value={mensagem}
        onChange={(e) => setMensagem(e.target.value)}
      />
      <label className="al">Quem recebe</label>
      <div className="aseg">
        {PUBLICOS.map(([r, v]) => (
          <button key={v} className={publico === v ? "on" : ""} onClick={() => setPublico(v)}>
            {r}
          </button>
        ))}
      </div>
      {publico === "usuario" && (
        <select className="ainput" style={{ marginTop: 8 }} value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)}>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              @{u.usuario} — {u.nome}
            </option>
          ))}
        </select>
      )}
      <label className="al">Tipo</label>
      <div className="aseg">
        {TIPOS.map(([r, v]) => (
          <button key={v} className={tipo === v ? "on" : ""} onClick={() => setTipo(v)}>
            {r}
          </button>
        ))}
      </div>
      <div className="arow">
        <span>
          <b>Enviar também como notificação</b>
          <span>Push no celular e na TV</span>
        </span>
        <span className={push ? "tg on" : "tg"} role="switch" aria-checked={push} onClick={() => setPush(!push)} />
      </div>
      <button className="abtn pri" style={{ marginTop: 14 }} onClick={publicar} disabled={pendente}>
        <Icone nome="bell" s />
        {pendente ? "Publicando…" : "Publicar no app"}
      </button>
    </div>
  );
}
