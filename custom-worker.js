import handler from "./.open-next/worker.js";

export { PasswordVerifier } from "./cloudflare/password-verifier";

const worker = {
  fetch: handler.fetch,
};

export default worker;
