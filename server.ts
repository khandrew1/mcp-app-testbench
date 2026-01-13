import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { CallToolResult, ReadResourceResult } from "@modelcontextprotocol/sdk/types.js";
import fs from "node:fs/promises";
import path from "node:path";
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE, RESOURCE_URI_META_KEY } from "@modelcontextprotocol/ext-apps/server";
import { startServer } from "./server-utils.js";

const DIST_DIR = path.join(import.meta.dirname, "dist");

/**
 * Creates a new MCP server instance with tools and resources registered.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: "Basic MCP App Server (React)",
    version: "1.0.0",
  });

  const resourceUri = "ui://get-time/mcp-app.html";

  registerAppTool(server,
    "get-time",
    {
      title: "Get Time",
      description: "Returns the current server time.",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: resourceUri },
    },
    async (): Promise<CallToolResult> => {
      return { content: [{ type: "text", text: new Date().toISOString() }] };
    },
  );

  registerAppResource(server,
    resourceUri,
    resourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async (): Promise<ReadResourceResult> => {
      const html = await fs.readFile(path.join(DIST_DIR, "mcp-app.html"), "utf-8");
      return {
        contents: [{ uri: resourceUri, mimeType: RESOURCE_MIME_TYPE, text: html }],
      };
    },
  );

  // Test Bench App
  const testbenchResourceUri = "ui://testbench/testbench-app.html";

  registerAppTool(server,
    "testbench",
    {
      title: "MCP App Test Bench",
      description: "Interactive test bench for testing MCP App Spec functions",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: testbenchResourceUri },
    },
    async (): Promise<CallToolResult> => {
      return { content: [{ type: "text", text: "Test bench initialized" }] };
    },
  );

  registerAppResource(server,
    testbenchResourceUri,
    testbenchResourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async (): Promise<ReadResourceResult> => {
      const html = await fs.readFile(path.join(DIST_DIR, "testbench-app.html"), "utf-8");
      return {
        contents: [{
          uri: testbenchResourceUri,
          mimeType: RESOURCE_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              permissions: {
                geolocation: {},
                clipboardWrite: {},
              },
            },
          },
        }],
      };
    },
  );

  // Permissions Test App (Camera & Microphone)
  const permissionsTestResourceUri = "ui://permissions-test/permissions-test-app.html";

  registerAppTool(server,
    "permissions-test",
    {
      title: "Permissions Test (Camera & Microphone)",
      description: "Test camera and microphone permissions",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: permissionsTestResourceUri },
    },
    async (): Promise<CallToolResult> => {
      return { content: [{ type: "text", text: "Permissions test initialized" }] };
    },
  );

  registerAppResource(server,
    permissionsTestResourceUri,
    permissionsTestResourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async (): Promise<ReadResourceResult> => {
      const html = await fs.readFile(path.join(DIST_DIR, "permissions-test-app.html"), "utf-8");
      return {
        contents: [{
          uri: permissionsTestResourceUri,
          mimeType: RESOURCE_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              permissions: {
                camera: {},
                microphone: {},
              },
            },
          },
        }],
      };
    },
  );

  return server;
}

async function main() {
  if (process.argv.includes("--stdio")) {
    await createServer().connect(new StdioServerTransport());
  } else {
    const port = parseInt(process.env.PORT ?? "3001", 10);
    await startServer(createServer, { port, name: "Basic MCP App Server (React)" });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
