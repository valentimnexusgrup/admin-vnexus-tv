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
  TERMOS_PADRAO,
  TEXTOS_PADRAO,
  WHATSAPP_MENSAGEM_PADRAO,
  limiteDoCampo,
  linkDoYoutube,
  mmss,
  type Aparelho,
  type TextosSite,
} from "@/lib/site-padrao";
import type { ConteudoSite, PerguntaSalva } from "@/lib/site-dados";
import type { Resultado } from "../acoes";
import { salvarAparelhos, salvarContato, salvarDocumentos, salvarFaq, salvarPagina, type PerguntaEditada } from "./acoes";

/** Número do protótipo (WA). */
const WHATSAPP_PROTOTIPO = "5591986161990";

const ABAS = ["Página", "Perguntas frequentes", "Aparelhos", "Contato e Downloader", "Termos e Privacidade"] as const;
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
  padrao: string;
  limite: number;
  mudar: (v: string) => void;
  linhas?: number;
  ajuda?: ReactNode;
  modo?: "numeric" | "tel";
}) {
  const longo = limite >= LIMITES.medio || valor.length > limite * 0.8;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        <label className="al" style={{ flex: 1 }}>
          {rotulo}
        </label>
        <button
          type="button"
          className="abtn sm ghost"
          style={{ marginBottom: 4 }}
          disabled={valor === padrao}
          onClick={() => mudar(padrao)}
        >
          Restaurar texto do protótipo
        </button>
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
  const [docs, setDocs] = useState({ termos: conteudo.termos, privacidade: conteudo.privacidade });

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
          termosEm={conteudo.termos_atualizado_em}
          privacidadeEm={conteudo.privacidade_atualizado_em}
        />
      )}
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
              return (
                <Campo
                  key={c.join(".")}
                  rotulo={rotulo || ROTULOS[chave]}
                  valor={pega(textos, c)}
                  padrao={pega(TEXTOS_PADRAO, c)}
                  limite={limite}
                  linhas={limite >= LIMITES.medio ? 3 : undefined}
                  mudar={(v) => setTextos((t) => poe(t, c, v))}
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

function AbaDocumentos({
  docs,
  setDocs,
  termosEm,
  privacidadeEm,
}: {
  docs: Docs;
  setDocs: (f: (d: Docs) => Docs) => void;
  termosEm: string | null;
  privacidadeEm: string | null;
}) {
  const { pendente, salvar } = useSalvar();
  const ajuda = "Títulos começam com ## . Deixe uma linha em branco entre os parágrafos. Negrito com **texto**.";
  return (
    <>
      <div className="agrid g2">
        <div className="acard">
          <div className="ach">
            <b>Termos de uso</b>
            <span>Atualizado em {termosEm ? fmtD(termosEm) : "—"}</span>
          </div>
          <Campo
            rotulo="Texto"
            valor={docs.termos}
            padrao={TERMOS_PADRAO}
            limite={LIMITES.documento}
            linhas={22}
            mudar={(v) => setDocs((d) => ({ ...d, termos: v }))}
            ajuda={ajuda}
          />
        </div>
        <div className="acard">
          <div className="ach">
            <b>Política de privacidade</b>
            <span>Atualizado em {privacidadeEm ? fmtD(privacidadeEm) : "—"}</span>
          </div>
          <Campo
            rotulo="Texto"
            valor={docs.privacidade}
            padrao={PRIVACIDADE_PADRAO}
            limite={LIMITES.documento}
            linhas={22}
            mudar={(v) => setDocs((d) => ({ ...d, privacidade: v }))}
            ajuda={ajuda}
          />
        </div>
      </div>
      <p className="adesc" style={{ marginTop: 10, marginBottom: 0 }}>
        A data de atualização muda sozinha quando o texto muda.
      </p>
      <BotaoSalvar pendente={pendente} salvar={() => salvar(() => salvarDocumentos(docs))} />
    </>
  );
}
