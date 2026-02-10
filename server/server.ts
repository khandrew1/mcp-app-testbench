import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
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

  // Tool 4: Tool that never completes (for testing tool-cancelled notification)
  registerAppTool(server,
    "never-completing-tool",
    {
      title: "Never-Completing Tool",
      description: "A tool that hangs forever - used to test tool-cancelled notification. The host should send a tool-cancelled notification when this tool is cancelled.",
      inputSchema: {} as any,
      _meta: {
        ui: {
          resourceUri: testbenchResourceUri,
        },
      },
    },
    async (): Promise<CallToolResult> => {
      // Infinite loop that never resolves - keeps the promise pending forever
      while (true) {
        await new Promise(resolve => setTimeout(resolve, 60000)); // Sleep 60s, repeat forever
      }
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

  // Multi-Tool Dashboard
  const dashboardResourceUri = "ui://dashboard/multi-tool-app.html";

  const quotes = [
    { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
    { text: "Simplicity is the ultimate sophistication.", author: "Leonardo da Vinci" },
    { text: "Talk is cheap. Show me the code.", author: "Linus Torvalds" },
    { text: "First, solve the problem. Then, write the code.", author: "John Johnson" },
  ];

  registerAppTool(server,
    "dashboard-weather",
    {
      title: "Dashboard: Weather",
      description: "Returns mock weather data for the multi-tool dashboard.",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: dashboardResourceUri },
    },
    async (): Promise<CallToolResult> => {
      return {
        content: [{ type: "text", text: "Weather data retrieved" }],
        structuredContent: {
          type: "weather",
          data: {
            temperature: Math.round(60 + Math.random() * 30),
            condition: ["Sunny", "Cloudy", "Rainy", "Partly Cloudy"][Math.floor(Math.random() * 4)],
            location: "San Francisco, CA",
          },
        },
      };
    },
  );

  registerAppTool(server,
    "dashboard-stats",
    {
      title: "Dashboard: Stats",
      description: "Returns mock usage stats for the multi-tool dashboard.",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: dashboardResourceUri },
    },
    async (): Promise<CallToolResult> => {
      return {
        content: [{ type: "text", text: "Stats data retrieved" }],
        structuredContent: {
          type: "stats",
          data: {
            activeUsers: Math.round(100 + Math.random() * 900),
            requestsToday: Math.round(5000 + Math.random() * 15000),
            uptime: "99.97%",
          },
        },
      };
    },
  );

  registerAppTool(server,
    "dashboard-quote",
    {
      title: "Dashboard: Quote",
      description: "Returns a random quote for the multi-tool dashboard.",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: dashboardResourceUri },
    },
    async (): Promise<CallToolResult> => {
      const quote = quotes[Math.floor(Math.random() * quotes.length)];
      return {
        content: [{ type: "text", text: `"${quote.text}" — ${quote.author}` }],
        structuredContent: {
          type: "quote",
          data: quote,
        },
      };
    },
  );

  registerAppResource(server,
    dashboardResourceUri,
    dashboardResourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async (): Promise<ReadResourceResult> => {
      const html = await fetchHtmlFromAssets(env, "multi-tool-app.html");
      return {
        contents: [{ uri: dashboardResourceUri, mimeType: RESOURCE_MIME_TYPE, text: html }],
      };
    },
  );

  // ─── window.openai API Testbench ─────────────────────────────────
  const openaiApiResourceUri = "ui://openai-api/openai-api-app.html";

  registerAppTool(server,
    "openai-api-testbench",
    {
      title: "window.openai API Testbench",
      description: "Standalone testbench for testing the ChatGPT-specific window.openai API surface",
      inputSchema: {},
      _meta: { [RESOURCE_URI_META_KEY]: openaiApiResourceUri },
    },
    async (): Promise<CallToolResult> => {
      return { content: [{ type: "text", text: "window.openai API testbench initialized" }] };
    },
  );

  registerAppResource(server,
    openaiApiResourceUri,
    openaiApiResourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async (): Promise<ReadResourceResult> => {
      const html = await fetchHtmlFromAssets(env, "openai-api-app.html");
      return {
        contents: [{ uri: openaiApiResourceUri, mimeType: RESOURCE_MIME_TYPE, text: html }],
      };
    },
  );

  // Echo tool scoped to the openai-api testbench (for testing callTool)
  registerAppTool(server,
    "openai-api-echo",
    {
      title: "OpenAI API Echo",
      description: "Simple echo tool for testing callTool() from the window.openai testbench",
      inputSchema: {
        message: z.string().describe("Message to echo back"),
      },
      _meta: {
        ui: {
          resourceUri: openaiApiResourceUri,
        },
      },
    },
    async (_args: { message: string }): Promise<CallToolResult> => {
      return {
        content: [{ type: "text", text: `Echo: ${_args.message}` }],
        structuredContent: {
          toolName: "openai-api-echo",
          echo: _args.message,
          timestamp: new Date().toISOString(),
        },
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