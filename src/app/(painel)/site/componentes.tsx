"use client";

import { useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Icone } from "@/components/icones";
import { useToast } from "@/components/painel/toast";
import { fmtD } from "@/lib/formato";
import {
  APARELHOS_PADRAO,
  FAQ_PADRAO,
  LIMITES,
  PRIVACIDADE_PADRAO,
  ROTULOS,
  SITE_URL_PUBLICO,
  SUGESTAO_AVISO_CONEXAO,
  TERMOS_PADRAO,
  TEXTOS_PADRAO,
  WHATSAPP_MENSAGEM_PADRAO,
  cnpjValido,
  emailValido,
  fmtCnpj,
  fmtTelefone,
  limiteDoCampo,
  linkDoYoutube,
  mmss,
  type Aparelho,
  type Empresa,
  type TextosSite,
} from "@/lib/site-padrao";
import type { ConteudoSite, PerguntaSalva } from "@/lib/site-dados";
import type { Resultado } from "../acoes";
import {
  descartarRascunho,
  publicarRascunho,
  salvarAparelhos,
  salvarContato,
  salvarEmpresa,
  salvarFaq,
  salvarPagina,
  salvarRascunho,
  type Documento,
  type PerguntaEditada,
} from "./acoes";

/** Número do protótipo (WA). */
const WHATSAPP_PROTOTIPO = "5591986161990";

const ABAS = ["Página", "Perguntas frequentes", "Aparelhos", "Contato e Downloader", "Termos e Privacidade", "Dados da empresa"] as const;
type Aba = (typeof ABAS)[number];

type Props = {
  conteudo: ConteudoSite;
  faq: PerguntaSalva[];
  aparelhos: (Aparelho & { atualizado_em: string | null })[];
  whatsapp: string;
};

/* ------------------------------------------------------------------ */
/* Peças comuns                                                        */
/* ------------------------------------------------------------------ */

const temHtml = (v: string) => /[<>]/.test(v);

/** Campo de texto com "Restaurar texto do protótipo", aviso de HTML e limite de caracteres. */
function Campo({
  rotulo,
  valor,
  padrao,
  limite,
  mudar,
  linhas,
  ajuda,
  modo,
}: {
  rotulo: string;
  valor: string;
  padrao: string | null;
  limite: number;
  mudar: (v: string) => void;
  linhas?: number;
  ajuda?: ReactNode;
  modo?: "numeric" | "tel" | "email";
}) {
  const longo = limite >= LIMITES.aviso_conexao || valor.length > limite * 0.8;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        <label className="al" style={{ flex: 1 }}>
          {rotulo}
        </label>
        {padrao !== null && (
          <button
            type="button"
            className="abtn sm ghost"
            style={{ marginBottom: 4 }}
            disabled={valor === padrao}
            onClick={() => mudar(padrao)}
          >
            Restaurar texto do protótipo
          </button>
        )}
      </div>
      {linhas ? (
        <textarea
          className="ainput"
          rows={linhas}
          style={{ resize: "vertical" }}
          value={valor}
          onChange={(e) => mudar(e.target.value)}
        />
      ) : (
        <input className="ainput" inputMode={modo} value={valor} onChange={(e) => mudar(e.target.value)} />
      )}
      {temHtml(valor) && (
        <p className="adesc rd-t" role="alert" style={{ margin: "6px 0 0" }}>
          Não use HTML (os sinais &lt; e &gt;). Para negrito, escreva **texto**.
        </p>
      )}
      {(ajuda || longo) && (
        <p className="adesc" style={{ margin: "6px 0 0", display: "flex", gap: 10 }}>
          <span style={{ flex: 1 }}>{ajuda}</span>
          {longo && (
            <span className={valor.length > limite ? "rd-t" : ""}>
              {valor.length} / {limite}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

function BotaoSalvar({ salvar, pendente }: { salvar: () => void; pendente: boolean }) {
  return (
    <button className="abtn pri" style={{ marginTop: 14 }} onClick={salvar} disabled={pendente}>
      {pendente ? "Salvando…" : "Salvar e publicar"}
    </button>
  );
}

/** Executa um "Salvar e publicar" e mostra o toast. */
function useSalvar() {
  const toast = useToast();
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const salvar = (acao: () => Promise<Resultado>) =>
    iniciar(async () => {
      const r = await acao();
      toast(r.ok ? r.mensagem : r.erro);
      if (r.ok) router.refresh();
    });
  return { pendente, salvar };
}

/* ------------------------------------------------------------------ */
/* Tela                                                                */
/* ------------------------------------------------------------------ */

export function TelaSite({ conteudo, faq, aparelhos, whatsapp }: Props) {
  const [aba, setAba] = useState<Aba>("Página");
  // Os rascunhos ficam aqui em cima: trocar de aba não perde o que foi digitado.
  const [textos, setTextos] = useState<TextosSite>(conteudo.textos);
  const [perguntas, setPerguntas] = useState<PerguntaEditada[]>(
    faq.map((f) => ({ id: f.id, pergunta: f.pergunta, resposta: f.resposta, ativo: f.ativo })),
  );
  const [devs, setDevs] = useState<Dev[]>(aparelhos.map(paraDev));
  const [contato, setContato] = useState({
    whatsapp,
    mensagem: conteudo.whatsapp_mensagem,
    codigo: conteudo.downloader_codigo ?? "",
  });
  // Rascunho em edição: o salvo, ou uma cópia do publicado quando não há rascunho.
  const [docs, setDocs] = useState({
    termos: conteudo.termos_rascunho ?? conteudo.termos,
    privacidade: conteudo.privacidade_rascunho ?? conteudo.privacidade,
  });
  const [empresa, setEmpresa] = useState<Empresa>(conteudo.textos.empresa);

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <p className="adesc" style={{ margin: 0, flex: 1 }}>
          Conteúdo do site público do VNEXUS TV. As mudanças aparecem no site em até 1 minuto.
        </p>
        <a className="abtn ghost" href={SITE_URL_PUBLICO} target="_blank" rel="noreferrer">
          <Icone nome="globe" s />
          Ver o site
        </a>
      </div>
      <div className="aseg" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        {ABAS.map((a) => (
          <button key={a} className={a === aba ? "on" : ""} onClick={() => setAba(a)}>
            {a}
          </button>
        ))}
      </div>

      {aba === "Página" && <AbaPagina textos={textos} setTextos={setTextos} />}
      {aba === "Perguntas frequentes" && <AbaFaq perguntas={perguntas} setPerguntas={setPerguntas} />}
      {aba === "Aparelhos" && <AbaAparelhos devs={devs} setDevs={setDevs} />}
      {aba === "Contato e Downloader" && <AbaContato contato={contato} setContato={setContato} />}
      {aba === "Termos e Privacidade" && (
        <AbaDocumentos
          docs={docs}
          setDocs={setDocs}
          conteudo={conteudo}
        />
      )}
      {aba === "Dados da empresa" && <AbaEmpresa empresa={empresa} setEmpresa={setEmpresa} whatsapp={whatsapp} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Página                                                           */
/* ------------------------------------------------------------------ */

type Caminho = (string | number)[];

function pega(obj: unknown, c: Caminho): string {
  let v: unknown = obj;
  for (const k of c) v = (v as Record<string | number, unknown>)?.[k];
  return typeof v === "string" ? v : "";
}

function poe<T>(obj: T, c: Caminho, valor: string): T {
  const novo = structuredClone(obj);
  let alvo = novo as unknown as Record<string | number, unknown>;
  for (const k of c.slice(0, -1)) alvo = alvo[k] as Record<string | number, unknown>;
  alvo[c[c.length - 1]] = valor;
  return novo;
}

const SECOES: { titulo: string; campos: [string, Caminho][]; ajuda?: string }[] = [
  {
    titulo: "Topo",
    campos: [
      ["Selo", ["secoes", "topo", "selo"]],
      ["Título", ["secoes", "topo", "titulo"]],
      ["Título em destaque", ["secoes", "topo", "titulo_destaque"]],
      ["Texto", ["secoes", "topo", "texto"]],
      ["Botão principal", ["secoes", "topo", "botao_principal"]],
      ["Botão secundário", ["secoes", "topo", "botao_secundario"]],
      ["Selo 1", ["secoes", "topo", "selos", 0]],
      ["Selo 2", ["secoes", "topo", "selos", 1]],
      ["Selo 3", ["secoes", "topo", "selos", 2]],
    ],
  },
  {
    titulo: "Downloads",
    ajuda: "Os cartões de aparelho ficam na aba Aparelhos.",
    campos: [
      ["Título", ["secoes", "downloads", "titulo"]],
      ["Texto", ["secoes", "downloads", "texto"]],
      ["Aviso de segurança", ["secoes", "downloads", "aviso"]],
      ["Aviso sobre a conexão", ["secoes", "downloads", "aviso_conexao"]],
    ],
  },
  {
    titulo: "Como funciona",
    campos: [
      ["Título", ["secoes", "como_funciona", "titulo"]],
      ...[0, 1, 2].flatMap((i): [string, Caminho][] => [
        [`Passo ${i + 1} · ícone`, ["secoes", "como_funciona", "passos", i, "icone"]],
        [`Passo ${i + 1} · título`, ["secoes", "como_funciona", "passos", i, "titulo"]],
        [`Passo ${i + 1} · texto`, ["secoes", "como_funciona", "passos", i, "texto"]],
      ]),
    ],
  },
  {
    titulo: "Recursos",
    campos: [0, 1, 2, 3, 4, 5].flatMap((i): [string, Caminho][] => [
      [`Cartão ${i + 1} · título`, ["secoes", "recursos", i, "titulo"]],
      [`Cartão ${i + 1} · texto`, ["secoes", "recursos", i, "texto"]],
    ]),
  },
  {
    titulo: "Planos",
    ajuda: "Os preços, dias e telas continuam vindo da tela Planos.",
    campos: [
      ["Título", ["secoes", "planos", "titulo"]],
      ["Texto", ["secoes", "planos", "texto"]],
      ["Benefício 1", ["secoes", "planos", "beneficios", 0]],
      ["Benefício 2", ["secoes", "planos", "beneficios", 1]],
      ["Benefício 3", ["secoes", "planos", "beneficios", 2]],
      ["Botão", ["secoes", "planos", "botao"]],
    ],
  },
  {
    titulo: "Dúvidas",
    ajuda: "As perguntas ficam na aba Perguntas frequentes.",
    campos: [["Título", ["secoes", "duvidas", "titulo"]]],
  },
  {
    titulo: "Chamada final",
    ajuda: "O número do WhatsApp aparece depois do texto.",
    campos: [
      ["Título", ["secoes", "chamada", "titulo"]],
      ["Texto", ["secoes", "chamada", "texto"]],
      ["Botão", ["secoes", "chamada", "botao"]],
    ],
  },
  { titulo: "Rodapé", campos: [["Aviso legal", ["secoes", "rodape", "aviso_legal"]]] },
  {
    titulo: "Google",
    ajuda: "Título e descrição que aparecem na busca do Google.",
    campos: [
      ["Título", ["seo", "titulo"]],
      ["Descrição", ["seo", "descricao"]],
    ],
  },
];

function AbaPagina({ textos, setTextos }: { textos: TextosSite; setTextos: (f: (t: TextosSite) => TextosSite) => void }) {
  const { pendente, salvar } = useSalvar();
  return (
    <>
      <div className="agrid g2">
        {SECOES.map((s) => (
          <div className="acard" key={s.titulo}>
            <div className="ach">
              <b>{s.titulo}</b>
            </div>
            {s.ajuda && (
              <p className="adesc" style={{ margin: 0 }}>
                {s.ajuda}
              </p>
            )}
            {s.campos.map(([rotulo, c]) => {
              const chave = String(c.findLast((k) => typeof k === "string"));
              const limite = limiteDoCampo(chave);
              const conexao = chave === "aviso_conexao";
              return (
                <Campo
                  key={c.join(".")}
                  rotulo={rotulo || ROTULOS[chave]}
                  valor={pega(textos, c)}
                  padrao={conexao ? null : pega(TEXTOS_PADRAO, c)}
                  limite={limite}
                  linhas={limite >= LIMITES.medio || conexao ? 3 : undefined}
                  mudar={(v) => setTextos((t) => poe(t, c, v))}
                  ajuda={
                    conexao ? (
                      <>
                        Aparece no site perto dos botões de download. Deixe vazio para não mostrar.
                        <br />
                        Sugestão: {SUGESTAO_AVISO_CONEXAO}{" "}
                        <button
                          type="button"
                          className="abtn sm ghost"
                          style={{ marginTop: 6 }}
                          disabled={pega(textos, c) === SUGESTAO_AVISO_CONEXAO}
                          onClick={() => setTextos((t) => poe(t, c, SUGESTAO_AVISO_CONEXAO))}
                        >
                          Usar a sugestão
                        </button>
                      </>
                    ) : undefined
                  }
                />
              );
            })}
          </div>
        ))}
      </div>
      <BotaoSalvar pendente={pendente} salvar={() => salvar(() => salvarPagina(textos))} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Perguntas frequentes                                             */
/* ------------------------------------------------------------------ */

function AbaFaq({
  perguntas,
  setPerguntas,
}: {
  perguntas: PerguntaEditada[];
  setPerguntas: (f: (p: PerguntaEditada[]) => PerguntaEditada[]) => void;
}) {
  const { pendente, salvar } = useSalvar();
  const [editando, setEditando] = useState<number | "nova" | null>(null);

  const mover = (i: number, d: -1 | 1) =>
    setPerguntas((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  return (
    <>
      <div className="acard">
        <div className="ach">
          <b>Perguntas frequentes</b>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              className="abtn sm ghost"
              onClick={() =>
                // Troca a lista inteira; as perguntas atuais saem no próximo "Salvar e publicar".
                setPerguntas(() => FAQ_PADRAO.map((f) => ({ id: null, pergunta: f.pergunta, resposta: f.resposta, ativo: true })))
              }
            >
              Restaurar perguntas do protótipo
            </button>
            <button className="abtn sm" onClick={() => setEditando("nova")}>
              <Icone nome="plus" s />
              Nova pergunta
            </button>
          </div>
        </div>
        <p className="adesc" style={{ margin: 0 }}>
          Só as perguntas ligadas aparecem no site, nesta ordem.
        </p>
        <table className="atable">
          <thead>
            <tr>
              <th>Pergunta</th>
              <th>Ligada</th>
              <th className="r">Ações</th>
            </tr>
          </thead>
          <tbody>
            {perguntas.map((f, i) => (
              <tr key={(f.id ?? "n") + i} onClick={() => setEditando(i)}>
                <td>
                  <b>{f.pergunta}</b>
                  <br />
                  <span className="muted">{f.resposta.length > 90 ? f.resposta.slice(0, 90) + "…" : f.resposta}</span>
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  {/* .tg precisa estar num container flex (como no protótipo) para ter largura dentro da célula. */}
                  <span style={{ display: "inline-flex" }}>
                    <span
                      className={f.ativo ? "tg on" : "tg"}
                      role="switch"
                      aria-checked={f.ativo}
                      aria-label="Pergunta ligada"
                      onClick={() => setPerguntas((l) => l.map((x, k) => (k === i ? { ...x, ativo: !x.ativo } : x)))}
                    />
                  </span>
                </td>
                <td className="r" onClick={(e) => e.stopPropagation()}>
                  <span style={{ display: "inline-flex", gap: 6 }}>
                    <button className="aicon" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}>
                      <Icone nome="chup" s />
                    </button>
                    <button className="aicon" aria-label="Descer" disabled={i === perguntas.length - 1} onClick={() => mover(i, 1)}>
                      <Icone nome="chdn" s />
                    </button>
                    <button className="abtn sm ghost" onClick={() => setEditando(i)}>
                      Editar
                    </button>
                    <button
                      className="abtn sm ghost danger"
                      onClick={() => setPerguntas((l) => l.filter((_, k) => k !== i))}
                    >
                      Apagar
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!perguntas.length && <p className="adesc">Nenhuma pergunta. O site mostra as perguntas do protótipo.</p>}
      </div>
      <BotaoSalvar pendente={pendente} salvar={() => salvar(() => salvarFaq(perguntas))} />
      {editando !== null && (
        <ModalPergunta
          inicial={editando === "nova" ? null : perguntas[editando]}
          fechar={() => setEditando(null)}
          gravar={(p) => {
            setPerguntas((l) => (editando === "nova" ? [...l, p] : l.map((x, k) => (k === editando ? p : x))));
            setEditando(null);
          }}
        />
      )}
    </>
  );
}

function ModalPergunta({
  inicial,
  fechar,
  gravar,
}: {
  inicial: PerguntaEditada | null;
  fechar: () => void;
  gravar: (p: PerguntaEditada) => void;
}) {
  const [pergunta, setPergunta] = useState(inicial?.pergunta ?? "");
  const [resposta, setResposta] = useState(inicial?.resposta ?? "");
  // Texto do protótipo: o da pergunta original do protótipo com o mesmo título, se houver.
  const original = FAQ_PADRAO.find((f) => f.pergunta === inicial?.pergunta);
  const valido = pergunta.trim() && resposta.trim() && !temHtml(pergunta) && !temHtml(resposta);
  const alvo = typeof document !== "undefined" ? document.querySelector(".adm") : null;
  if (!alvo) return null;
  return createPortal(
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="acard" style={{ width: 520 }}>
        <div className="ach">
          <b>{inicial ? "Editar pergunta" : "Nova pergunta"}</b>
          <button className="aicon" onClick={fechar} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <Campo
          rotulo="Pergunta"
          valor={pergunta}
          padrao={original?.pergunta ?? pergunta}
          limite={LIMITES.medio}
          mudar={setPergunta}
        />
        <Campo
          rotulo="Resposta"
          valor={resposta}
          padrao={original?.resposta ?? resposta}
          limite={LIMITES.longo}
          linhas={5}
          mudar={setResposta}
          ajuda="Negrito com **texto**."
        />
        <button
          className="abtn pri"
          style={{ width: "100%", marginTop: 14 }}
          disabled={!valido}
          onClick={() => gravar({ id: inicial?.id ?? null, ativo: inicial?.ativo ?? true, pergunta: pergunta.trim(), resposta: resposta.trim() })}
        >
          {inicial ? "Aplicar" : "Adicionar"}
        </button>
        <p className="adesc" style={{ margin: "10px 0 0" }}>
          A pergunta vai para o site quando você clicar em &quot;Salvar e publicar&quot;.
        </p>
      </div>
    </div>,
    alvo,
  );
}

/* ------------------------------------------------------------------ */
/* 3. Aparelhos                                                        */
/* ------------------------------------------------------------------ */

type Dev = {
  chave: Aparelho["chave"];
  nome: string;
  subtitulo: string;
  aviso: string;
  video: string;
  passos: { titulo: string; texto: string; inicio: string }[];
};

function paraDev(a: Aparelho): Dev {
  return {
    chave: a.chave,
    nome: a.nome,
    subtitulo: a.subtitulo,
    aviso: a.aviso ?? "",
    video: linkDoYoutube(a.video_youtube),
    passos: a.passos.map((p, i) => ({
      ...p,
      inicio: (() => {
        const c = a.capitulos.find((x) => x.passo === i + 1);
        return c ? mmss(c.inicio) : "";
      })(),
    })),
  };
}

const DEVS_PADRAO = new Map(APARELHOS_PADRAO.map((a) => [a.chave, paraDev(a)]));

function AbaAparelhos({ devs, setDevs }: { devs: Dev[]; setDevs: (f: (d: Dev[]) => Dev[]) => void }) {
  const { pendente, salvar } = useSalvar();
  const muda = (chave: string, f: (d: Dev) => Dev) => setDevs((l) => l.map((d) => (d.chave === chave ? f(d) : d)));
  return (
    <>
      <p className="adesc">
        &quot;Disponível / Em breve&quot; e os botões de download de cada cartão continuam vindo de Versões do app. Aqui fica só o
        conteúdo do cartão.
      </p>
      <div className="agrid g2">
        {devs.map((d) => {
          const pad = DEVS_PADRAO.get(d.chave)!;
          return (
            <div className="acard" key={d.chave}>
              <div className="ach">
                <b>{d.nome || pad.nome}</b>
                <span className="ltag">{d.passos.length} passos</span>
              </div>
              <Campo rotulo="Nome" valor={d.nome} padrao={pad.nome} limite={LIMITES.curto} mudar={(v) => muda(d.chave, (x) => ({ ...x, nome: v }))} />
              <Campo
                rotulo="Subtítulo"
                valor={d.subtitulo}
                padrao={pad.subtitulo}
                limite={LIMITES.curto}
                mudar={(v) => muda(d.chave, (x) => ({ ...x, subtitulo: v }))}
              />
              <Campo
                rotulo="Aviso (opcional)"
                valor={d.aviso}
                padrao={pad.aviso}
                limite={LIMITES.medio}
                linhas={2}
                mudar={(v) => muda(d.chave, (x) => ({ ...x, aviso: v }))}
              />
              <Campo
                rotulo="Link do vídeo no YouTube (opcional)"
                valor={d.video}
                padrao={pad.video}
                limite={LIMITES.curto}
                mudar={(v) => muda(d.chave, (x) => ({ ...x, video: v }))}
                ajuda="youtube.com/watch, youtu.be ou youtube.com/shorts. Sem link, o cartão fica sem vídeo. Capítulos: preencha o início de todos os passos ou deixe todos vazios (sem capítulos, o site não mostra a lista)."
              />

              <div className="ach" style={{ marginTop: 18, marginBottom: 0 }}>
                <b>Passo a passo</b>
                <button
                  className="abtn sm ghost"
                  disabled={JSON.stringify(d.passos) === JSON.stringify(pad.passos)}
                  onClick={() => muda(d.chave, (x) => ({ ...x, passos: pad.passos }))}
                >
                  Restaurar texto do protótipo
                </button>
              </div>
              {d.passos.map((p, i) => {
                const pp = pad.passos[i];
                const mudaPasso = (q: Partial<Dev["passos"][number]>) =>
                  muda(d.chave, (x) => ({ ...x, passos: x.passos.map((y, k) => (k === i ? { ...y, ...q } : y)) }));
                const troca = (j: number) =>
                  muda(d.chave, (x) => {
                    if (j < 0 || j >= x.passos.length) return x;
                    const n = [...x.passos];
                    // O início do capítulo fica no lugar (é o tempo daquele trecho do vídeo).
                    [n[i], n[j]] = [
                      { ...n[j], inicio: n[i].inicio },
                      { ...n[i], inicio: n[j].inicio },
                    ];
                    return { ...x, passos: n };
                  });
                return (
                  <div className="arow" key={i} style={{ display: "block" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <b style={{ flex: 1 }}>Passo {i + 1}</b>
                      <button className="aicon" aria-label="Subir" disabled={i === 0} onClick={() => troca(i - 1)}>
                        <Icone nome="chup" s />
                      </button>
                      <button className="aicon" aria-label="Descer" disabled={i === d.passos.length - 1} onClick={() => troca(i + 1)}>
                        <Icone nome="chdn" s />
                      </button>
                      <button
                        className="abtn sm ghost danger"
                        onClick={() => muda(d.chave, (x) => ({ ...x, passos: x.passos.filter((_, k) => k !== i) }))}
                      >
                        Remover
                      </button>
                    </div>
                    <Campo rotulo="Título" valor={p.titulo} padrao={pp?.titulo ?? ""} limite={LIMITES.curto} mudar={(v) => mudaPasso({ titulo: v })} />
                    <Campo
                      rotulo="Texto"
                      valor={p.texto}
                      padrao={pp?.texto ?? ""}
                      limite={LIMITES.medio}
                      linhas={2}
                      mudar={(v) => mudaPasso({ texto: v })}
                    />
                    <Campo
                      rotulo="Início do capítulo no vídeo (mm:ss, opcional)"
                      valor={p.inicio}
                      padrao={pp?.inicio ?? ""}
                      limite={LIMITES.curto}
                      modo="numeric"
                      mudar={(v) => mudaPasso({ inicio: v })}
                    />
                  </div>
                );
              })}
              <button
                className="abtn sm"
                style={{ marginTop: 10 }}
                disabled={d.passos.length >= 12}
                onClick={() =>
                  muda(d.chave, (x) => ({
                    ...x,
                    passos: [...x.passos, { titulo: "", texto: "", inicio: "" }],
                  }))
                }
              >
                <Icone nome="plus" s />
                Adicionar passo
              </button>
            </div>
          );
        })}
      </div>
      <BotaoSalvar
        pendente={pendente}
        salvar={() =>
          salvar(() =>
            salvarAparelhos(
              devs.map((d) => ({
                chave: d.chave,
                nome: d.nome,
                subtitulo: d.subtitulo,
                aviso: d.aviso,
                video: d.video,
                passos: d.passos.map((p) => ({ titulo: p.titulo, texto: p.texto })),
                inicios: d.passos.map((p) => p.inicio),
              })),
            ),
          )
        }
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Contato e Downloader                                             */
/* ------------------------------------------------------------------ */

type Contato = { whatsapp: string; mensagem: string; codigo: string };

function AbaContato({ contato, setContato }: { contato: Contato; setContato: (f: (c: Contato) => Contato) => void }) {
  const { pendente, salvar } = useSalvar();
  return (
    <div className="agrid g2">
      <div className="acard">
        <div className="ach">
          <b>WhatsApp</b>
        </div>
        <Campo
          rotulo="Número do WhatsApp (só números, com DDD)"
          valor={contato.whatsapp}
          padrao={WHATSAPP_PROTOTIPO}
          limite={LIMITES.curto}
          modo="tel"
          mudar={(v) => setContato((c) => ({ ...c, whatsapp: v.replace(/\D/g, "") }))}
          ajuda="Este número também é usado no app."
        />
        <Campo
          rotulo="Mensagem que já vem escrita"
          valor={contato.mensagem}
          padrao={WHATSAPP_MENSAGEM_PADRAO}
          limite={LIMITES.medio}
          linhas={2}
          mudar={(v) => setContato((c) => ({ ...c, mensagem: v }))}
        />
        <div className="ach" style={{ marginTop: 22 }}>
          <b>Downloader</b>
        </div>
        <Campo
          rotulo="Código do Downloader (só números)"
          valor={contato.codigo}
          padrao=""
          limite={LIMITES.curto}
          modo="numeric"
          mudar={(v) => setContato((c) => ({ ...c, codigo: v.replace(/\D/g, "") }))}
          ajuda="Enquanto estiver vazio, o site mostra o endereço vnexustv.vnexustec.com.br/baixar/firetv."
        />
        <BotaoSalvar pendente={pendente} salvar={() => salvar(() => salvarContato(contato))} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Termos e Privacidade                                             */
/* ------------------------------------------------------------------ */

type Docs = { termos: string; privacidade: string };

/** Confirmação antes de publicar (mesma janela .amodal das outras telas). */
function ModalPublicar({ nome, fechar, confirmar, pendente }: { nome: string; fechar: () => void; confirmar: () => void; pendente: boolean }) {
  const alvo = typeof document !== "undefined" ? document.querySelector(".adm") : null;
  if (!alvo) return null;
  return createPortal(
    <div className="amodal" onClick={(e) => e.target === e.currentTarget && !pendente && fechar()}>
      <div className="acard" style={{ width: 440 }}>
        <div className="ach">
          <b>Publicar rascunho · {nome}</b>
          <button className="aicon" onClick={fechar} disabled={pendente} aria-label="Fechar">
            <Icone nome="close" s />
          </button>
        </div>
        <p className="adesc" style={{ margin: "0 0 14px" }}>
          O texto do rascunho vai substituir o publicado no site. Continuar?
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button className="abtn ghost" onClick={fechar} disabled={pendente}>
            Cancelar
          </button>
          <button className="abtn pri" onClick={confirmar} disabled={pendente}>
            {pendente ? "Publicando…" : "Publicar"}
          </button>
        </div>
      </div>
    </div>,
    alvo,
  );
}

function CartaoDocumento({
  doc,
  nome,
  publicado,
  publicadoEm,
  salvo,
  valor,
  padrao,
  mudar,
}: {
  doc: Documento;
  nome: string;
  publicado: string;
  publicadoEm: string | null;
  salvo: string | null;
  valor: string;
  padrao: string;
  mudar: (v: string) => void;
}) {
  const { pendente, salvar } = useSalvar();
  const [confirmando, setConfirmando] = useState(false);
  const alterado = valor.replace(/\r\n/g, "\n").trim() !== (salvo ?? publicado).trim();
  const estado = salvo
    ? alterado
      ? "Rascunho com mudanças não salvas."
      : "Rascunho salvo · ainda não está no site."
    : alterado
      ? "Mudanças não salvas (ainda sem rascunho)."
      : "Sem rascunho: o texto abaixo é uma cópia do publicado.";
  const ajuda = "Títulos começam com ## . Deixe uma linha em branco entre os parágrafos. Negrito com **texto**.";
  return (
    <div className="acard">
      <div className="ach">
        <b>{nome}</b>
        <span>Publicado em {publicadoEm ? fmtD(publicadoEm) : "—"}</span>
      </div>
      <label className="al">Publicado (o que o site mostra)</label>
      <textarea className="ainput" rows={8} readOnly value={publicado} style={{ resize: "vertical", opacity: 0.75 }} />
      <div style={{ height: 12 }} />
      <Campo rotulo="Rascunho" valor={valor} padrao={padrao} limite={LIMITES.documento} linhas={18} mudar={mudar} ajuda={ajuda} />
      <p className="adesc" style={{ margin: "8px 0 0" }}>
        {estado}
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button className="abtn pri" disabled={pendente || !alterado} onClick={() => salvar(() => salvarRascunho(doc, valor))}>
          {pendente ? "Salvando…" : "Salvar rascunho"}
        </button>
        <button className="abtn ghost" disabled={pendente || !salvo || alterado} onClick={() => setConfirmando(true)}>
          Publicar rascunho
        </button>
        <button
          className="abtn ghost danger"
          disabled={pendente || (!salvo && !alterado)}
          onClick={() => {
            if (salvo) salvar(() => descartarRascunho(doc));
            mudar(publicado);
          }}
        >
          Descartar rascunho
        </button>
      </div>
      {confirmando && (
        <ModalPublicar
          nome={nome}
          pendente={pendente}
          fechar={() => setConfirmando(false)}
          confirmar={() =>
            salvar(async () => {
              const r = await publicarRascunho(doc);
              setConfirmando(false);
              return r;
            })
          }
        />
      )}
    </div>
  );
}

function AbaDocumentos({
  docs,
  setDocs,
  conteudo,
}: {
  docs: Docs;
  setDocs: (f: (d: Docs) => Docs) => void;
  conteudo: ConteudoSite;
}) {
  return (
    <>
      <div className="agrid g2">
        <CartaoDocumento
          doc="termos"
          nome="Termos de uso"
          publicado={conteudo.termos}
          publicadoEm={conteudo.termos_atualizado_em}
          salvo={conteudo.termos_rascunho}
          valor={docs.termos}
          padrao={TERMOS_PADRAO}
          mudar={(v) => setDocs((d) => ({ ...d, termos: v }))}
        />
        <CartaoDocumento
          doc="privacidade"
          nome="Política de privacidade"
          publicado={conteudo.privacidade}
          publicadoEm={conteudo.privacidade_atualizado_em}
          salvo={conteudo.privacidade_rascunho}
          valor={docs.privacidade}
          padrao={PRIVACIDADE_PADRAO}
          mudar={(v) => setDocs((d) => ({ ...d, privacidade: v }))}
        />
      </div>
      <p className="adesc" style={{ marginTop: 10, marginBottom: 0 }}>
        O site só muda quando você clica em Publicar rascunho; a data &quot;Publicado em&quot; muda nessa hora. Os dados da aba Dados da
        empresa aparecem no fim dos dois textos publicados.
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Dados da empresa                                                 */
/* ------------------------------------------------------------------ */

function AbaEmpresa({ empresa, setEmpresa, whatsapp }: { empresa: Empresa; setEmpresa: (f: (e: Empresa) => Empresa) => void; whatsapp: string }) {
  const { pendente, salvar } = useSalvar();
  const muda = (k: keyof Empresa) => (v: string) => setEmpresa((e) => ({ ...e, [k]: v }));
  const cnpj = empresa.cnpj.replace(/\D/g, "");
  const tel = empresa.telefone.replace(/\D/g, "");
  const erroCnpj = cnpj && !cnpjValido(cnpj);
  const erroEmail = empresa.email.trim() && !emailValido(empresa.email.trim());
  const erroTel = tel && !/^\d{10,11}$/.test(tel);
  const alerta = (t: string) => (
    <p className="adesc rd-t" role="alert" style={{ margin: "6px 0 0" }}>
      {t}
    </p>
  );
  return (
    <>
      <p className="adesc" style={{ marginTop: 0 }}>
        Estes dados aparecem no fim dos Termos e da Política de Privacidade publicados. Todos são opcionais; só os preenchidos aparecem.
      </p>
      <div className="agrid g2">
        <div className="acard">
          <div className="ach">
            <b>Responsável</b>
          </div>
          <Campo rotulo="Razão social" valor={empresa.razao_social} padrao={null} limite={LIMITES.curto} mudar={muda("razao_social")} />
          <Campo rotulo="Nome fantasia" valor={empresa.nome_fantasia} padrao={null} limite={LIMITES.curto} mudar={muda("nome_fantasia")} />
          <Campo
            rotulo="CNPJ"
            valor={cnpj.length === 14 ? fmtCnpj(cnpj) : cnpj}
            padrao={null}
            limite={LIMITES.curto}
            modo="numeric"
            mudar={(v) => setEmpresa((e) => ({ ...e, cnpj: v.replace(/\D/g, "").slice(0, 14) }))}
            ajuda="Só os 14 números; o painel formata."
          />
          {erroCnpj && alerta("CNPJ inválido: confira os 14 números.")}
          <Campo rotulo="Endereço" valor={empresa.endereco} padrao={null} limite={LIMITES.endereco} linhas={2} mudar={muda("endereco")} />
        </div>
        <div className="acard">
          <div className="ach">
            <b>Contato sobre dados pessoais</b>
          </div>
          <Campo rotulo="E-mail" valor={empresa.email} padrao={null} limite={LIMITES.curto} modo="email" mudar={muda("email")} />
          {erroEmail && alerta("E-mail inválido (ex.: contato@empresa.com.br).")}
          <Campo
            rotulo="Telefone (só números, com DDD)"
            valor={tel}
            padrao={null}
            limite={LIMITES.curto}
            modo="tel"
            mudar={(v) => setEmpresa((e) => ({ ...e, telefone: v.replace(/\D/g, "").slice(0, 11) }))}
            ajuda={tel && !erroTel ? fmtTelefone(tel) : undefined}
          />
          {erroTel && alerta("Telefone: 10 ou 11 números, com DDD.")}
          <p className="adesc" style={{ margin: "6px 0 0" }}>
            O WhatsApp da aba Contato e Downloader{whatsapp ? `, ${fmtTelefone(whatsapp)},` : ""} entra junto no contato.
          </p>
          <div style={{ height: 8 }} />
          <Campo
            rotulo="Encarregado (LGPD)"
            valor={empresa.encarregado}
            padrao={null}
            limite={LIMITES.curto}
            mudar={muda("encarregado")}
            ajuda="Empresa de pequeno porte pode ser dispensada de indicar um encarregado, mas precisa de um canal de contato. Confirme com um advogado."
          />
        </div>
      </div>
      <BotaoSalvar pendente={pendente} salvar={() => salvar(() => salvarEmpresa(empresa))} />
    </>
  );
}
