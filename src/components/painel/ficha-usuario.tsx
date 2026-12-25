"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icone } from "@/components/icones";
import { Avatar, Pilula } from "@/components/painel/comuns";
import { BotaoPagamento, BotaoWhatsApp } from "@/components/painel/botoes";
import { useToast } from "@/components/painel/toast";
import { FalhasFicha } from "@/components/painel/falhas-ficha";
import { ConexaoFicha } from "@/components/painel/conexao-ficha";
import { brl, difDias, fmtD, hojeISO, quando, SO_CLIENTE, ST_ADMIN, uStatus } from "@/lib/formato";
import {
  alternarBloqueio,
  carregarFicha,
  desconectarAparelho,
  excluirConta,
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
  const [excluindo, setExcluindo] = useState(false);
  const [desconectar, setDesconectar] = useState<{ id: string; nome: string } | null>(null);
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
    // Igual ao protótipo: a gaveta some na hora (sem esperar a troca de endereço).
    setFicha(null);
    const p = new URLSearchParams(params.toString());
    p.delete("u");
    const q = p.toString();
    router.push(q ? `${pathname}?${q}` : pathname);
  };

  if (!usuario || !ficha || ficha.usuario !== usuario) return null;
  const u = ficha;
  const hoje = hojeISO();
  const st = u.admin ? ST_ADMIN : uStatus(u, diasAviso, hoje);
  const soCliente = u.admin ? SO_CLIENTE : undefined;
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
            {u.nome} · {u.admin ? "administrador" : "cliente"} desde {fmtD(u.desde)}
          </span>
        </div>
        <button className="aicon" onClick={fechar} aria-label="Fechar">
          <Icone nome="close" s />
        </button>
      </div>

      <div className="adacts" style={u.admin ? { flexWrap: "wrap" } : undefined}>
        <Pilula st={st} />
        <span className="sp" />
        <BotaoWhatsApp usuario={u.usuario} whatsapp={u.whatsapp} />
        <button
          className={u.status === "bloqueado" ? "abtn sm ok" : "abtn sm ghost danger"}
          disabled={pendente || u.admin}
          title={soCliente}
          onClick={() => executar(() => alternarBloqueio(u.id))}
        >
          {u.status === "bloqueado" ? "Desbloquear" : "Bloquear"}
        </button>
        {(u.status === "bloqueado" || u.admin) && (
          <button className="abtn sm ghost danger" disabled={pendente || u.admin} title={soCliente} onClick={() => setExcluindo(true)}>
            Excluir conta
          </button>
        )}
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
        <BotaoPagamento usuarioId={u.id} className="abtn pri" style={{ width: "100%", marginTop: 10 }} desligado={soCliente}>
          <Icone nome="plus" s />
          Registrar pagamento
        </BotaoPagamento>
      </div>

      <div className="dsec">
        <h5>{u.lista?.origem === "usuario" ? "Lista cadastrada pelo cliente" : "Lista enviada pelo administrador"}</h5>
        {u.lista ? (
          <>
            {u.lista.pedido_remocao_em && (
              <p className="adesc" style={{ margin: "0 0 8px" }}>
                <span className="pill vencendo" style={{ marginRight: 6 }}>
                  Remoção pedida
                </span>
                O cliente pediu a remoção desta lista em {fmtD(u.lista.pedido_remocao_em)}.
              </p>
            )}
            <div className="kv">
              <span>Nome</span>
              <b>{u.lista.nome}</b>
            </div>
            <div className="kv">
              <span>Tipo</span>
              <b>{u.lista.tipo}</b>
            </div>
            {u.lista.campos.map((c) => (
              <div className="kv" key={c.rotulo}>
                <span>{c.rotulo}</span>
                <b>{c.valor}</b>
              </div>
            ))}
            <div className="kv">
              <span>Atualizada em</span>
              <b>{fmtD(u.lista.atualizada_em)}</b>
            </div>
            {u.lista.origem === "admin" ? (
              <div className="two" style={{ marginTop: 8 }}>
                <button className="abtn sm ghost" onClick={() => router.push(`/listas?para=${encodeURIComponent(u.usuario)}`)}>
                  Trocar lista
                </button>
                <button className="abtn sm ghost danger" disabled={pendente} onClick={() => executar(() => removerLista(u.id))}>
                  {u.lista.pedido_remocao_em ? "Remover lista" : "Remover"}
                </button>
              </div>
            ) : null}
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
          Aparelhos ({u.admin ? `${u.aparelhos.length}, sem limite` : `${u.aparelhos.length} de ${u.telas}`})
        </h5>
        {u.aparelhos.length ? (
          u.aparelhos.map((a) => (
            <div className="kv" key={a.id}>
              <span>
                {a.nome}
                <br />
                <small>
                  {a.assistindo ? "assistindo agora" : `último acesso ${quando(a.ultimo_acesso, hoje)}`}
                  {a.versao_app ? ` · app ${a.versao_app}` : ""}
                </small>
              </span>
              <button className="abtn sm ghost" disabled={pendente} onClick={() => setDesconectar({ id: a.id, nome: a.nome })}>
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

      <div className="dsec">
        <h5>Sugestões e problemas</h5>
        <div className="kv">
          <span>
            Sugestões: {u.sugestoes} ({u.sugestoes_nao_lidas} {u.sugestoes_nao_lidas === 1 ? "não lida" : "não lidas"})
          </span>
          <button className="abtn sm ghost" onClick={() => router.push(`/sugestoes?cliente=${encodeURIComponent(u.usuario)}`)}>
            Ver
          </button>
        </div>
      </div>

      <FalhasFicha key={`falhas-${u.id}`} usuarioId={u.id} usuario={u.usuario} nome={u.nome} />
      <ConexaoFicha key={`conexao-${u.id}`} usuarioId={u.id} nome={u.nome || `@${u.usuario}`} />
      {desconectar && (
        <div className="amodal" onClick={(e) => e.target === e.currentTarget && !pendente && setDesconectar(null)}>
          <div className="acard" style={{ width: 440 }}>
            <div className="ach">
              <b>Desconectar aparelho</b>
              <button className="aicon" onClick={() => setDesconectar(null)} disabled={pendente} aria-label="Fechar">
                <Icone nome="close" s />
              </button>
            </div>
            <p className="adesc" style={{ margin: "0 0 14px" }}>
              <b>{desconectar.nome}</b>
              <br />
              O aparelho sai da conta. Se a pessoa entrar de novo nele, ele volta a ocupar uma tela.
            </p>
            <div className="two">
              <button className="abtn ghost" onClick={() => setDesconectar(null)} disabled={pendente}>
                Cancelar
              </button>
              <button
                className="abtn ghost danger"
                disabled={pendente}
                onClick={() => {
                  const id = desconectar.id;
                  executar(async () => {
                    const r = await desconectarAparelho(id);
                    setDesconectar(null);
                    return r;
                  });
                }}
              >
                {pendente ? "Desconectando…" : "Desconectar"}
              </button>
            </div>
          </div>
        </div>
      )}
      {excluindo && (
        <ModalExcluir
          ficha={u}
          fechar={() => setExcluindo(false)}
          excluida={(msg) => {
            setExcluindo(false);
            toast(msg);
            fechar();
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/**
 * Confirmação de "Excluir conta" (função pedida pelo Eliel; não existe no protótipo).
 * Usa só componentes do painel: .amodal, .acard, .al, .ainput, .arow, .abtn.
 */
function ModalExcluir({
  ficha,
  fechar,
  excluida,
}: {
  ficha: Ficha;
  fechar: () => void;
  excluida: (mensagem: string) => void;
}) {
  const [pendente, iniciar] = useTransition();
  const [apagarPags, setApagarPags] = useState(false);
  const [digitado, setDigitado] = useState("");
  const [erro, setErro] = useState("");
  const confere = digitado.trim().toLowerCase().replace(/^@/, "") === ficha.usuario;
  const n = ficha.pagamentos_qtd;

  const alvo = typeof document !== "undefined" ? document.querySelector(".adm") : null;
  if (!alvo) return null;
  return createPortal(
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && !pendente && fechar()}>
      <div className="acard" style={{ width: 440 }}>
        <div className="ach">
          <b>Excluir conta de @{ficha.usuario}</b>
          <button className="aicon" onClick={fechar} disabled={pendente} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <p className="adesc" style={{ margin: 0 }}>
          Essa ação não pode ser desfeita. Serão apagados o login, o perfil, a mensalidade, as listas e os aparelhos. Se o app
          estiver aberto, ele é desconectado na hora.
        </p>
        <label className="arow" style={{ cursor: "pointer" }}>
          <span>
            <b>
              Apagar também os pagamentos ({n} {n === 1 ? "pagamento" : "pagamentos"} · {brl(ficha.pagamentos_total)})
            </b>
            <span>
              Desmarcado: os pagamentos continuam no histórico como @{ficha.usuario} (excluído) e os totais recebidos não
              mudam.
            </span>
          </span>
          <input type="checkbox" checked={apagarPags} onChange={(e) => setApagarPags(e.target.checked)} />
        </label>
        <label className="al">Digite o nome de usuário para confirmar</label>
        <input
          className="ainput"
          placeholder={ficha.usuario}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
          value={digitado}
          onChange={(e) => setDigitado(e.target.value)}
        />
        {erro && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: 10, marginBottom: 0 }}>
            {erro}
          </p>
        )}
        <button
          className="abtn ghost danger"
          style={{ width: "100%", marginTop: 14 }}
          disabled={!confere || pendente}
          onClick={() =>
            iniciar(async () => {
              setErro("");
              const r = await excluirConta(ficha.id, apagarPags, digitado);
              if (r.ok) excluida(r.mensagem);
              else setErro(r.erro);
            })
          }
        >
          {pendente ? "Excluindo…" : "Excluir definitivamente"}
        </button>
      </div>
    </div>,
    alvo,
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
