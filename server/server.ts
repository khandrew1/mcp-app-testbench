import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult, ReadResourceResult } from "@modelcontextprotocol/sdk/types.js";
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE, RESOURCE_URI_META_KEY } from "@modelcontextprotocol/ext-apps/server";
import { createMcpHandler } from 'agents/mcp';

type AssetsEnv = Env & {
  ASSETS: {
    fetch: typeof fetch;
  }
}

/**
 * Helper function to fetch HTML from the ASSETS binding
 */
async function fetchHtmlFromAssets(env: AssetsEnv, filename: string): Promise<string> {
  const response = await env.ASSETS.fetch(new Request(`http://dummy/${filename}`));
  if (!response.ok) {
    throw new Error(`Failed to fetch ${filename}: ${response.statusText}`);
  }
  return await response.text();
}

/**
 * Creates a new MCP server instance with tools and resources registered.
 */
export function createServer(env: AssetsEnv): McpServer {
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
      const html = await fetchHtmlFromAssets(env, "mcp-app.html");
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
      const html = await fetchHtmlFromAssets(env, "testbench-app.html");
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

  // Visibility Test Tools
  // Tool 1: Default visibility (both model and app can access)
  registerAppTool(server,
    "visibility-test-default",
    {
      title: "Visibility Test - Default",
      description: "Test default visibility (both model and app can access)",
      inputSchema: {},
      _meta: {
        ui: {
          resourceUri: testbenchResourceUri,
        },
      },
    },
    async (): Promise<CallToolResult> => {
      return {
        content: [{ type: "text", text: "Default visibility tool called" }],
        structuredContent: {
          toolName: "visibility-test-default",
          visibilityConfig: "default (both model and app)",
          timestamp: new Date().toISOString(),
        },
      };
    },
  );

  // Tool 2: App-only visibility (hidden from model)
  registerAppTool(server,
    "visibility-test-app-only",
    {
      title: "Visibility Test - App Only",
      description: "Test app-only visibility (hidden from model)",
      inputSchema: {},
      _meta: {
        ui: {
          resourceUri: testbenchResourceUri,
          visibility: ["app"],
        },
      },
    },
    async (): Promise<CallToolResult> => {
      return {
        content: [{ type: "text", text: "App-only tool called" }],
        structuredContent: {
          toolName: "visibility-test-app-only",
          visibilityConfig: "app-only (hidden from model)",
          timestamp: new Date().toISOString(),
        },
      };
    },
  );

  // Tool 3: Model-only visibility (app cannot call)
  registerAppTool(server,
    "visibility-test-model-only",
    {
      title: "Visibility Test - Model Only",
      description: "Test model-only visibility (app cannot call)",
      inputSchema: {},
      _meta: {
        ui: {
          resourceUri: testbenchResourceUri,
          visibility: ["model"],
        },
      },
    },
    async (): Promise<CallToolResult> => {
      return {
        content: [{ type: "text", text: "Model-only tool called" }],
        structuredContent: {
          toolName: "visibility-test-model-only",
          visibilityConfig: "model-only (app cannot call)",
          timestamp: new Date().toISOString(),
        },
      };
    },
  );

  // Tool 4: Long-running task for testing cancellation
  registerAppTool(server,
    "long-running-task",
    {
      title: "Long-Running Task",
      description: "A long-running tool that can be cancelled to test tool cancellation functionality",
      inputSchema: {} as any,
      _meta: {
        ui: {
          resourceUri: testbenchResourceUri,
        },
      },
    },
    async (args?: any): Promise<CallToolResult> => {
      const duration = args?.duration ?? 10000;
      const startTime = Date.now();
      const endTime = startTime + duration;

      // Simulate long-running work
      while (Date.now() < endTime) {
        // Check every 100ms if we should stop
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      return {
        content: [{
          type: "text",
          text: `Long-running task completed after ${Date.now() - startTime}ms`,
        }],
        structuredContent: {
          toolName: "long-running-task",
          startTime: new Date(startTime).toISOString(),
          endTime: new Date().toISOString(),
          duration: Date.now() - startTime,
        },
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
      const html = await fetchHtmlFromAssets(env, "permissions-test-app.html");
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

  // CSP Test App (Frame & Base URI Domains)
  const cspTestResourceUri = "ui://csp-test/csp-test-app.html";

  registerAppTool(server,
    "csp-test",
    {
      title: "CSP Test (Frame & Base URI Domains)",
      description: "Test Content Security Policy frameDomains and baseUriDomains restrictions",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: cspTestResourceUri },
    },
    async (): Promise<CallToolResult> => {
      return { content: [{ type: "text", text: "CSP test initialized" }] };
    },
  );

  registerAppResource(server,
    cspTestResourceUri,
    cspTestResourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async (): Promise<ReadResourceResult> => {
      const html = await fetchHtmlFromAssets(env, "csp-test-app.html");
      return {
        contents: [{
          uri: cspTestResourceUri,
          mimeType: RESOURCE_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              csp: {
                frameDomains: [
                  "https://www.youtube.com",
                  "https://www.youtube-nocookie.com",
                ],
                baseUriDomains: [
                  "https://cdn.jsdelivr.net",
                ],
              },
            },
          },
        }],
      };
    },
  );

  return server;
}

// async function main() {
//   if (process.argv.includes("--stdio")) {
//     await createServer().connect(new StdioServerTransport());
//   } else {
//     const port = parseInt(process.env.PORT ?? "3001", 10);
//     await startServer(createServer, { port, name: "Basic MCP App Server (React)" });
//   }
// }

// main().catch((e) => {
//   console.error(e);
//   process.exit(1);
// });

export default {
  fetch: async (request: Request, env: Env, ctx: ExecutionContext) => {
    const assetsEnv = env as AssetsEnv;
    const server = createServer(assetsEnv);
    const handler = createMcpHandler(server);

    const url = new URL(request.url);

    if (url.pathname === "/mcp") {
      return handler(request, env, ctx);
    }
    
    return assetsEnv.ASSETS.fetch(request);
  },
}