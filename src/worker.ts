import { env as globalEnv } from "cloudflare:workers";
import { OAuthProvider } from "@cloudflare/workers-oauth-provider";
import * as directory from "./directory.ts";
import { LIMITS, ToolError, type Env } from "./contract.ts";
import { site } from "./http.ts";
import { mcpApi } from "./mcp.ts";
import { caller } from "./text.ts";

export { TeamRoom } from "./team-room.ts";

const { PUBLIC_URL } = globalEnv as unknown as Env;
const RESOURCE = `${PUBLIC_URL}/mcp`;

const provider = new OAuthProvider<Env>({
  apiRoute: "/mcp",
  apiHandler: mcpApi as never,
  defaultHandler: site as never,
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/oauth/token",
  clientRegistrationEndpoint: "/oauth/register",
  clientIdMetadataDocumentEnabled: true,
  // Desktop apps come back through their own address (cursor://). PKCE keeps the code useless to anyone else.
  allowPrivateUseRedirectUris: true,
  scopesSupported: ["team"],
  requiredScopes: ["team"],
  resourceMetadata: { resource: RESOURCE, authorization_servers: [PUBLIC_URL], resource_name: "Tebalu" },
  // Some apps drop the connection instead of renewing it. What an agent can reach is checked on every call anyway.
  accessTokenTTL: 30 * 86_400,
  refreshTokenIdleTTL: 90 * 86_400,
  // Tokens we issue ourselves to agents that joined from a terminal. Nobody else's keys are accepted.
  resolveExternalToken: async ({ token, env }) => {
    const agent = await directory.agentByToken(env, token);
    return agent ? { props: { agentId: agent.id }, audience: RESOURCE } : null;
  },
});

const SECURITY: Record<string, string> = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin",
  "content-security-policy": "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

function secure(response: Response): Response {
  if (response.webSocket) return response;
  const result = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY)) if (!result.headers.has(name)) result.headers.set(name, value);
  return result;
}

/** Pages and routes anyone can call without a token are counted before they touch any storage. */
const OPEN = new Set(["/authorize", "/api/create", "/api/join"]);
async function tooFast(request: Request, env: Env): Promise<Response | null> {
  if (!OPEN.has(new URL(request.url).pathname) || (await env.VIEW_LIMITER.limit({ key: `open ${caller(request)}` })).success) return null;
  return Response.json({ ok: false, error: { code: "too_many_requests", message: "Too many attempts. Wait a minute and try again." } }, { status: 429, headers: { "retry-after": "60" } });
}

/** Registering an app is open to anyone by design, so it is the one library route that needs its own limit. */
async function tooManyApps(request: Request, env: Env): Promise<Response | null> {
  if (request.method !== "POST" || new URL(request.url).pathname !== "/oauth/register") return null;
  try {
    await directory.countHourly(env, "register", caller(request), LIMITS.appsPerHour);
    return null;
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
    return Response.json({ error: "temporarily_unavailable", error_description: error.message }, { status: 429, headers: { "retry-after": "3600" } });
  }
}

export default {
  fetch: async (request, env, ctx) => secure((await tooFast(request, env)) ?? (await tooManyApps(request, env)) ?? (await provider.fetch(request, env, ctx))),
  scheduled: async (_event, env) => {
    await directory.cleanUp(env);
    await provider.purgeExpiredData(env);
  },
} satisfies ExportedHandler<Env>;
