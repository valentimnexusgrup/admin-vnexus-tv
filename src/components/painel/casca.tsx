"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

const Contexto = createContext<{ aberto: boolean; abrir: () => void; fechar: () => void }>({
  aberto: false,
  abrir: () => {},
  fechar: () => {},
});

/** Menu recolhível no celular (no computador o menu lateral fica sempre visível). */
export function useMenuMovel() {
  return useContext(Contexto);
}

export function CascaPainel({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <Contexto value={{ aberto, abrir: () => setAberto(true), fechar: () => setAberto(false) }}>
      <div className={aberto ? "adm menu-aberto" : "adm"}>
        {children}
        <div className="amenu-fundo" onClick={() => setAberto(false)} />
      </div>
    </Contexto>
  );
}
