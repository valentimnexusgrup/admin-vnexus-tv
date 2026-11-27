"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

const ContextoToast = createContext<(mensagem: string) => void>(() => {});

/** Toast igual ao atoast() do protótipo: aparece por 2 s no rodapé do painel. */
export function ProvedorToast({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState("");
  const [visivel, setVisivel] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mostrar = useCallback((mensagem: string) => {
    setMsg(mensagem);
    setVisivel(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisivel(false), 2000);
  }, []);

  return (
    <ContextoToast value={mostrar}>
      {children}
      <div className={visivel ? "toast show" : "toast"} role="status" aria-live="polite">
        {msg}
      </div>
    </ContextoToast>
  );
}

export function useToast() {
  return useContext(ContextoToast);
}
