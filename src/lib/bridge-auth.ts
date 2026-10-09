// Shared check for the n8n bridge endpoints: header x-tools-key must equal BRIDGE_SECRET.
export function isAuthorizedBridgeRequest(request: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const provided = request.headers.get("x-tools-key") ?? "";
  if (provided.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= provided.charCodeAt(i) ^ secret.charCodeAt(i);
  return diff === 0;
}

export const WHATSAPP_GATEWAY_URL = "https://connector-gateway.lovable.dev/whatsapp";

export function gatewayHeaders(): Record<string, string> | null {
  const lovable = process.env["LOVABLE_API_KEY"];
  const wa = process.env["WHATSAPP_API_KEY"];
  if (!lovable || !wa) return null;
  return { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": wa };
}
