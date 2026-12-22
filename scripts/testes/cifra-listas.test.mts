// Testes da cifra das listas (prompt 17). Chave e nonce de TESTE, fixos; nunca a chave real.
// Vetor conferido com Web Crypto e com a biblioteca cryptography do Python.
// Rodar: npx tsx --conditions=react-server scripts/testes/cifra-listas.test.mts
import assert from "node:assert/strict";
import { cifrar, decifrar, validarDados, mascarar, dadosDoTextoAberto } from "../../src/lib/cifra-listas";

const K = Buffer.alloc(32, 7);
const K2 = Buffer.alloc(32, 8);
const N = Buffer.alloc(12, 1);
let n = 0;
const ok = (nome: string, f: () => void) => { f(); n++; console.log("ok -", nome); };

const x = { servidor: "http://abcdef.shop:8080", usuario: "cliente1", senha: "s3nh@" };
ok("vetor fixo", () => {
  const c = cifrar(x, K, N);
  assert.equal(c, cifrar(x, K, N));
  assert.equal(Buffer.from(c, "base64").subarray(0, 12).toString("hex"), "010101010101010101010101");
  assert.equal(c, "AQEBAQEBAQEBAQEBDcP60uLJhWq+pv4bUl8ERdjBO9t59Vh3PVdtEQ7bRoH6gjCAvj+n9S0HKXmoEcyjrHiFazjQizqTYIsqpUfr/cjFZBJ9/1hFI3pkAjNe52XRNEcNkFfslJzQyg==");
});
ok("cifra e decifra", () => assert.deepEqual(decifrar(cifrar(x, K), K), x));
ok("nonce novo a cada gravação", () => assert.notEqual(cifrar(x, K), cifrar(x, K)));
ok("tag adulterada recusada", () => {
  const b = Buffer.from(cifrar(x, K, N), "base64"); b[b.length - 1] ^= 1;
  assert.throws(() => decifrar(b.toString("base64"), K));
});
ok("texto adulterado recusado", () => {
  const b = Buffer.from(cifrar(x, K, N), "base64"); b[14] ^= 1;
  assert.throws(() => decifrar(b.toString("base64"), K));
});
ok("chave errada recusada", () => assert.throws(() => decifrar(cifrar(x, K), K2)));

ok("validação xtream", () => {
  assert.deepEqual(validarDados("xtream", x), { ok: true, dados: x });
  assert.deepEqual(validarDados("xtream", { ...x, servidor: "ftp://a.com" }), { ok: false, campo: "servidor" });
  assert.deepEqual(validarDados("xtream", { ...x, usuario: "" }), { ok: false, campo: "usuario" });
  assert.deepEqual(validarDados("xtream", { ...x, senha: "" }), { ok: false, campo: "senha" });
  assert.deepEqual(validarDados("xtream", { ...x, epg: "nada" }), { ok: false, campo: "epg" });
  assert.deepEqual(validarDados("xtream", { ...x, epg: "" }), { ok: true, dados: x });
});
ok("validação m3u e mac", () => {
  assert.deepEqual(validarDados("m3u", { url: "https://lista.exemplo.com/get.php?u=a&p=b" }).ok, true);
  assert.deepEqual(validarDados("m3u", { url: "javascript:alert(1)" }), { ok: false, campo: "url" });
  assert.deepEqual(validarDados("mac", { portal: "http://portal.tv/c/", mac: "00-1a-79-ab-cd-ef" }), { ok: true, dados: { portal: "http://portal.tv/c/", mac: "00:1A:79:AB:CD:EF" } });
  assert.deepEqual(validarDados("mac", { portal: "http://portal.tv/c/", mac: "001A79" }), { ok: false, campo: "mac" });
  assert.deepEqual(validarDados("outro", {}), { ok: false, campo: "tipo" });
  assert.deepEqual(validarDados("m3u", "texto"), { ok: false, campo: "dados" });
  assert.deepEqual(validarDados("m3u", { url: "https://a.com/" + "x".repeat(3000) }), { ok: false, campo: "url" });
});
ok("máscaras", () => {
  assert.deepEqual(mascarar("xtream", { ...x, epg: "http://epg.exemplo.com/a.xml" }), [
    { rotulo: "Servidor", valor: "ab***.shop" },
    { rotulo: "Usuário", valor: "cl***" },
    { rotulo: "Senha", valor: "••••" },
    { rotulo: "EPG", valor: "ep***.com" },
  ]);
  assert.deepEqual(mascarar("mac", { portal: "http://portal.tv/c/", mac: "00:1A:79:AB:CD:EF" }), [
    { rotulo: "Portal", valor: "po***.tv" },
    { rotulo: "MAC", valor: "00:1A:79:**:**:**" },
  ]);
  const m = mascarar("m3u", { url: "https://user:pass@lista.exemplo.com/get.php?username=u&password=p" });
  assert.deepEqual(m, [{ rotulo: "URL", valor: "li***.com" }]);
  assert.ok(!JSON.stringify(m).includes("pass") && !JSON.stringify(m).includes("get.php"));
});
ok("transição pelo texto aberto", () => {
  assert.deepEqual(dadosDoTextoAberto({ tipo: "xtream", url_servidor: x.servidor, login: x.usuario, senha: x.senha, epg_url: null }), x);
  assert.equal(dadosDoTextoAberto({ tipo: "xtream", url_servidor: null, login: null, senha: null, epg_url: null }), null);
});
console.log(`\n${n} testes ok`);
