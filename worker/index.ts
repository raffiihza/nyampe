import { app } from "./app";

// Cloudflare looks for these two classes by name (see durable_objects in wrangler.jsonc).
export { LoginDesk } from "./login-desk";
export { ReportBook } from "./report-book";

export default app;
