"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/components/painel/toast";
import { Icone } from "@/components/icones";
import { convidarAdmin, salvarConfig } from "./acoes";

type Cfg = Record<string, string>;

const REGRAS: [string, string, string, number[]][] = [
  ["Avisar antes de vencer", "dias_aviso_vencimento", "dias antes", [1, 3, 5, 7]],
  ["Tolerância depois do vencimento", "tolerancia_dias", "dias", [0, 1, 2, 3]],
  ["Funcionar sem internet com o servidor por", "horas_offline", "horas", [24, 48, 72]],
  ["Telas por usuário (padrão)", "telas_padrao", "telas", [1, 2, 3]],
];

/** Configurações do app (AV.config do protótipo). */
export function FormConfig({ cfg, administradores, chaveListas }: { cfg: Cfg; administradores: string; chaveListas: string }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [v, setV] = useState<Cfg>({
    ...cfg,
    novos_cadastros: cfg.novos_cadastros ?? "true",
    avisar_admin_cadastro: cfg.avisar_admin_cadastro ?? "true",
    admin_2fa: cfg.admin_2fa ?? "true",
  });
  const [convidando, setConvidando] = useState(false);
  const muda = (k: string, valor: string) => setV((x) => ({ ...x, [k]: valor }));
  const liga = (k: string) => muda(k, v[k] === "true" ? "false" : "true");

  /** Como no protótipo: dias/horas/telas e manutenção valem na hora. */
  function gravarJa(valores: Cfg, msg: string, desfazer: Cfg) {
    setV((x) => ({ ...x, ...valores }));
    iniciar(async () => {
      const r = await salvarConfig(valores, msg);
      if (r.ok) toast(r.mensagem);
      else {
        setV((x) => ({ ...x, ...desfazer }));
        toast(r.erro);
      }
    });
  }

  function salvarTudo() {
    iniciar(async () => {
      const r = await salvarConfig(
        {
          whatsapp_suporte: (v.whatsapp_suporte ?? "").replace(/\D/g, ""),
          mensagem_aguardando: v.mensagem_aguardando ?? "",
          versao_minima: v.versao_minima ?? "",
          novos_cadastros: v.novos_cadastros,
          avisar_admin_cadastro: v.avisar_admin_cadastro,
          admin_2fa: v.admin_2fa,
        },
        "Configurações salvas e enviadas ao app",
      );
      toast(r.ok ? r.mensagem : r.erro);
    });
  }

  const manut = v.manutencao === "true";

  return (
    <div className="agrid g2">
      <div className="acard">
        <div className="ach">
          <b>Contato e suporte</b>
        </div>
        <label className="al">WhatsApp do suporte (botão no celular e QR Code na TV)</label>
        <input className="ainput" inputMode="tel" value={v.whatsapp_suporte ?? ""} onChange={(e) => muda("whatsapp_suporte", e.target.value)} />
        <label className="al">Mensagem da tela &quot;aguardando liberação&quot;</label>
        <textarea
          className="ainput"
          rows={2}
          style={{ resize: "none" }}
          value={v.mensagem_aguardando ?? ""}
          onChange={(e) => muda("mensagem_aguardando", e.target.value)}
        />
        <div className="ach" style={{ marginTop: 22 }}>
          <b>Regras de acesso</b>
        </div>
        {REGRAS.map(([rotulo, k, unidade, opcoes]) => (
          <div className="arow" key={k}>
            <span>
              <b>{rotulo}</b>
              <span>{unidade}</span>
            </span>
            <div className="aseg sm">
              {opcoes.map((o) => (
                <button
                  key={o}
                  className={v[k] === String(o) ? "on" : ""}
                  onClick={() => v[k] !== String(o) && gravarJa({ [k]: String(o) }, "Atualizado no app", { [k]: v[k] })}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="acard">
        <div className="ach">
          <b>Aplicativo</b>
        </div>
        <div className={manut ? "arow warn" : "arow"}>
          <span>
            <b>Modo manutenção</b>
            <span>Bloqueia o app para todos com uma mensagem</span>
          </span>
          <span
            className={manut ? "tg on" : "tg"}
            role="switch"
            aria-checked={manut}
            onClick={() =>
              gravarJa(
                { manutencao: manut ? "false" : "true" },
                manut ? "Modo manutenção desativado" : "Modo manutenção ATIVADO no app",
                { manutencao: v.manutencao },
              )
            }
          />
        </div>
        <div className="arow">
          <span>
            <b>Versão mínima obrigatória</b>
            <span>Quem estiver abaixo é obrigado a atualizar</span>
          </span>
          <input
            className="ainput"
            style={{ width: 110, textAlign: "center" }}
            value={v.versao_minima ?? ""}
            onChange={(e) => muda("versao_minima", e.target.value)}
          />
        </div>
        <Chave rotulo="Novos cadastros" ajuda="Permitir criar conta pelo app" on={v.novos_cadastros === "true"} mudar={() => liga("novos_cadastros")} />
        <Chave
          rotulo="Avisar o administrador"
          ajuda="Notificação a cada novo cadastro"
          on={v.avisar_admin_cadastro === "true"}
          mudar={() => liga("avisar_admin_cadastro")}
        />
        <div className="ach" style={{ marginTop: 22 }}>
          <b>Segurança do painel</b>
        </div>
        <Chave
          rotulo="Verificação em duas etapas"
          ajuda="Código no celular ao entrar no painel"
          on={v.admin_2fa === "true"}
          mudar={() => liga("admin_2fa")}
        />
        <div className="arow">
          <span>
            <b>Administradores</b>
            <span>{administradores}</span>
          </span>
          <button className="abtn sm ghost" onClick={() => setConvidando(true)}>
            Convidar
          </button>
        </div>
        <div className={chaveListas === "não" ? "arow warn" : "arow"}>
          <span>
            <b>Chave das listas</b>
            <span>
              confere com as listas salvas: <b style={{ display: "inline" }}>{chaveListas}</b>
            </span>
          </span>
        </div>
        <button className="abtn pri" style={{ marginTop: 14 }} onClick={salvarTudo} disabled={pendente}>
          Salvar configurações
        </button>
      </div>
      {convidando && <ModalConvidar fechar={() => setConvidando(false)} />}
    </div>
  );
}

function Chave({ rotulo, ajuda, on, mudar }: { rotulo: string; ajuda: string; on: boolean; mudar: () => void }) {
  return (
    <div className="arow">
      <span>
        <b>{rotulo}</b>
        <span>{ajuda}</span>
      </span>
      <span className={on ? "tg on" : "tg"} role="switch" aria-checked={on} onClick={mudar} />
    </div>
  );
}

function ModalConvidar({ fechar }: { fechar: () => void }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [nome, setNome] = useState("");
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  return (
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="acard" style={{ width: 440 }}>
        <div className="ach">
          <b>Convidar administrador</b>
          <button className="aicon" onClick={fechar} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <label className="al">Nome</label>
        <input className="ainput" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        <div className="two">
          <div>
            <label className="al">Usuário</label>
            <input
              className="ainput"
              autoCapitalize="none"
              spellCheck={false}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/\s+/g, "."))}
            />
          </div>
          <div>
            <label className="al">Senha inicial</label>
            <input className="ainput" type="password" autoComplete="new-password" placeholder="mínimo 8" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
        </div>
        <p className="adesc" style={{ marginTop: 12 }}>
          A pessoa entra no painel com este usuário e senha e cadastra a verificação em duas etapas no primeiro acesso.
        </p>
        {erro && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: -6 }}>
            {erro}
          </p>
        )}
        <button
          className="abtn pri"
          style={{ width: "100%", marginTop: 6 }}
          disabled={pendente}
          onClick={() =>
            iniciar(async () => {
              setErro("");
              const r = await convidarAdmin({ nome, usuario, senha });
              if (r.ok) {
                fechar();
                toast(r.mensagem);
              } else setErro(r.erro);
            })
          }
        >
          {pendente ? "Criando…" : "Criar administrador"}
        </button>
      </div>
    </div>
  );
}
