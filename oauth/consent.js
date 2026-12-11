// Anmelden und Claude freigeben.
//
// Supabase Auth schickt den Browser mit `?authorization_id=…` hierher, sobald
// Claude sich verbinden will. Die Seite meldet Julian an, zeigt, wer anfragt,
// und gibt seine Entscheidung an Supabase weiter. Den Zugang selbst stellt
// Supabase aus, nicht diese Seite.
//
// Die Anmeldung bleibt nur im Arbeitsspeicher dieser Seite: Auf github.io
// teilen sich alle Seiten eines Kontos den Speicher des Browsers.

(function () {
  "use strict";

  var sections = ["loading", "sign-in", "consent", "refused", "message"];
  function element(id) { return document.getElementById(id); }
  function show(id) {
    sections.forEach(function (name) { element(name).hidden = name !== id; });
  }
  function message(text) {
    element("message-text").textContent = text;
    show("message");
  }
  function fail(target, text) {
    target.textContent = text;
    target.hidden = false;
  }

  var authorizationID = new URLSearchParams(window.location.search).get("authorization_id");
  if (!authorizationID) {
    message("Diese Seite öffnet sich von selbst, wenn du Sergeant Time in Claude verbindest. Hier gibt es sonst nichts zu tun.");
    return;
  }

  var settings = window.SERGEANT_TIME;
  var client = window.supabase.createClient(settings.url, settings.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  /** Weiter zu Claude, aber nur dorthin. */
  function leave(address) {
    if (isClaudeRedirect(address)) {
      window.location.replace(address);
    } else {
      message("Die Antwort sollte an eine Adresse gehen, die nicht zu Claude gehört. Es wurde nichts weitergegeben.");
    }
  }

  function loadRequest() {
    show("loading");
    client.auth.oauth.getAuthorizationDetails(authorizationID).then(function (result) {
      if (result.error || !result.data) {
        message("Die Anfrage ist abgelaufen oder ungültig. Starte das Verbinden in Claude bitte noch einmal.");
        return;
      }
      var request = result.data;
      // Schon früher zugestimmt: Supabase nennt gleich die Adresse für den Rückweg.
      if (!("authorization_id" in request)) {
        leave(request.redirect_url);
        return;
      }
      var name = (request.client && request.client.name) || "Unbekannt";
      if (!isClaudeRedirect(request.redirect_uri)) {
        element("refused-name").textContent = name;
        element("refused-redirect").textContent = request.redirect_uri;
        show("refused");
        // Die Anfrage wird abgelehnt, der Rückweg zur fremden Adresse aber nicht angetreten.
        client.auth.oauth.denyAuthorization(authorizationID, { skipBrowserRedirect: true });
        return;
      }
      element("client-name").textContent = name;
      element("user-email").textContent = (request.user && request.user.email) || "";
      element("redirect").textContent = request.redirect_uri;
      show("consent");
    });
  }

  function decide(approve) {
    var buttons = [element("approve"), element("deny")];
    buttons.forEach(function (button) { button.disabled = true; });
    var call = approve
      ? client.auth.oauth.approveAuthorization(authorizationID, { skipBrowserRedirect: true })
      : client.auth.oauth.denyAuthorization(authorizationID, { skipBrowserRedirect: true });
    call.then(function (result) {
      if (result.error || !result.data) {
        buttons.forEach(function (button) { button.disabled = false; });
        fail(element("consent-error"), "Das hat nicht geklappt. Starte das Verbinden in Claude bitte noch einmal.");
        return;
      }
      leave(result.data.redirect_url);
    });
  }

  element("approve").addEventListener("click", function () { decide(true); });
  element("deny").addEventListener("click", function () { decide(false); });

  element("sign-in-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var button = element("sign-in-button");
    var error = element("sign-in-error");
    error.hidden = true;
    button.disabled = true;
    client.auth.signInWithPassword({
      email: element("email").value.trim(),
      password: element("password").value,
    }).then(function (result) {
      button.disabled = false;
      element("password").value = "";
      if (result.error) {
        fail(error, "Die Anmeldung hat nicht geklappt. Bitte E-Mail-Adresse und Passwort prüfen.");
        return;
      }
      loadRequest();
    });
  });

  show("sign-in");
  element("email").focus();
})();
