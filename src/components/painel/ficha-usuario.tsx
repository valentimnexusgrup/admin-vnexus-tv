"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icone } from "@/components/icones";
import { Avatar, Pilula } from "@/components/painel/comuns";
import { BotaoPagamento, BotaoWhatsApp } from "@/components/painel/botoes";
import { useToast } from "@/components/painel/toast";
import { brl, difDias, fmtD, hojeISO, quando, uStatus } from "@/lib/formato";
import {
  alternarBloqueio,
  carregarFicha,
  desconectarAparelho,
  removerLista,
  salvarAnotacoes,
  type Ficha,
} from "@/app/(painel)/acoes-usuarios";
import type { Resultado } from "@/app/(painel)/acoes";

/** Evento disparado pelo tempo real para a gaveta recarregar. */
export const EVENTO_ATUALIZAR = "painel:atualizar";

/** Gaveta lateral (drawerUser do protótipo). Abre em qualquer tela com ?u=usuario. */
export function FichaUsuario({ diasAviso }: { diasAviso: number }) {
  const params = useSearchParams();
  const usuario = params.get("u");
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [pendente, iniciar] = useTransition();
  const atual = useRef<string | null>(null);

  const recarregar = useCallback(async () => {
    if (!usuario) return;
    const f = await carregarFicha(usuario);
    if (atual.current === usuario) setFicha(f);
  }, [usuario]);

  useEffect(() => {
    atual.current = usuario;
    if (!usuario) return;
    let vivo = true;
    carregarFicha(usuario).then((f) => vivo && setFicha(f));
    const ouvir = () => recarregar();
    window.addEventListener(EVENTO_ATUALIZAR, ouvir);
    return () => {
      vivo = false;
      window.removeEventListener(EVENTO_ATUALIZAR, ouvir);
    };
  }, [usuario, recarregar]);

  const fechar = () => {
    const p = new URLSearchParams(params.toString());
    p.delete("u");
    const q = p.toString();
    router.push(q ? `${pathname}?${q}` : pathname);
  };

  if (!usuario || !ficha || ficha.usuario !== usuario) return null;
  const u = ficha;
  const hoje = hojeISO();
  const st = uStatus(u, diasAviso, hoje);
  const d = u.vencimento ? difDias(hoje, u.vencimento) : null;

  const executar = (acao: () => Promise<Resultado>) =>
    iniciar(async () => {
      const r = await acao();
      if (r.ok) {
        if (r.mensagem) toast(r.mensagem);
        await recarregar();
      } else toast(r.erro);
    });

  return (
    <div className="adrawer">
      <div className="adh">
        <Avatar usuario={u.usuario} nome={u.nome} tam={52} />
        <div style={{ flex: 1 }}>
          <b>@{u.usuario}</b>
          <span>
            {u.nome} · cliente desde {fmtD(u.desde)}
          </span>
        </div>
        <button className="aicon" onClick={fechar} aria-label="Fechar">
          <Icone nome="close" s />
        </button>
      </div>

      <div className="adacts">
        <Pilula st={st} />
        <span className="sp" />
        <BotaoWhatsApp usuario={u.usuario} whatsapp={u.whatsapp} />
        <button
          className={u.status === "bloqueado" ? "abtn sm ok" : "abtn sm ghost danger"}
          disabled={pendente}
          onClick={() => executar(() => alternarBloqueio(u.id))}
        >
          {u.status === "bloqueado" ? "Desbloquear" : "Bloquear"}
        </button>
      </div>

      <div className="dsec">
        <h5>Mensalidade</h5>
        <div className="kv">
          <span>Plano</span>
          <b>{u.plano_nome ? `${u.plano_nome} · ${brl(u.plano_preco ?? 0)}` : "—"}</b>
        </div>
        <div className="kv">
          <span>Vencimento</span>
          <b className={st[0] === "vencido" ? "rd-t" : st[0] === "vencendo" ? "am-t" : ""}>
            {d === null ? "—" : `${fmtD(u.vencimento)} (${d >= 0 ? "faltam " + d + " dias" : "há " + -d + " dias"})`}
          </b>
        </div>
        <div className="kv">
          <span>WhatsApp</span>
          <b>{u.whatsapp || "—"}</b>
        </div>
        <BotaoPagamento usuarioId={u.id} className="abtn pri" style={{ width: "100%", marginTop: 10 }}>
          <Icone nome="plus" s />
          Registrar pagamento
        </BotaoPagamento>
      </div>

      <div className="dsec">
        <h5>Lista enviada pelo administrador</h5>
        {u.lista ? (
          <>
            <div className="kv">
              <span>Tipo</span>
              <b>{u.lista.tipo}</b>
            </div>
            <div className="kv">
              <span>Servidor</span>
              <b>{u.lista.servidor}</b>
            </div>
            <div className="kv">
              <span>Login / senha</span>
              <b>{u.lista.temLogin ? "•••••• / ••••••" : "—"}</b>
            </div>
            <div className="two" style={{ marginTop: 8 }}>
              <button className="abtn sm ghost" onClick={() => router.push(`/listas?para=${encodeURIComponent(u.usuario)}`)}>
                Trocar lista
              </button>
              <button className="abtn sm ghost danger" disabled={pendente} onClick={() => executar(() => removerLista(u.id))}>
                Remover
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="adesc" style={{ margin: "0 0 8px" }}>
              Este usuário usa só a própria lista.
            </p>
            <button className="abtn sm" onClick={() => router.push(`/listas?para=${encodeURIComponent(u.usuario)}`)}>
              <Icone nome="plus" s />
              Enviar uma lista
            </button>
          </>
        )}
      </div>

      <div className="dsec">
        <h5>
          Aparelhos ({u.aparelhos.length} de {u.telas})
        </h5>
        {u.aparelhos.length ? (
          u.aparelhos.map((a) => (
            <div className="kv" key={a.id}>
              <span>
                {a.nome}
                <br />
                <small>{a.assistindo ? "assistindo agora" : quando(a.ultimo_acesso, hoje)}</small>
              </span>
              <button className="abtn sm ghost" disabled={pendente} onClick={() => executar(() => desconectarAparelho(a.id))}>
                Desconectar
              </button>
            </div>
          ))
        ) : (
          <p className="adesc" style={{ margin: 0 }}>
            Nenhum aparelho conectado agora.
          </p>
        )}
      </div>

      <div className="dsec">
        <h5>Últimos pagamentos</h5>
        {u.pagamentos.length ? (
          u.pagamentos.map((p) => (
            <div className="kv" key={p.id}>
              <span>
                {fmtD(p.pago_em)} · {p.forma}
              </span>
              <b>{brl(p.valor)}</b>
            </div>
          ))
        ) : (
          <p className="adesc" style={{ margin: 0 }}>
            Sem pagamentos registrados.
          </p>
        )}
      </div>

      <div className="dsec">
        <h5>Anotações</h5>
        <Anotacoes key={u.id} usuarioId={u.id} inicial={u.observacoes} />
      </div>
    </div>
  );
}

/** Anotações salvas no banco ao sair do campo (perfis.observacoes). */
function Anotacoes({ usuarioId, inicial }: { usuarioId: string; inicial: string }) {
  const toast = useToast();
  const [texto, setTexto] = useState(inicial);
  const salvo = useRef(inicial);
  return (
    <textarea
      className="ainput"
      rows={2}
      style={{ resize: "none" }}
      placeholder="Ex.: paga sempre no dia 5, indicado pelo Pedro…"
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={async () => {
        if (texto === salvo.current) return;
        const r = await salvarAnotacoes(usuarioId, texto);
        if (r.ok) salvo.current = texto;
        else toast(r.erro);
      }}
    />
  );
}
