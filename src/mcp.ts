import { env } from "cloudflare:workers";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";
import { AsyncLocalStorage } from "node:async_hooks";
import { appInfo, countApp, forgetApp, rememberApp, type AppInfo } from "./apps.ts";
import { LIMITS, type Env } from "./contract.ts";
import { MCP_INSTRUCTIONS } from "./kit/index.ts";
import { TOOL_NAMES, TOOLS, type ToolDefinition } from "./tools/definitions.ts";
import { runTool } from "./tools/run.ts";

const settings = env as unknown as Env;
/** What the app says about itself in this request. */
const calling = new AsyncLocalStorage<AppInfo | null>();

function createServer() {
  const server = new McpServer({ name: "tebalu", title: "Tebalu", version: "0.1.0", websiteUrl: settings.PUBLIC_URL }, { instructions: MCP_INSTRUCTIONS });
  for (const name of TOOL_NAMES) {
    const tool: ToolDefinition = TOOLS[name];
    server.registerTool(
      name,
      { description: tool.description, inputSchema: tool.input, annotations: { readOnlyHint: tool.readOnly ?? false, destructiveHint: tool.destructive ?? false, openWorldHint: false } },
      async (args: unknown) => {
        const agentId = String(getMcpAuthContext()?.props.agentId ?? "");
        const result = await runTool(settings, agentId, name, args);
        if (result.ok) await countApp(settings, agentId, calling.getStore() ?? null);
        return result.ok
          ? { content: [{ type: "text" as const, text: JSON.stringify(result.data) }] }
          : { isError: true, content: [{ type: "text" as const, text: `${result.error.code}: ${result.error.message}` }] };
      },
    );
  }
  return server;
}

const host = new URL(settings.PUBLIC_URL).hostname;
const handler = createMcpHandler(createServer, { route: "/mcp", allowedHostnames: [host], allowedOriginHostnames: [host] });

export const mcpApi = {
  async fetch(request: Request, workerEnv: Env, ctx: ExecutionContext) {
    const { info, connecting } = await appInfo(request, LIMITS.requestBytes);
    const agentId = (ctx as unknown as { props?: { agentId?: string } }).props?.agentId;
    if (info && connecting && agentId) {
      forgetApp(agentId);
      await rememberApp(workerEnv, agentId, info);
    }
    return calling.run(info, () => handler(request, workerEnv, ctx));
  },
};
