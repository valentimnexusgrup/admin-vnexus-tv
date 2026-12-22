/**
 * Conteúdo do site público: formato e textos iniciais.
 * Os textos iniciais vêm do protótipo (siteHTML, DEVS, FAQ, "Como funciona" e "Recursos"),
 * com o domínio novo e <b>…</b> trocado por **…**. A migration 20261209120000 grava
 * exatamente estes valores; o botão "Restaurar texto do protótipo" volta a eles.
 * Sem "server-only": a tela usa estes valores no navegador.
 */

export const SITE_URL_PUBLICO = "https://vnexustv.vnexustec.com.br";
export const ENDERECO_DOWNLOADER = `${SITE_URL_PUBLICO}/baixar/firetv`;

export type Secoes = {
  topo: {
    selo: string;
    titulo: string;
    titulo_destaque: string;
    texto: string;
    botao_principal: string;
    botao_secundario: string;
    selos: string[];
  };
  downloads: { titulo: string; texto: string; aviso: string; aviso_conexao: string };
  como_funciona: { titulo: string; passos: { icone: string; titulo: string; texto: string }[] };
  recursos: { titulo: string; texto: string }[];
  planos: { titulo: string; texto: string; beneficios: string[]; botao: string };
  duvidas: { titulo: string };
  chamada: { titulo: string; texto: string; botao: string };
  rodape: { aviso_legal: string };
};

/** Dados da empresa (prompt 16): vão num bloco final dos Termos e da Privacidade publicados. CNPJ e telefone só com dígitos. */
export type Empresa = {
  razao_social: string;
  nome_fantasia: string;
  cnpj: string;
  email: string;
  telefone: string;
  encarregado: string;
  endereco: string;
};

export type TextosSite = { secoes: Secoes; seo: { titulo: string; descricao: string }; empresa: Empresa };

export type Passo = { titulo: string; texto: string };
export type Capitulo = { passo: number; inicio: number };

export const CHAVES_APARELHOS = ["androidtv", "tvbox", "fire", "firenew", "lg", "samsung", "android", "iphone", "pc"] as const;
export type ChaveAparelho = (typeof CHAVES_APARELHOS)[number];

export type Aparelho = {
  chave: ChaveAparelho;
  nome: string;
  subtitulo: string;
  aviso: string | null;
  passos: Passo[];
  video_youtube: string | null;
  capitulos: Capitulo[];
};

export type Pergunta = { pergunta: string; resposta: string };

const TEXTO_TOPO =
  "TV Box, Fire Stick, Android TV, celular e Smart TV. Guia de programação, filmes e séries organizados e um player rápido. Você traz a sua lista, o VNEXUS TV faz o resto.";

export const TEXTOS_PADRAO: TextosSite = {
  secoes: {
    topo: {
      selo: "Reprodutor de listas IPTV",
      titulo: "Sua lista IPTV,",
      titulo_destaque: "em todas as telas.",
      texto: TEXTO_TOPO,
      botao_principal: "Baixar agora",
      botao_secundario: "Fale com a gente",
      selos: ["Xtream Codes, M3U e MAC", "Guia EPG", "Multi-tela"],
    },
    downloads: {
      titulo: "Escolha o seu aparelho",
      texto: "Cada aparelho tem seu jeito de instalar. Selecione o seu e siga o passo a passo.",
      aviso: "Baixe somente por este site ou pelas lojas oficiais.",
      // Prompt 16 (PAI-11): nasce vazio; a rota pública manda null e o site não mostra.
      aviso_conexao: "",
    },
    como_funciona: {
      titulo: "Três passos e pronto",
      passos: [
        { icone: "⬇", titulo: "Baixe o app", texto: "No seu aparelho, pelo site ou pela loja oficial." },
        { icone: "👤", titulo: "Crie sua conta", texto: "Escolha um nome de usuário. Liberamos seu acesso rapidinho." },
        { icone: "📺", titulo: "Adicione sua lista", texto: "Cole sua lista IPTV (ou receba a sua já configurada) e assista." },
      ],
    },
    recursos: [
      { titulo: "Guia de programação", texto: "Grade completa estilo operadora." },
      { titulo: "Filmes e séries", texto: "Capas, sinopses, temporadas e “continuar assistindo”." },
      { titulo: "Multi-tela", texto: "Até 4 canais ao mesmo tempo." },
      { titulo: "Velocidade", texto: "Assista filmes e séries de 0.5x a 2x." },
      { titulo: "Controle parental", texto: "PIN para proteger categorias." },
      { titulo: "Vários aparelhos", texto: "TV, TV Box, Fire Stick e celular." },
    ],
    planos: {
      titulo: "Mensalidade do aplicativo",
      // Igual ao site no ar: sem o "Valores de exemplo." do protótipo (os preços agora são reais).
      texto: "O plano é para usar o VNEXUS TV. A lista IPTV é contratada com o seu provedor.",
      beneficios: ["Todos os recursos", "Suporte pelo WhatsApp", "Atualizações incluídas"],
      botao: "Assinar pelo WhatsApp",
    },
    duvidas: { titulo: "Perguntas frequentes" },
    chamada: { titulo: "Ficou com dúvida? Chama a gente.", texto: "Atendimento pelo WhatsApp", botao: "Abrir WhatsApp" },
    rodape: {
      aviso_legal:
        "O VNEXUS TV é um reprodutor de mídia. Não fornece, hospeda ou comercializa canais, filmes, séries ou listas IPTV. Todo o conteúdo exibido vem das listas adicionadas pelo próprio usuário, que é responsável por ter direito de acesso a elas.",
    },
  },
  seo: { titulo: "VNEXUS TV — Sua lista IPTV em todas as telas", descricao: TEXTO_TOPO },
  // Prompt 16 (PAI-13): o Eliel preenche no painel; nada é inventado.
  empresa: { razao_social: "", nome_fantasia: "", cnpj: "", email: "", telefone: "", encarregado: "", endereco: "" },
};

/** Sugestão do PAI-11 para o aviso de conexão (só aparece na tela; não é gravada). */
export const SUGESTAO_AVISO_CONEXAO =
  "A reprodução depende da **sua internet**. Se a conexão oscilar, a imagem pode travar ou demorar para carregar. Se puder, use cabo ou fique perto do roteador.";

export const FAQ_PADRAO: Pergunta[] = [
  {
    pergunta: "O VNEXUS TV vem com canais ou filmes?",
    resposta:
      "Não. O VNEXUS TV é um reprodutor: você usa a lista IPTV que já tem com o seu provedor (Xtream Codes, M3U ou Portal MAC). Não vendemos nem fornecemos conteúdo.",
  },
  {
    pergunta: "Como começo a usar?",
    resposta:
      "Baixe o app para o seu aparelho, crie sua conta com um nome de usuário e aguarde a liberação. Depois é só adicionar sua lista e assistir.",
  },
  {
    pergunta: "Meu Fire Stick é compatível?",
    resposta:
      "Os modelos com Fire OS (4K, 4K Max, Lite, 3ª geração, Cube) instalam pelo Downloader. Os modelos novos com Vega OS (4K Select e HD 2026) só instalam pela Amazon Appstore.",
  },
  {
    pergunta: "Em quantos aparelhos posso usar?",
    resposta: "Depende do plano. Você vê os aparelhos conectados em Configurações → Minha conta e pode desconectar quando quiser.",
  },
  {
    pergunta: "Como pago e renovo a mensalidade?",
    resposta: "Pelo nosso WhatsApp, com Pix. Assim que o pagamento é confirmado, o acesso é liberado na hora.",
  },
  {
    // ATENÇÃO: afirma "desenvolvedor verificado do Android". O Eliel vai revisar no painel.
    pergunta: "É seguro instalar o APK?",
    resposta:
      "Baixe apenas por este site oficial ou pelas lojas oficiais. O app é assinado e registrado como desenvolvedor verificado do Android.",
  },
];

const p = (titulo: string, texto: string): Passo => ({ titulo, texto });

const ap = (chave: ChaveAparelho, nome: string, subtitulo: string, passos: Passo[], aviso: string | null = null): Aparelho => ({
  chave,
  nome,
  subtitulo,
  aviso,
  passos,
  video_youtube: null,
  // Sem capítulos: os 0/18/36 s do protótipo eram só simulação. Sem capítulos, o site não mostra a lista.
  capitulos: [],
});

export const APARELHOS_PADRAO: Aparelho[] = [
  ap("androidtv", "Android TV / Google TV", "TCL, Philips, Sony, Xiaomi, AOC e outras", [
    p("Pela loja (mais fácil)", "Na TV, abra a Google Play, busque **VNEXUS TV** e toque em Instalar."),
    p("Ou pelo APK: instale o Downloader", "Na Google Play da TV, instale o app **Downloader**."),
    p("Permita a instalação", "Configurações → Preferências do dispositivo → Segurança → **Fontes desconhecidas** → ative para o Downloader."),
    p("Digite o código", "Abra o Downloader e digite o **código VNEXUS** mostrado ao lado."),
    p("Instale e entre", "Toque em Instalar, abra o VNEXUS TV e faça login com seu usuário."),
  ]),
  ap("tvbox", "TV Box Android", "Mi Box e TV Box com Android", [
    p("Abra o Downloader ou o navegador", "Na TV Box, abra o **Downloader** (ou o navegador)."),
    // Protótipo: "vnexustv.com.br/tv". Site no ar: caminho /baixar/android. Domínio oficial: vnexustv.vnexustec.com.br.
    p("Digite o código ou o endereço", "Use o **código VNEXUS** ou acesse **vnexustv.vnexustec.com.br/baixar/android**."),
    p("Permita fontes desconhecidas", "Quando pedir, autorize a instalação para esse app."),
    p("Instale e entre", "Abra o VNEXUS TV e faça login."),
    p("Sem internet no navegador? Use pendrive", "Baixe o APK no computador, copie para um pendrive e abra pelo gerenciador de arquivos da TV Box."),
  ]),
  ap(
    "fire",
    "Fire TV Stick",
    "Fire OS: Stick 4K, 4K Max, Lite, 3ª geração, Cube",
    [
      p("Instale o Downloader", "Na tela inicial, pesquise **Downloader** e instale (é gratuito)."),
      p("Ative as Opções do desenvolvedor", "Configurações → Minha Fire TV → Sobre → clique **7 vezes** no nome do aparelho."),
      p("Libere o Downloader", "Minha Fire TV → Opções do desenvolvedor → **Instalar apps desconhecidos** → Downloader: Ativado."),
      p("Digite o código", "Abra o Downloader e digite o **código VNEXUS**."),
      p("Instale e entre", "Toque em Instalar, depois em Abrir, e faça login."),
    ],
    "Seu Fire Stick tem **“Select”** no nome ou é o **HD de 2026**? Ele usa o sistema Vega e não instala APK. Veja a aba **Fire TV (novos)**.",
  ),
  ap("firenew", "Fire TV (novos)", "Stick 4K Select e Stick HD 2026 (Vega OS)", [
    p("Só pela loja da Amazon", "Esses modelos **não permitem instalar APK**. O VNEXUS TV vai estar na **Amazon Appstore**."),
    p("Pesquise na tela inicial", "Quando disponível: busque **VNEXUS TV** e toque em Obter."),
    p("Faça login", "Abra o app e entre com seu usuário."),
  ]),
  ap("lg", "Smart TV LG", "webOS", [
    p("Abra a LG Content Store", "No controle, aperte Home e abra a loja de apps da LG."),
    p("Busque VNEXUS TV", "Quando aprovado pela LG, o app aparece na busca."),
    p("Instale e entre", "Abra e faça login com seu usuário."),
  ]),
  ap("samsung", "Smart TV Samsung", "Tizen", [
    p("Em breve", "A versão para Samsung depende de parceria com a Samsung para o Brasil."),
    p("Enquanto isso", "Use um TV Box ou Fire Stick ligado na TV, ou espelhe do celular."),
  ]),
  ap("android", "Celular e tablet Android", "Android 7 ou superior", [
    p("Pela loja", "Abra a Google Play, busque **VNEXUS TV** e instale."),
    p("Ou baixe o APK", "Toque em **Baixar APK** nesta página."),
    p("Autorize", "Quando o Android pedir, permita instalar a partir do navegador."),
    p("Entre", "Abra o app e faça login."),
  ]),
  ap("iphone", "iPhone e iPad", "iOS", [
    p("Em breve na App Store", "A versão para iPhone e iPad está nos planos."),
    p("Quer ser avisado?", "Fale com a gente no WhatsApp e avisamos no lançamento."),
  ]),
  ap("pc", "Computador", "Windows", [
    p("Em breve", "Versão para Windows em desenvolvimento."),
    p("Para gerenciar a conta", "Use o celular ou fale com a gente no WhatsApp."),
  ]),
];

export const WHATSAPP_MENSAGEM_PADRAO = "Olá! Vim pelo app VNEXUS TV.";

/** Rascunhos de Termos e Privacidade do site (08/12/2026), em "## título" + parágrafos. */
export const TERMOS_PADRAO = `## 1. O que é o VNEXUS TV

O VNEXUS TV é um aplicativo reprodutor de mídia. Ele organiza e reproduz listas IPTV (Xtream Codes, M3U ou Portal MAC) que o próprio usuário adiciona. O VNEXUS TV não fornece, hospeda, vende nem distribui canais, filmes, séries ou listas IPTV.

## 2. Responsabilidade pelo conteúdo

Todo o conteúdo exibido no aplicativo vem das listas adicionadas pelo usuário ou contratadas por ele com o seu provedor. O usuário é o único responsável por ter direito de acesso a esse conteúdo e por respeitar as leis de direitos autorais. O VNEXUS TV não controla nem verifica o conteúdo das listas.

## 3. Conta de acesso

Para usar o aplicativo é preciso criar uma conta com um nome de usuário e aguardar a liberação.

A conta é pessoal. O número de aparelhos ao mesmo tempo depende do plano contratado.

Você pode ver e desconectar os aparelhos em Configurações → Minha conta.

## 4. Mensalidade do aplicativo

O uso do VNEXUS TV é cobrado por uma mensalidade do aplicativo, paga pelo nosso WhatsApp, com Pix. A mensalidade é só pelo uso do aplicativo; a lista IPTV é contratada à parte com o seu provedor. Quando o plano vence, o acesso ao aplicativo fica bloqueado até a renovação.

## 5. Uso permitido

É proibido usar o aplicativo para atividades ilegais, tentar burlar o controle de acesso, compartilhar a conta além do limite do plano ou redistribuir o aplicativo modificado. Contas que descumprirem estes termos podem ser bloqueadas.

## 6. Instalação

Baixe o VNEXUS TV somente por este site ou pelas lojas oficiais. Não nos responsabilizamos por versões obtidas em outros lugares.

## 7. Disponibilidade

Trabalhamos para manter o aplicativo funcionando, mas ele pode passar por manutenções, atualizações ou interrupções. A qualidade da reprodução depende da sua internet e do seu provedor de lista.

## 8. Alterações

Estes termos podem ser atualizados. A data da última atualização fica no topo desta página.

## 9. Contato

Dúvidas e suporte pelo nosso WhatsApp.`;

export const PRIVACIDADE_PADRAO = `## 1. Quais dados coletamos

**Nome de usuário** escolhido ao criar a conta.

**WhatsApp**, para liberação, cobrança da mensalidade e suporte.

**Aparelhos conectados** à conta (nome e tipo do aparelho) e a data do **último acesso**, para controlar o limite de telas do plano.

Não coletamos o conteúdo que você assiste. As listas IPTV que você adiciona ficam no seu aparelho; as listas enviadas pelo administrador ficam ligadas só à sua conta.

## 2. Para que usamos

Liberar e manter o seu acesso ao aplicativo.

Controlar o plano, o vencimento e o número de aparelhos.

Falar com você sobre a conta, a renovação e o suporte.

## 3. Onde os dados ficam

Os dados ficam guardados no Supabase, serviço de banco de dados usado pelo VNEXUS TV, com regras de acesso: cada usuário só vê os próprios dados.

## 4. Compartilhamento

Não vendemos nem compartilhamos seus dados com terceiros, exceto quando a lei exigir.

## 5. Seus direitos e exclusão

Você pode pedir a consulta, a correção ou a exclusão dos seus dados a qualquer momento pelo nosso WhatsApp. Ao excluir a conta, o acesso ao aplicativo é encerrado.

## 6. Alterações

Esta política pode ser atualizada. A data da última atualização fica no topo desta página.`;

/* ------------------------------------------------------------------ */
/* Regras dos campos (usadas na tela e no servidor)                    */
/* ------------------------------------------------------------------ */

export const LIMITES = { curto: 120, medio: 300, longo: 1000, documento: 30000, aviso_conexao: 280, endereco: 300 } as const;

/** Limite de um campo da aba Página pelo nome da chave. */
export function limiteDoCampo(chave: string): number {
  if (chave === "aviso_legal") return LIMITES.longo;
  if (chave === "aviso_conexao") return LIMITES.aviso_conexao;
  if (chave === "endereco") return LIMITES.endereco;
  if (["texto", "aviso", "descricao"].includes(chave)) return LIMITES.medio;
  return LIMITES.curto;
}

/**
 * Confere a aba Página: mesma forma do modelo (listas com o mesmo número de itens)
 * e cada texto sem HTML e dentro do limite. Devolve o primeiro erro.
 */
export function erroDosTextos(valor: unknown, modelo: unknown = TEXTOS_PADRAO, chave = "", rotulo = "Texto"): string | null {
  if (typeof modelo === "string") {
    if (typeof valor !== "string") return `${rotulo}: valor inválido.`;
    return erroDeTexto(rotulo, valor, limiteDoCampo(chave));
  }
  if (Array.isArray(modelo)) {
    if (!Array.isArray(valor) || valor.length !== modelo.length) return `${rotulo}: lista inválida.`;
    for (let i = 0; i < valor.length; i++) {
      const e = erroDosTextos(valor[i], modelo[i], chave, rotulo);
      if (e) return e;
    }
    return null;
  }
  if (!valor || typeof valor !== "object") return `${rotulo}: valor inválido.`;
  for (const [k, m] of Object.entries(modelo as Record<string, unknown>)) {
    const e = erroDosTextos((valor as Record<string, unknown>)[k], m, k, ROTULOS[k] ?? rotulo);
    if (e) return e;
  }
  return null;
}

/** Nomes dos campos para as mensagens de erro e para a tela. */
export const ROTULOS: Record<string, string> = {
  selo: "Selo",
  titulo: "Título",
  titulo_destaque: "Título em destaque",
  texto: "Texto",
  botao_principal: "Botão principal",
  botao_secundario: "Botão secundário",
  selos: "Selos",
  aviso: "Aviso de segurança",
  icone: "Ícone",
  beneficios: "Benefícios",
  botao: "Botão",
  aviso_legal: "Aviso legal",
  descricao: "Descrição",
  aviso_conexao: "Aviso sobre a conexão",
  razao_social: "Razão social",
  nome_fantasia: "Nome fantasia",
  cnpj: "CNPJ",
  email: "E-mail",
  telefone: "Telefone",
  encarregado: "Encarregado (LGPD)",
  endereco: "Endereço",
};

/* ------------------------------------------------------------------ */
/* Dados da empresa                                                    */
/* ------------------------------------------------------------------ */

const so = (v: string) => v.replace(/\D/g, "");

/** CNPJ com 14 dígitos e dígitos verificadores certos. */
export function cnpjValido(valor: string): boolean {
  const d = so(valor);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((s, p, i) => s + p * Number(d[i]), 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
}

/** 00.000.000/0000-00 */
export function fmtCnpj(valor: string): string {
  const d = so(valor);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : valor;
}

/** (91) 98616-1990 · (91) 3222-1234 (tira o 55 da frente). */
export function fmtTelefone(valor: string): string {
  let d = so(valor);
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

export const emailValido = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

/** Confere os dados da empresa (todos opcionais). Devolve o primeiro erro. */
export function erroDaEmpresa(e: Empresa): string | null {
  for (const [k, v] of Object.entries(e)) {
    const erro = erroDeTexto(ROTULOS[k] ?? k, v, limiteDoCampo(k));
    if (erro) return erro;
  }
  if (e.cnpj && !cnpjValido(e.cnpj)) return "CNPJ: confira os 14 números (os dígitos finais não batem).";
  if (e.email && !emailValido(e.email)) return "E-mail: formato inválido (ex.: contato@empresa.com.br).";
  if (e.telefone && !/^\d{10,11}$/.test(so(e.telefone))) return "Telefone: só números, com DDD (10 ou 11 dígitos).";
  return null;
}

/**
 * Bloco final "Responsável / Contato" dos Termos e da Privacidade publicados (montado na rota).
 * Só os campos preenchidos; com todos vazios, devolve "" (nada é acrescentado).
 */
export function blocoEmpresa(e: Empresa, whatsapp: string): string {
  const t = (v: string) => v.trim();
  const fim = (v: string) => (/[.!?]$/.test(v) ? v : v + ".");
  const razao = t(e.razao_social), fantasia = t(e.nome_fantasia), cnpj = so(e.cnpj);
  const email = e.email.trim(), tel = so(e.telefone), enc = t(e.encarregado), end = t(e.endereco);
  if (!razao && !fantasia && !cnpj && !email && !tel && !enc && !end) return "";
  const linhas: string[] = [];
  const nome = razao ? razao + (fantasia ? ` (${fantasia})` : "") : fantasia;
  const resp = [nome, cnpj && `CNPJ ${fmtCnpj(cnpj)}`].filter(Boolean).join(", ");
  if (resp) linhas.push(`**Responsável:** ${fim(resp)}`);
  const contato = [email, tel && fmtTelefone(tel), so(whatsapp) && `WhatsApp ${fmtTelefone(whatsapp)}`].filter(Boolean).join(" · ");
  if (contato) linhas.push(`**Contato sobre dados pessoais:** ${fim(contato)}`);
  if (enc) linhas.push(`**Encarregado:** ${fim(enc)}`);
  if (end) linhas.push(`**Endereço:** ${fim(end)}`);
  return linhas.join("\n\n");
}

/** Só **negrito** é permitido: recusa qualquer < ou >. */
export function erroDeTexto(rotulo: string, valor: string, limite: number): string | null {
  if (/[<>]/.test(valor)) return `${rotulo}: não use HTML (os sinais < e >). Para negrito, escreva **texto**.`;
  if (valor.length > limite) return `${rotulo}: no máximo ${limite} caracteres (tem ${valor.length}).`;
  return null;
}

/** Aceita youtube.com/watch?v=, youtu.be/ e youtube.com/shorts/. Devolve o ID ou null. */
export function idDoYoutube(link: string): string | null {
  const s = link.trim();
  if (!s) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  let id: string | null = null;
  if (host === "youtube.com" && u.pathname === "/watch") id = u.searchParams.get("v");
  else if (host === "youtube.com" && u.pathname.startsWith("/shorts/")) id = u.pathname.split("/")[2] ?? null;
  else if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export const linkDoYoutube = (id: string | null) => (id ? `https://youtu.be/${id}` : "");

/** Segundos ↔ mm:ss. */
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export function segundos(t: string): number | null {
  const m = /^(\d{1,3}):([0-5]\d)$/.exec(t.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
