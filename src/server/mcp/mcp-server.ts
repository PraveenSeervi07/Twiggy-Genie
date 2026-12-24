import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { z } from "zod";
import {
  MCP_CORE_TOOL_NAMES,
  TOOL_INPUT_SCHEMAS,
  TOOL_METADATA,
} from "@/server/ai/tool-contracts";
import {
  executeAuthorizedTool,
  type ToolPrincipal,
} from "@/server/ai/tool-executor";

export function createTwiggyMcpServer(principal: ToolPrincipal): McpServer {
  const server = new McpServer({
    name: "twiggy-genie-mcp",
    version: "1.0.0",
  });

  for (const toolName of MCP_CORE_TOOL_NAMES) {
    const meta = TOOL_METADATA[toolName];
    const schema = TOOL_INPUT_SCHEMAS[toolName] as z.ZodObject<z.ZodRawShape>;

    server.registerTool(
      toolName,
      {
        description: meta.description,
        inputSchema: schema.shape,
      },
      async (args: Record<string, unknown>) => {
        const outcome = await executeAuthorizedTool({
          principal,
          toolName,
          rawArgs: args,
        });

        if (!outcome.ok) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  error: outcome.error ?? {
                    code: "TOOL_EXECUTION_FAILED",
                    message: "Tool execution failed.",
                  },
                }),
              },
            ],
          };
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(outcome.result ?? {}),
            },
          ],
        };
      },
    );
  }

  return server;
}
