import { DurableObject } from "cloudflare:workers";
import bcrypt from "bcryptjs";

export class PasswordVerifier extends DurableObject {
  async fetch(request: Request) {
    const { action = "verify", password, storedHash } = await request.json() as {
      action?: "verify" | "hash"; password?: string; storedHash?: string;
    };
    if (!password) return Response.json({ error: "password is required" }, { status: 400 });
    if (action === "hash") {
      return Response.json({ hash: await bcrypt.hash(password, 12) });
    }
    if (!storedHash) return Response.json({ valid: false }, { status: 400 });
    if (!storedHash.startsWith("$2")) return Response.json({ valid: false });
    return Response.json({ valid: await bcrypt.compare(password, storedHash) });
  }
}

type PasswordServiceEnv = {
  PASSWORD_VERIFIER: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(request: Request): Promise<Response> };
  };
};

const passwordService = {
  async fetch(request: Request, env: PasswordServiceEnv) {
    const id = env.PASSWORD_VERIFIER.idFromName("timecard-password-verifier");
    return env.PASSWORD_VERIFIER.get(id).fetch(request);
  },
};

export default passwordService;
