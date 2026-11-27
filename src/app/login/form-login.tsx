"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { emailDoUsuario } from "@/lib/usuario";

type Etapa = "carregando" | "senha" | "ativar" | "codigo";

const MSG_RESTRITO = "Acesso restrito ao administrador.";

export function FormLogin({ erroInicial }: { erroInicial: string }) {
  const router = useRouter();
  const supabase = useMemo(() => criarClienteNavegador(), []);

  const [etapa, setEtapa] = useState<Etapa>("carregando");
  const [erro, setErro] = useState(erroInicial);
  const [ocupado, setOcupado] = useState(false);

  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");

  const [fatorId, setFatorId] = useState("");
  const [qr, setQr] = useState("");
  const [segredo, setSegredo] = useState("");

  const entrar = useCallback(() => {
    router.replace("/");
    router.refresh();
  }, [router]);

  /** Depois da senha: confere se é admin e decide a etapa da verificação. */
  const seguir = useCallback(async () => {
    const { data: ehAdmin, error: e1 } = await supabase.rpc("is_admin");
    if (e1 || !ehAdmin) {
      await supabase.auth.signOut();
      setErro(MSG_RESTRITO);
      setEtapa("senha");
      return;
    }

    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel === "aal2") return entrar();
    const { data: cfg2fa } = await supabase.from("config_app").select("valor").eq("chave", "admin_2fa").maybeSingle();
    if (cfg2fa?.valor === "false") return entrar(); // desligada em Configurações

    const { data: fatores } = await supabase.auth.mfa.listFactors();
    const verificado = fatores?.totp.find((f) => f.status === "verified");
    if (verificado) {
      setFatorId(verificado.id);
      setEtapa("codigo");
      return;
    }

    // Primeiro acesso: cadastra o app autenticador.
    for (const f of fatores?.all ?? []) {
      if (f.factor_type === "totp" && f.status !== "verified") {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
    }
    const { data: novo, error: e2 } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Painel VNEXUS TV",
      issuer: "VNEXUS TV",
    });
    if (e2 || !novo) {
      setErro("Não foi possível iniciar a verificação em duas etapas. Tente de novo.");
      setEtapa("senha");
      return;
    }
    setFatorId(novo.id);
    setQr(novo.totp.qr_code);
    setSegredo(novo.totp.secret);
    setEtapa("ativar");
  }, [supabase, entrar]);

  // Já tem sessão (ex.: voltou para /login no meio da verificação)?
  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!vivo) return;
      if (data.session && !erroInicial) seguir();
      else {
        if (data.session) supabase.auth.signOut();
        setEtapa("senha");
      }
    });
    return () => {
      vivo = false;
    };
  }, [supabase, seguir, erroInicial]);

  async function aoEntrar(e: FormEvent) {
    e.preventDefault();
    if (!usuario.trim() || !senha) return;
    setOcupado(true);
    setErro("");
    const { error } = await supabase.auth.signInWithPassword({
      email: emailDoUsuario(usuario),
      password: senha,
    });
    if (error) {
      setErro("Usuário ou senha incorretos.");
      setOcupado(false);
      return;
    }
    setSenha("");
    await seguir();
    setOcupado(false);
  }

  async function aoVerificar(e: FormEvent) {
    e.preventDefault();
    const c = codigo.replace(/\D/g, "");
    if (c.length !== 6) return;
    setOcupado(true);
    setErro("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fatorId, code: c });
    if (error) {
      setErro("Código inválido. Tente de novo.");
      setCodigo("");
      setOcupado(false);
      return;
    }
    entrar();
  }

  async function sair() {
    await supabase.auth.signOut();
    setCodigo("");
    setErro("");
    setEtapa("senha");
  }

  return (
    <div className="acard lg-card">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo oficial, sem otimização */}
      <img className="logo" src="/logo.png" alt="VNEXUS TV" />
      <div className="atag">PAINEL ADMINISTRATIVO</div>

      {etapa === "carregando" && <p className="adesc" style={{ textAlign: "center", margin: 0 }}>Carregando…</p>}

      {etapa === "senha" && (
        <form onSubmit={aoEntrar}>
          <h1>Entrar no painel</h1>
          <p className="adesc" style={{ margin: 0 }}>Use o mesmo usuário e senha do app.</p>
          <label className="al" htmlFor="lg-usuario">Usuário</label>
          <input
            id="lg-usuario"
            className="ainput"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="seu.usuario"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoFocus
          />
          <label className="al" htmlFor="lg-senha">Senha</label>
          <input
            id="lg-senha"
            className="ainput"
            type="password"
            autoComplete="current-password"
            placeholder="••••••"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          {erro && <div className="lg-erro" role="alert">{erro}</div>}
          <button className="abtn pri" style={{ width: "100%", marginTop: 16, justifyContent: "center" }} disabled={ocupado}>
            {ocupado ? "Entrando…" : "Entrar"}
          </button>
        </form>
      )}

      {etapa === "ativar" && (
        <form onSubmit={aoVerificar}>
          <h1>Verificação em duas etapas</h1>
          <p className="adesc">
            Primeiro acesso: escaneie o QR Code com um app autenticador (Google Authenticator, Microsoft Authenticator
            ou Authy) e digite o código de 6 dígitos.
          </p>
          <div className="lg-qr">
            {/* eslint-disable-next-line @next/next/no-img-element -- QR Code gerado pelo Supabase */}
            {qr && <img src={qr} alt="QR Code da verificação em duas etapas" />}
          </div>
          <p className="lg-secret">Sem câmera? Digite a chave: <b>{segredo}</b></p>
          <CampoCodigo valor={codigo} mudar={setCodigo} />
          {erro && <div className="lg-erro" role="alert">{erro}</div>}
          <button className="abtn pri" style={{ width: "100%", marginTop: 16, justifyContent: "center" }} disabled={ocupado}>
            {ocupado ? "Confirmando…" : "Ativar e entrar"}
          </button>
          <button type="button" className="lg-link" onClick={sair}>Sair</button>
        </form>
      )}

      {etapa === "codigo" && (
        <form onSubmit={aoVerificar}>
          <h1>Verificação em duas etapas</h1>
          <p className="adesc" style={{ margin: 0 }}>Digite o código de 6 dígitos do seu app autenticador.</p>
          <CampoCodigo valor={codigo} mudar={setCodigo} />
          {erro && <div className="lg-erro" role="alert">{erro}</div>}
          <button className="abtn pri" style={{ width: "100%", marginTop: 16, justifyContent: "center" }} disabled={ocupado}>
            {ocupado ? "Confirmando…" : "Confirmar"}
          </button>
          <button type="button" className="lg-link" onClick={sair}>Entrar com outra conta</button>
        </form>
      )}
    </div>
  );
}

function CampoCodigo({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  return (
    <>
      <label className="al" htmlFor="lg-codigo">Código</label>
      <input
        id="lg-codigo"
        className="ainput lg-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        value={valor}
        onChange={(e) => mudar(e.target.value.replace(/\D/g, "").slice(0, 6))}
        autoFocus
      />
    </>
  );
}
