import "server-only";
import { dadosDoTextoAberto, decifrar, mascarar, type CampoMascarado, type DadosLista } from "@/lib/cifra-listas";

export type LinhaLista = {
  tipo: string;
  url_servidor: string | null;
  login: string | null;
  senha: string | null;
  epg_url: string | null;
  credenciais_cifradas: string | null;
};

/**
 * Dados da lista (prompt 17): a forma cifrada; se a lista do admin ainda não tiver,
 * o texto aberto (transição). Devolve null se não der para ler. Nunca registra nada em log.
 */
export function dadosDaLista(l: LinhaLista): DadosLista | null {
  if (l.credenciais_cifradas) {
    try {
      return decifrar(l.credenciais_cifradas);
    } catch {
      // chave ausente ou texto ilegível: tenta o texto aberto (só a lista do admin tem)
    }
  }
  return dadosDoTextoAberto(l);
}

/**
 * Confere se a chave do servidor abre as listas salvas (prompt 20). Só diz se deu certo:
 * o conteúdo é descartado e nada vai a log.
 */
export function chaveConfere(cifradas: string[]): "sim" | "não" | "sem listas para conferir" {
  if (!cifradas.length) return "sem listas para conferir";
  try {
    cifradas.forEach((c) => decifrar(c));
    return "sim";
  } catch {
    return "não";
  }
}

/** Campos mascarados no servidor; o navegador nunca recebe o valor. */
export function camposMascarados(l: LinhaLista): CampoMascarado[] {
  const d = dadosDaLista(l);
  return d ? mascarar(l.tipo, d) : [];
}
