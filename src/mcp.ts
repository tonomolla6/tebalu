import { env } from "cloudflare:workers";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";
import type { Env } from "./contract.ts";
import { MCP_INSTRUCTIONS } from "./kit/index.ts";
import { TOOL_NAMES, TOOLS, type ToolDefinition } from "./tools/definitions.ts";
import { runTool } from "./tools/run.ts";

const settings = env as unknown as Env;

function createServer() {
  const server = new McpServer({ name: "agentcrewroom", title: "AgentCrewroom", version: "0.1.0", websiteUrl: settings.PUBLIC_URL }, { instructions: MCP_INSTRUCTIONS });
  for (const name of TOOL_NAMES) {
    const tool: ToolDefinition = TOOLS[name];
    server.registerTool(
      name,
      { description: tool.description, inputSchema: tool.input, annotations: { readOnlyHint: tool.readOnly ?? false, destructiveHint: tool.destructive ?? false, openWorldHint: false } },
      async (args: unknown) => {
        const agentId = String(getMcpAuthContext()?.props.agentId ?? "");
        const result = await runTool(settings, agentId, name, args);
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

export const mcpApi = { fetch: (request: Request, workerEnv: Env, ctx: ExecutionContext) => handler(request, workerEnv, ctx) };
