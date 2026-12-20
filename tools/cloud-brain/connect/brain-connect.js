const _bc_title = function _title(htl){return(
htl.html`<h1 style="font-size:24px;margin:0">Connect an app to your Cloud Brain</h1>`
)};
const _bc_card = async function _card(askId, ask, token, words, signInForm, request, ended, failed)
{
  if (!askId) return ended();
  if (!token) return signInForm(words.signIn);
  const got = await ask({ peek: true });
  return got.status === 200 ? request(got.data)
    : got.status === 401 ? signInForm(words.signIn)
    : got.status === 404 ? ended()
    : failed(got.data.message || words.unreachable);
};
const _bc_words = function _words(){return(
{
  signIn: "Sign in with your atproto account to connect this app.",
  ended: "This sign-in has ended. Start it again in your app.",
  extension: ". Your AI can then use the tabs you allow in its panel.",
  services: "It will be able to use the services on your Cloud Brain endpoint, and to add more.",
  warning: "Connect only if you started this yourself.",
  other: "Sign in with the account you want to use.",
  unreachable: "Your Cloud Brain did not answer. Try again."
}
)};
const _bc_askId = function _askId(location, URLSearchParams){return(
new URLSearchParams(location.search).get("id")
)};
const _bc_token = function _token(safeStorage){return(
safeStorage.getItem("brain_session")
)};
const _bc_ask = function _ask(token, askId, fetch){return(
async (more) => {
  try {
    const r = await fetch("/auth/connect", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ id: askId, ...more })
    });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  } catch (e) { return { status: 0, data: {} }; } // no network
}
)};
const _bc_signInForm = function _signInForm(loginWidget, askId, location, URLSearchParams, htl){return(
(text) => {
  const login = loginWidget({
    label: "Sign in",
    submit: "Continue",
    note: "then you sign in at your own provider. This page never sees your password.",
    // a navigation: the page's form-action 'self' stops a form at the redirect to the provider
    signIn: (handle) => {
      location.assign("/auth/login?" + new URLSearchParams({ next: `/auth/connect?id=${askId}`, handle }));
      return new Promise(() => {});
    }
  });
  login.querySelector("button").click();
  return htl.html`<div style="min-height:340px"><style>[data-at-login] { max-width: calc(100vw - 48px) }</style><p>${text}</p>${login}</div>`;
}
)};
const _bc_request = function _request(words, ask, signInForm, ended, location, htl){return(
(r) => {
  const said = htl.html`<p role="alert" style="font-weight:600">${r.refused ? r.message : ""}`;
  const go = htl.html`<button style="font-weight:600;padding:8px 18px">Connect`, no = htl.html`<button style="padding:8px 18px">Cancel`;
  const other = htl.html`<button style="padding:4px 10px;font-size:13px">Use another account`;
  const answer = async (more) => {
    go.disabled = no.disabled = other.disabled = true;
    const { status, data } = await ask(more);
    if (status === 200 && data.next) return location.assign(data.next);
    if (status === 401) return root.replaceChildren(signInForm(words.signIn));
    if (status === 404) return root.replaceChildren(ended());
    said.textContent = data.message || words.unreachable;
    go.disabled = no.disabled = other.disabled = false;
  };
  go.onclick = () => answer({});
  no.onclick = () => answer({ deny: true });
  const root = htl.html`<div>
    ${r.client.extension
      ? htl.html`<p><b>${r.client.extension}</b> asks to connect this Chrome as <b>${r.as}</b>${words.extension}</p>`
      : htl.html`<p><b>${r.client.host}</b> asks to connect as <b>${r.as}</b>.</p>
          <p>${words.services}</p>
          <p style="font-weight:600">${words.warning}</p>
          <p style="font-size:13px;opacity:.75">It calls itself "${r.client.name}". This name is not checked.</p>`}
    ${r.refused ? "" : htl.html`<p style="display:flex;gap:10px">${go}${no}</p>`}
    ${said}
    <p>${other}</p></div>`;
  other.onclick = () => root.replaceChildren(signInForm(words.other));
  return root;
}
)};
const _bc_failed = function _failed(location, htl){return(
(text) => {
  const again = htl.html`<button style="padding:8px 18px">Try again`;
  again.onclick = () => location.reload();
  return htl.html`<div><p role="alert">${text}</p>${again}</div>`;
}
)};
const _bc_noSession = function _noSession(){return(
null
)};
const _bc_ended = function _ended(words, htl){return(
() => htl.html`<p>${words.ended}</p>`
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  $def("_bc_title", "title", ["htl"], _bc_title);  
  $def("_bc_card", "card", ["askId","ask","token","words","signInForm","request","ended","failed"], _bc_card);  
  main.define("words", [], _bc_words);
  main.define("askId", ["location","URLSearchParams"], _bc_askId);
  main.define("token", ["safeStorage"], _bc_token);
  main.define("ask", ["token","askId","fetch"], _bc_ask);
  main.define("signInForm", ["loginWidget","askId","location","URLSearchParams","htl"], _bc_signInForm);
  main.define("request", ["words","ask","signInForm","ended","location","htl"], _bc_request);
  main.define("failed", ["location","htl"], _bc_failed);
  main.define("noSession", [], _bc_noSession);
  main.define("ended", ["words","htl"], _bc_ended);
  main.define("module @tomlarkworthy/at-login", async () => runtime.module((await import("/@tomlarkworthy/at-login.js?v=4")).default));  
  main.define("loginWidget", ["module @tomlarkworthy/at-login", "@variable"], (_, v) => v.import("loginWidget", _.derive([{ name: "noSession", alias: "currentSession" }], main))); // the form always, also where a notebook of this host left a session  
  main.define("module @mbostock/safe-local-storage", async () => runtime.module((await import("/@mbostock/safe-local-storage.js?v=4")).default));  
  main.define("safeStorage", ["module @mbostock/safe-local-storage", "@variable"], (_, v) => v.import("localStorage", "safeStorage", _));  
  return main;
}
