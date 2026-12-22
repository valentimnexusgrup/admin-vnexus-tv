/**
 * Esqueleto enquanto a aba carrega (prompt 17). Fora do protótipo: só .agrid e .acard,
 * com barras cinza e o "vx-pulse" que o painel já tem. Sem texto novo.
 */
const barra = (largura: string, altura = 12) => (
  <div style={{ width: largura, height: altura, borderRadius: 6, background: "rgba(255,255,255,.06)", marginBottom: 12 }} />
);

export default function Carregando() {
  return (
    <div aria-busy="true" style={{ animation: "vx-pulse 1.4s ease-in-out infinite" }}>
      <div className="agrid" style={{ marginBottom: 14 }}>
        {[0, 1, 2].map((i) => (
          <div className="acard" key={i}>
            {barra("40%")}
            {barra("60%", 26)}
            {barra("80%", 10)}
          </div>
        ))}
      </div>
      <div className="acard">
        {barra("30%", 16)}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i}>{barra(`${90 - i * 7}%`)}</div>
        ))}
      </div>
    </div>
  );
}
