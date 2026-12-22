/**
 * Falhas de reprodução (prompt 08; função nova, não existe no protótipo).
 * Nomes, cores (classes que o painel já tem) e textos para copiar.
 */
import { fmtD, quando } from "@/lib/formato";
import { nomeCausa, tempoParado } from "@/lib/conexao";

export const CATEGORIAS = ["internet", "servidor", "app", "indeterminado"] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const NOME_CATEGORIA: Record<string, string> = {
  internet: "Internet",
  servidor: "Servidor da lista",
  app: "App",
  indeterminado: "Indeterminado",
};

/** Cores já usadas no painel: âmbar (aviso), vermelho (erro), destaque (ciano) e neutra. */
export const CLASSE_CATEGORIA: Record<string, string> = {
  internet: "pill vencendo",
  servidor: "pill vencido",
  app: "ltag",
  indeterminado: "pill bloqueado",
};

export const NOME_CODIGO: Record<string, string> = {
  sem_rede: "Sem internet",
  dns: "Endereço não encontrado",
  tempo_esgotado: "Tempo esgotado",
  http_401: "Acesso negado (401)",
  http_403: "Acesso proibido (403)",
  http_404: "Conteúdo não encontrado (404)",
  http_5xx: "Erro no servidor da lista (5xx)",
  conexao_recusada: "Conexão recusada",
  arquivo_vazio: "Arquivo vazio",
  limite_conexoes: "Limite de conexões da lista",
  codec_nao_suportado: "Formato não suportado",
  decodificador: "Falha no decodificador",
  demuxer: "Falha ao ler o arquivo",
  erro_player: "Erro do player",
  travou: "Travou durante a reprodução",
  desconhecido: "Erro desconhecido",
};

export const NOME_CONTEUDO: Record<string, string> = { filme: "Filme", serie: "Série", canal: "Canal" };

export const nomeCodigo = (c: string) => NOME_CODIGO[c] ?? c;

export type Falha = {
  id: string;
  ocorrido_em: string;
  categoria: string;
  codigo: string;
  detalhe: string | null;
  tipo_conteudo: string | null;
  titulo: string | null;
  conteudo_id: string | null;
  extensao: string | null;
  codec_video: string | null;
  codec_audio: string | null;
  tentativas: number | null;
  repeticoes: number;
  versao_app: string | null;
  build_app: number | null;
  plataforma: string | null;
  modelo_aparelho: string | null;
  versao_android: string | null;
  aparelho_nome: string | null;
  causa_provavel: string | null;
  travamentos: number | null;
  tempo_parado_ms: number | null;
};

/** "Indício: conexão · 3 travamentos · 45 s parado" */
export function textoCausa(f: { causa_provavel: string | null; travamentos?: number | null; tempo_parado_ms?: number | null }) {
  return [
    nomeCausa(f.causa_provavel),
    f.travamentos != null && `${f.travamentos} ${f.travamentos === 1 ? "travamento" : "travamentos"}`,
    f.tempo_parado_ms != null && `${tempoParado(f.tempo_parado_ms)} parado`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export type ItemResumo = { total: number; clientes: number };
export type ResumoFalhas = {
  categorias: ({ categoria: string } & ItemResumo)[];
  codigos: ({ codigo: string; categoria: string } & ItemResumo)[];
  titulos: ({ titulo: string; tipo_conteudo: string | null } & ItemResumo)[];
  versoes: ({ versao_app: string | null; build_app: number | null } & ItemResumo)[];
  aparelhos: ({ modelo: string | null } & ItemResumo)[];
  ultimas: {
    id: string;
    perfil_id: string;
    nome: string;
    usuario: string;
    ocorrido_em: string;
    categoria: string;
    codigo: string;
    titulo: string | null;
    tipo_conteudo: string | null;
    repeticoes: number;
    versao_app: string | null;
    build_app: number | null;
    aparelho: string | null;
    causa_provavel: string | null;
    travamentos: number | null;
    tempo_parado_ms: number | null;
  }[];
};

export const versaoTexto = (v: string | null, b: number | null) =>
  v ? `${v}${b != null ? ` (build ${b})` : ""}` : b != null ? `build ${b}` : "—";

/** Texto simples das falhas de um cliente, para mandar ao suporte ou ao chat do app. */
export function textoFalhasCliente(usuario: string, nome: string, falhas: Falha[], filtro: string | null) {
  const linhas = [
    `Falhas de reprodução de @${usuario}${nome ? ` (${nome})` : ""} — últimos 15 dias${filtro ? ` · só ${NOME_CATEGORIA[filtro]}` : ""}`,
    `Total: ${falhas.reduce((s, f) => s + f.repeticoes, 0)} falha(s) em ${falhas.length} registro(s)`,
    "",
  ];
  for (const f of falhas) {
    linhas.push(
      `- ${quando(f.ocorrido_em)}${f.repeticoes > 1 ? ` ×${f.repeticoes}` : ""} · ${NOME_CATEGORIA[f.categoria] ?? f.categoria} · ${nomeCodigo(f.codigo)} · ${textoCausa(f)}`,
      `  ${f.titulo ?? "(sem título)"}${f.tipo_conteudo ? ` (${NOME_CONTEUDO[f.tipo_conteudo]})` : ""}` +
        ` · aparelho: ${f.aparelho_nome ?? f.modelo_aparelho ?? "—"}` +
        ` · app ${versaoTexto(f.versao_app, f.build_app)}` +
        (f.versao_android ? ` · Android ${f.versao_android}` : ""),
    );
    const extra = [
      f.extensao && `extensão ${f.extensao}`,
      f.codec_video && `vídeo ${f.codec_video}`,
      f.codec_audio && `áudio ${f.codec_audio}`,
      f.tentativas != null && `${f.tentativas} tentativa(s)`,
      f.detalhe && `detalhe: ${f.detalhe}`,
    ].filter(Boolean);
    if (extra.length) linhas.push(`  ${extra.join(" · ")}`);
  }
  return linhas.join("\n");
}

export const ABAS_RESUMO = [
  { chave: "codigo", rotulo: "Por código" },
  { chave: "titulo", rotulo: "Por título" },
  { chave: "versao", rotulo: "Por versão do app" },
  { chave: "aparelho", rotulo: "Por aparelho" },
  { chave: "ultimas", rotulo: "Últimas falhas" },
] as const;
export type AbaResumo = (typeof ABAS_RESUMO)[number]["chave"];

/** Texto simples da aba atual do resumo. */
export function textoResumo(r: ResumoFalhas, aba: AbaResumo, hoje: string) {
  const cab = [`Falhas de reprodução — resumo dos últimos 15 dias (gerado em ${fmtD(hoje)})`];
  for (const c of CATEGORIAS) {
    const x = r.categorias.find((y) => y.categoria === c);
    cab.push(`${NOME_CATEGORIA[c]}: ${x?.total ?? 0} falha(s), ${x?.clientes ?? 0} cliente(s)`);
  }
  cab.push("", `${ABAS_RESUMO.find((a) => a.chave === aba)?.rotulo}:`);
  const n = (x: ItemResumo) => `${x.total} falha(s), ${x.clientes} cliente(s)`;
  const corpo =
    aba === "codigo"
      ? r.codigos.map((x) => `- ${nomeCodigo(x.codigo)} [${NOME_CATEGORIA[x.categoria] ?? x.categoria}]: ${n(x)}`)
      : aba === "titulo"
        ? r.titulos.map((x) => `- ${x.titulo}${x.tipo_conteudo ? ` (${NOME_CONTEUDO[x.tipo_conteudo]})` : ""}: ${n(x)}`)
        : aba === "versao"
          ? r.versoes.map((x) => `- App ${versaoTexto(x.versao_app, x.build_app)}: ${n(x)}`)
          : aba === "aparelho"
            ? r.aparelhos.map((x) => `- ${x.modelo ?? "Modelo não informado"}: ${n(x)}`)
            : r.ultimas.map(
                (x) =>
                  `- ${quando(x.ocorrido_em, hoje)}${x.repeticoes > 1 ? ` ×${x.repeticoes}` : ""} · @${x.usuario} · ${NOME_CATEGORIA[x.categoria] ?? x.categoria} · ${nomeCodigo(x.codigo)} · ${textoCausa(x)} · ${x.titulo ?? "(sem título)"} · app ${versaoTexto(x.versao_app, x.build_app)}`,
              );
  return [...cab, ...(corpo.length ? corpo : ["(nenhuma falha)"])].join("\n");
}
