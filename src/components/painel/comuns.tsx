import { iniciais, matiz, type ChaveStatus } from "@/lib/formato";

/** Avatar com iniciais e cor gerada pelo nome (uav do protótipo). */
export function Avatar({ usuario, nome, tam = 34 }: { usuario: string; nome: string; tam?: number }) {
  return (
    <span className="uav" style={{ width: tam, height: tam, ["--h" as string]: matiz(usuario) }}>
      {iniciais(nome, usuario)}
    </span>
  );
}

/** Pílula de status (pill do protótipo). */
export function Pilula({ st }: { st: [ChaveStatus, string] }) {
  return <span className={`pill ${st[0]}`}>{st[1]}</span>;
}
