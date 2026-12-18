"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/icones";
import { useToast } from "@/components/painel/toast";
import { fmtD } from "@/lib/formato";
import { EXTENSAO, NOME_FORMA, TIPOS_FORMA, fmtTamanho, type Plataforma } from "@/lib/versoes";
import {
  AVISO_SEM_LEITOR,
  ErroLeitura,
  fmtDigital,
  fonteDeBlob,
  lerArquivo,
  temLeitor,
  type InfoArquivo,
} from "@/lib/leitor-arquivo";
import {
  alternarForma,
  arquivarVersao,
  criarVersao,
  pedirUrlEnvio,
  publicarVersao,
  salvarForma,
  trocarFormaPrincipal,
} from "./acoes";

/* ------------------------------------------------------------------ */
/* Forma principal (.aseg)                                              */
/* ------------------------------------------------------------------ */
export function FormaPrincipal({
  plataforma,
  nome,
  forma,
  tipos,
}: {
  plataforma: Plataforma;
  nome: string;
  forma: string;
  tipos: string[];
}) {
  const toast = useToast();
  const [atual, setAtual] = useState(forma);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const opcoes = TIPOS_FORMA.filter((t) => tipos.includes(t));

  function escolher(t: string) {
    if (t === atual || pendente) return;
    const antes = atual;
    setAtual(t);
    setErro("");
    iniciar(async () => {
      const r = await trocarFormaPrincipal(plataforma, t);
      if (r.ok) toast(r.mensagem);
      else {
        setAtual(antes);
        setErro(r.erro);
      }
    });
  }

  return (
    <div className="acard">
      <div className="ach">
        <b>Forma principal de instalação</b>
        <span>{nome}</span>
      </div>
      <p className="adesc">É a que o site mostra primeiro e para onde o link fixo /baixar/{plataforma} leva.</p>
      <div className="aseg">
        {opcoes.map((t) => (
          <button key={t} className={t === atual ? "on" : ""} onClick={() => escolher(t)}>
            {NOME_FORMA[t]}
          </button>
        ))}
      </div>
      {erro && (
        <p className="adesc rd-t" role="alert" style={{ marginTop: 10, marginBottom: 0 }}>
          {erro}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Formas de instalação (.arow + .tg)                                   */
/* ------------------------------------------------------------------ */
export type Forma = {
  id: string;
  tipo: string;
  rotulo: string;
  url: string | null;
  tutorial: string;
  imagem: string | null;
  ativo: boolean;
  ordem: number;
};

export function FormasInstalacao({ plataforma, formas }: { plataforma: Plataforma; formas: Forma[] }) {
  const toast = useToast();
  const [, iniciar] = useTransition();
  const [ligadas, setLigadas] = useState<Record<string, boolean>>({});
  const [editando, setEditando] = useState<Forma | null>(null);

  function alternar(f: Forma) {
    const novo = !(ligadas[f.id] ?? f.ativo);
    setLigadas((a) => ({ ...a, [f.id]: novo }));
    iniciar(async () => {
      const r = await alternarForma(f.id, novo);
      if (!r.ok) {
        setLigadas((a) => ({ ...a, [f.id]: !novo }));
        toast(r.erro);
      }
    });
  }

  return (
    <div className="acard">
      <div className="ach">
        <b>Formas de instalação</b>
        <span>o site mostra as ligadas, nesta ordem</span>
      </div>
      {formas.map((f) => {
        const on = ligadas[f.id] ?? f.ativo;
        const link = f.tipo === "arquivo" ? `link fixo /baixar/${plataforma}` : f.url || "sem link";
        return (
          <div className="arow" key={f.id}>
            <span>
              <b>{f.rotulo}</b>
              <span>
                {NOME_FORMA[f.tipo]} · {link} · ordem {f.ordem}
                {f.tutorial ? " · com tutorial" : ""}
              </span>
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button className="abtn sm ghost" onClick={() => setEditando(f)}>
                Editar
              </button>
              <span className={on ? "tg on" : "tg"} role="switch" aria-checked={on} aria-label={f.rotulo} onClick={() => alternar(f)} />
            </span>
          </div>
        );
      })}
      {editando && <ModalForma forma={editando} plataforma={plataforma} fechar={() => setEditando(null)} />}
    </div>
  );
}

function ModalForma({ forma, plataforma, fechar }: { forma: Forma; plataforma: Plataforma; fechar: () => void }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [rotulo, setRotulo] = useState(forma.rotulo);
  const [url, setUrl] = useState(forma.url ?? "");
  const [tutorial, setTutorial] = useState(forma.tutorial);
  const [imagem, setImagem] = useState(forma.imagem ?? "");
  const [ordem, setOrdem] = useState(String(forma.ordem));
  const [erro, setErro] = useState("");

  function salvar() {
    setErro("");
    iniciar(async () => {
      const r = await salvarForma({ id: forma.id, rotulo, url, tutorial, imagem, ordem: Number(ordem) });
      if (r.ok) {
        fechar();
        toast(r.mensagem);
      } else setErro(r.erro);
    });
  }

  return (
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="acard" style={{ width: 480 }}>
        <div className="ach">
          <b>{NOME_FORMA[forma.tipo]}</b>
          <button className="aicon" onClick={fechar} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <label className="al">Rótulo (texto do botão no site)</label>
        <input className="ainput" value={rotulo} onChange={(e) => setRotulo(e.target.value)} autoFocus />
        {forma.tipo === "arquivo" ? (
          <>
            <label className="al">Link</label>
            <input className="ainput" value={`/baixar/${plataforma} (sempre o arquivo publicado mais novo)`} readOnly />
          </>
        ) : (
          <>
            <label className="al">Link</label>
            <input className="ainput" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          </>
        )}
        <label className="al">Tutorial de instalação (um passo por linha)</label>
        <textarea className="ainput" rows={5} value={tutorial} onChange={(e) => setTutorial(e.target.value)} />
        <div className="two">
          <div>
            <label className="al">Imagem de apoio (link, opcional)</label>
            <input className="ainput" placeholder="https://" value={imagem} onChange={(e) => setImagem(e.target.value)} />
          </div>
          <div>
            <label className="al">Ordem</label>
            <input className="ainput" inputMode="numeric" value={ordem} onChange={(e) => setOrdem(e.target.value.replace(/\D/g, ""))} />
          </div>
        </div>
        {erro && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: 8 }}>
            {erro}
          </p>
        )}
        <button className="abtn pri" style={{ width: "100%", marginTop: 12 }} onClick={salvar} disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Histórico de versões (.atable) + Nova versão (modal)                 */
/* ------------------------------------------------------------------ */
export type Versao = {
  id: string;
  versao: string;
  codigo_build: number;
  notas: string;
  obrigatoria: boolean;
  status: string;
  tamanho: number | null;
  sha256: string | null;
  criado_em: string;
  publicada_em: string | null;
  arquivo_removido_em: string | null;
};

const PILULA: Record<string, string> = { publicada: "pill ativo", rascunho: "pill vencendo", arquivada: "pill bloqueado" };

export function HistoricoVersoes({ plataforma, nome, versoes }: { plataforma: Plataforma; nome: string; versoes: Versao[] }) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  const [nova, setNova] = useState(false);

  function agir(acao: () => Promise<{ ok: true; mensagem: string } | { ok: false; erro: string }>) {
    iniciar(async () => {
      const r = await acao();
      toast(r.ok ? r.mensagem : r.erro);
    });
  }

  return (
    <>
      <div className="atool" style={{ marginTop: 16 }}>
        <b style={{ fontSize: 15 }}>Histórico de versões · {nome}</b>
        <span className="sp" />
        <button className="abtn pri" onClick={() => setNova(true)}>
          <Icone nome="plus" s />
          Nova versão
        </button>
      </div>
      <p className="adesc">Guardamos o arquivo da versão publicada e das 2 anteriores. As mais antigas ficam só no histórico.</p>
      <div className="acard np">
        <table className="atable">
          <thead>
            <tr>
              <th>Versão</th>
              <th>Data</th>
              <th>Tamanho</th>
              <th>Status</th>
              <th>Obrigatória</th>
              <th className="r">Ações</th>
            </tr>
          </thead>
          <tbody>
            {versoes.length ? (
              versoes.map((v) => {
                const removido = !!v.arquivo_removido_em;
                return (
                <tr
                  key={v.id}
                  style={{ cursor: "default" }}
                  title={
                    removido
                      ? `Arquivo removido em ${fmtD(v.arquivo_removido_em)}. A versão fica só no histórico.`
                      : v.sha256
                        ? `SHA-256: ${v.sha256}`
                        : "Sem arquivo"
                  }
                >
                  <td>
                    <b>{v.versao}</b> <span style={{ color: "var(--mu)" }}>· build {v.codigo_build}</span>
                  </td>
                  <td>{fmtD(v.publicada_em ?? v.criado_em)}</td>
                  <td>{fmtTamanho(v.tamanho)}</td>
                  <td>
                    <span className={PILULA[v.status]}>{v.status}</span>
                    {removido && (
                      <>
                        {" "}
                        <span className="ltag" title={`Arquivo removido em ${fmtD(v.arquivo_removido_em)}`}>
                          arquivo removido
                        </span>
                      </>
                    )}
                  </td>
                  <td>{v.obrigatoria ? "Sim" : "Não"}</td>
                  <td className="r">
                    <span style={{ display: "inline-flex", gap: 6 }}>
                      {v.status === "rascunho" && (
                        <button className="abtn sm ok" disabled={pendente} onClick={() => agir(() => publicarVersao(v.id, false))}>
                          Publicar
                        </button>
                      )}
                      {v.status === "arquivada" && !removido && (
                        <button
                          className="abtn sm"
                          disabled={pendente}
                          onClick={() => agir(() => publicarVersao(v.id, !!v.publicada_em))}
                        >
                          {v.publicada_em ? "Voltar para esta versão" : "Publicar"}
                        </button>
                      )}
                      {v.status !== "arquivada" && (
                        <button className="abtn sm ghost" disabled={pendente} onClick={() => agir(() => arquivarVersao(v.id))}>
                          Arquivar
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
                );
              })
            ) : (
              <tr style={{ cursor: "default" }}>
                <td colSpan={6} className="aempty">
                  Nenhuma versão enviada para esta plataforma.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {nova && (
        <ModalNovaVersao
          plataforma={plataforma}
          proximoBuild={(versoes[0]?.codigo_build ?? 0) + 1}
          fechar={() => setNova(false)}
        />
      )}
    </>
  );
}

/** Envia o arquivo direto ao R2 pela URL assinada, com progresso. */
function enviarArquivo(url: string, arquivo: File, progresso: (p: number) => void) {
  return new Promise<void>((ok, falhou) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && progresso(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? ok() : falhou(new Error(`O envio falhou (código ${xhr.status}).`)));
    xhr.onerror = () => falhou(new Error("O envio falhou. Confira a internet e tente de novo."));
    xhr.send(arquivo);
  });
}

function ModalNovaVersao({
  plataforma,
  proximoBuild,
  fechar,
}: {
  plataforma: Plataforma;
  proximoBuild: number;
  fechar: () => void;
}) {
  const toast = useToast();
  const ext = EXTENSAO[plataforma];
  const automatico = temLeitor(ext);
  const [versao, setVersao] = useState("");
  const [build, setBuild] = useState(automatico ? "" : String(proximoBuild));
  const [notas, setNotas] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [lido, setLido] = useState<InfoArquivo | null>(null);
  const [lendo, setLendo] = useState(false);
  const [erroArquivo, setErroArquivo] = useState("");
  const [obrigatoria, setObrigatoria] = useState(false);
  const [tambemFiretv, setTambemFiretv] = useState(plataforma === "android");
  const [progresso, setProgresso] = useState<number | null>(null);
  const [etapa, setEtapa] = useState("");
  const [erro, setErro] = useState("");
  const ocupado = etapa !== "" || lendo;
  const podeSalvar = !ocupado && (!automatico || (!!arquivo && !!lido));

  async function escolher(f: File | null) {
    setArquivo(f);
    setErro("");
    setErroArquivo("");
    setLido(null);
    if (!automatico) return;
    setVersao("");
    setBuild("");
    if (!f) return;
    setLendo(true);
    try {
      const info = await lerArquivo(ext, fonteDeBlob(f));
      setLido(info);
      setVersao(info.versao);
      setBuild(String(info.build));
    } catch (e) {
      setErroArquivo(e instanceof ErroLeitura ? e.message : `O arquivo não é um .${ext} válido.`);
    } finally {
      setLendo(false);
    }
  }

  async function salvar(publicar: boolean) {
    if (!podeSalvar) return;
    setErro("");
    try {
      let chave: string | null = null;
      if (arquivo) {
        setEtapa("Preparando o envio…");
        const pedido = await pedirUrlEnvio({
          plataforma,
          versao,
          build: Number(build),
          pacote: lido?.pacote,
          assinatura: lido?.assinatura ?? undefined,
          tambemFiretv,
          nomeArquivo: arquivo.name,
          tamanho: arquivo.size,
        });
        if (!pedido.ok) throw new Error(pedido.erro);
        setEtapa("Enviando o arquivo…");
        setProgresso(0);
        await enviarArquivo(pedido.url, arquivo, setProgresso);
        chave = pedido.chave;
      }
      setEtapa(arquivo ? "Conferindo o arquivo e calculando o SHA-256…" : "Salvando…");
      const r = await criarVersao({
        plataforma,
        versao,
        build: Number(build),
        notas,
        obrigatoria,
        chave,
        publicar,
        tambemFiretv,
      });
      if (!r.ok) throw new Error(r.erro);
      fechar();
      toast(r.mensagem);
    } catch (e) {
      setErro((e as Error).message);
      setEtapa("");
      setProgresso(null);
    }
  }

  return (
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && !ocupado && fechar()}>
      <div className="acard" style={{ width: 480 }}>
        <div className="ach">
          <b>Nova versão</b>
          <button className="aicon" onClick={() => !ocupado && fechar()} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <div className="two">
          <div>
            <label className="al">Versão</label>
            {automatico ? (
              <input className="ainput" placeholder="Lido do arquivo" value={versao} readOnly title="Lido do arquivo" />
            ) : (
              <input className="ainput" placeholder="ex.: 1.2.0" value={versao} onChange={(e) => setVersao(e.target.value.trim())} autoFocus />
            )}
          </div>
          <div>
            <label className="al">Código de build (sempre cresce)</label>
            {automatico ? (
              <input className="ainput" placeholder="Lido do arquivo" value={build} readOnly title="Lido do arquivo" />
            ) : (
              <input className="ainput" inputMode="numeric" value={build} onChange={(e) => setBuild(e.target.value.replace(/\D/g, ""))} />
            )}
          </div>
        </div>
        {automatico ? (
          <p className="adesc" style={{ marginTop: 6, marginBottom: 0 }}>
            Lido do arquivo.
          </p>
        ) : (
          <p className="adesc rd-t" style={{ marginTop: 6, marginBottom: 0 }}>
            {AVISO_SEM_LEITOR}
          </p>
        )}
        <label className="al">O que mudou</label>
        <textarea className="ainput" rows={4} value={notas} onChange={(e) => setNotas(e.target.value)} />
        <label className="al">Arquivo .{ext}</label>
        <input
          className="ainput"
          type="file"
          accept={"." + ext}
          disabled={ocupado}
          onChange={(e) => escolher(e.target.files?.[0] ?? null)}
        />
        {lendo && (
          <p className="adesc" style={{ marginTop: 8, marginBottom: 0 }}>
            Lendo o arquivo…
          </p>
        )}
        {erroArquivo && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: 8, marginBottom: 0 }}>
            {erroArquivo}
          </p>
        )}
        {lido && ext === "exe" && (
          <div style={{ marginTop: 8 }}>
            <div className="kv">
              <span>Produto</span>
              <b>{lido.pacote}</b>
            </div>
          </div>
        )}
        {lido && ext !== "exe" && (
          <div style={{ marginTop: 8 }}>
            <div className="kv">
              <span>Pacote</span>
              <b>{lido.pacote}</b>
            </div>
            <div className="kv">
              <span>minSdkVersion</span>
              <b>{lido.minSdk ?? "—"}</b>
            </div>
            <div className="kv">
              <span>Assinatura ({lido.esquema}) · SHA-256 do certificado</span>
            </div>
            <p className="adesc" style={{ marginTop: 6, marginBottom: 0, wordBreak: "break-all", fontFamily: "monospace" }}>
              {fmtDigital(lido.assinatura ?? "")}
            </p>
          </div>
        )}
        {progresso !== null && (
          <div className="pbar" style={{ marginTop: 10 }}>
            <i style={{ width: `${progresso}%` }} />
          </div>
        )}
        <p className="adesc" style={{ marginTop: 8, marginBottom: 0 }}>
          {etapa
            ? `${etapa}${progresso !== null && progresso < 100 ? ` ${progresso}%` : ""}`
            : automatico
              ? ext === "exe"
                ? "O painel confere de novo, no servidor, a versão, o build e o nome do produto, salva o tamanho e calcula o SHA-256."
                : "O painel confere de novo, no servidor, a versão, o build, o pacote e a assinatura, salva o tamanho e calcula o SHA-256."
              : "O painel confere o formato, salva o tamanho e calcula o SHA-256."}
        </p>
        {plataforma === "android" && (
          <div className="arow">
            <span>
              <b>Usar o mesmo arquivo em Fire TV</b>
              <span>Cria a mesma versão no Fire TV, com cópia própria do arquivo.</span>
            </span>
            <span
              className={tambemFiretv ? "tg on" : "tg"}
              role="switch"
              aria-checked={tambemFiretv}
              aria-label="Usar o mesmo arquivo em Fire TV"
              onClick={() => !ocupado && setTambemFiretv((o) => !o)}
            />
          </div>
        )}
        <div className="arow">
          <span>
            <b>Atualização obrigatória</b>
            <span>O app só abre depois de atualizar para esta versão.</span>
          </span>
          <span
            className={obrigatoria ? "tg on" : "tg"}
            role="switch"
            aria-checked={obrigatoria}
            aria-label="Atualização obrigatória"
            onClick={() => !ocupado && setObrigatoria((o) => !o)}
          />
        </div>
        {obrigatoria && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: 8, marginBottom: 0 }}>
            O app vai bloquear quem estiver abaixo desta versão até atualizar.
          </p>
        )}
        {erro && (
          <p className="adesc rd-t" role="alert" style={{ marginTop: 8, wordBreak: "break-word" }}>
            {erro}
          </p>
        )}
        <div className="two" style={{ marginTop: 12 }}>
          <button className="abtn ghost" style={{ justifyContent: "center" }} onClick={() => salvar(false)} disabled={!podeSalvar}>
            Salvar como rascunho
          </button>
          <button className="abtn pri" style={{ justifyContent: "center" }} onClick={() => salvar(true)} disabled={!podeSalvar}>
            Publicar
          </button>
        </div>
      </div>
    </div>
  );
}
