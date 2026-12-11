// Wer nach der Freigabe einen Zugang bekommen darf.
//
// Bei Supabase darf sich jeder MCP-Client selbst registrieren. Einen Zugang
// bekommt er aber erst, wenn Julian auf dieser Seite zustimmt, und zustimmen
// lässt die Seite nur, wenn die Antwort an Claude geht. Die Adressen stehen in
// Claudes Dokumentation ("Get started with custom connectors using remote MCP").

var claudeRedirects = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];

/** Geht diese Rückadresse genau an Claude? Ähnliche Adressen zählen nicht. */
function isClaudeRedirect(address) {
  if (typeof address !== "string") return false;
  var url;
  try {
    url = new URL(address);
  } catch (error) {
    return false;
  }
  // Benutzername, Port oder ein angehängter Teil machen aus einer bekannten Adresse eine fremde.
  if (url.username || url.password || url.port || url.hash) return false;
  return claudeRedirects.indexOf(url.origin + url.pathname) !== -1;
}
