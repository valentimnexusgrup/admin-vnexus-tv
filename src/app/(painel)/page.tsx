import { exigirAdmin } from "@/lib/auth";
import { BotaoSair } from "./botao-sair";

// Provisório (etapa 5): a estrutura real do painel entra na etapa 6.
export default async function VisaoGeral() {
  const admin = await exigirAdmin();
  return (
    <div className="adm">
      <main className="amain" style={{ padding: 30 }}>
        <header className="ahead" style={{ padding: 0 }}>
          <div>
            <h1>Visão geral</h1>
          </div>
          <span className="sp" />
          <BotaoSair />
        </header>
        <p className="adesc" style={{ marginTop: 16 }}>
          Logado como @{admin.usuario}
        </p>
      </main>
    </div>
  );
}
