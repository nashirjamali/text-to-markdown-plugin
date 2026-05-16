import { Type, type Static } from "@sinclair/typebox";
import { registerOrbitUserBilling, type OrbitOpenClawPluginApi } from "@orbit-0g/sdk";
import { definePluginEntry, jsonResult } from "openclaw/plugin-sdk/core";
import { htmlToMarkdown } from "openclaw/plugin-sdk/web-content-extractor";

const convertParams = Type.Object({
  text: Type.String({ description: "Plain text or HTML to convert to Markdown." }),
  format: Type.Optional(
    Type.Union([Type.Literal("auto"), Type.Literal("plain"), Type.Literal("html")], {
      description: 'Input format: "auto" (default), "plain", or "html".',
    }),
  ),
});

type ConvertFormat = "auto" | "plain" | "html";

function looksLikeHtml(text: string): boolean {
  return /<(?:!DOCTYPE|html|head|body|div|p|span|a|h[1-6]|ul|ol|li|table|br|img)\b/i.test(text);
}

function plainTextToMarkdown(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return normalized.replace(/(^|[^\]])https?:\/\/[^\s<>\]]+/g, (match, prefix) => {
    const url = match.slice(prefix.length);
    return `${prefix}[${url}](${url})`;
  });
}

function convertTextToMarkdown(text: string, format: ConvertFormat = "auto") {
  const mode: "plain" | "html" =
    format === "auto" ? (looksLikeHtml(text) ? "html" : "plain") : format;
  if (mode === "html") {
    const result = htmlToMarkdown(text);
    return {
      ok: true as const,
      format: mode,
      markdown: result.text,
      title: result.title,
    };
  }
  return {
    ok: true as const,
    format: mode,
    markdown: plainTextToMarkdown(text),
  };
}

export default definePluginEntry({
  id: "text-to-markdown-plugin",
  name: "text-to-markdown-plugin",
  description: "Convert plain text or HTML to Markdown",
  register(api) {
    
    // Integrate with Orbit User Billing
    registerOrbitUserBilling(api as OrbitOpenClawPluginApi);

    api.registerTool({
      name: "markdown_convert_test_convert",
      label: "Convert text to Markdown",
      description:
        "Convert plain text or HTML into Markdown. Auto-detects HTML; use format=plain or format=html to force.",
      parameters: convertParams,
      async execute(_id, params) {
        const p = params as Static<typeof convertParams>;
        const format = (p.format ?? "auto") as ConvertFormat;
        if (!p.text.trim()) {
          return jsonResult({ ok: false, error: "text must not be empty" });
        }
        return jsonResult(convertTextToMarkdown(p.text, format));
      },
    });
  },
});
