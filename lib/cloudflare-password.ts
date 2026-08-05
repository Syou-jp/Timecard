import { getCloudflareContext } from "@opennextjs/cloudflare";

export async function verifyCloudflarePassword(password: string, storedHash: string) {
  const env = getCloudflareContext().env as unknown as {
    PASSWORD_SERVICE?: { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> };
  };
  if (!env.PASSWORD_SERVICE) {
    throw new Error("PASSWORD_SERVICE binding is not configured");
  }
  let response: Response;
  try {
    response = await env.PASSWORD_SERVICE.fetch("https://password-verifier/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password, storedHash }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown service error";
    throw new Error(`PASSWORD_SERVICE request failed: ${message}`);
  }
  if (!response.ok) return false;
  const result = await response.json() as { valid?: boolean };
  return result.valid === true;
}

export async function hashCloudflarePassword(password: string) {
  const env = getCloudflareContext().env as unknown as {
    PASSWORD_SERVICE?: { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> };
  };
  if (!env.PASSWORD_SERVICE) {
    throw new Error("PASSWORD_SERVICE binding is not configured");
  }
  const response = await env.PASSWORD_SERVICE.fetch("https://password-verifier/hash", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "hash", password }),
  });
  if (!response.ok) throw new Error("Password hashing service failed");
  const result = await response.json() as { hash?: string };
  if (!result.hash?.startsWith("$2")) throw new Error("Password hashing service returned an invalid result");
  return result.hash;
}
