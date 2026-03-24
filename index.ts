import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { Type } from "@sinclair/typebox";
import { LobsterVault } from "@lobsterkit/vault";

let client: LobsterVault | null = null;

function getClient(apiKey?: string): LobsterVault {
  if (!client) {
    client = new LobsterVault(apiKey ? { apiKey } : undefined);
  }
  return client;
}

export default definePluginEntry({
  id: "lobstervault",
  name: "LobsterVault",
  description:
    "Encrypted secret storage for AI agents. Store API keys, tokens, and connection strings. No signup required.",

  register(api) {
    const cfg = api.config as { apiKey?: string } | undefined;
    const vault = () => getClient(cfg?.apiKey);

    // ── set_secret ───────────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_set_secret",
      description: "Store or update a secret (KMS envelope-encrypted server-side).",
      parameters: Type.Object({
        name: Type.String({ description: "Secret name (e.g. OPENAI_KEY)" }),
        value: Type.String({ description: "Secret value" }),
        ttl_seconds: Type.Optional(Type.Number({ description: "Auto-expire after N seconds" })),
        metadata: Type.Optional(Type.Record(Type.String(), Type.String(), { description: "Key-value metadata" })),
      }),
      async execute(_id, params) {
        const result = await vault().set(params.name, params.value, {
          ttlSeconds: params.ttl_seconds,
          metadata: params.metadata,
        });
        return {
          content: [
            { type: "text", text: `Secret "${params.name}" stored (version ${result.version}).` },
          ],
        };
      },
    });

    // ── get_secret ───────────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_get_secret",
      description: "Retrieve and decrypt a secret value.",
      parameters: Type.Object({
        name: Type.String({ description: "Secret name" }),
        version: Type.Optional(Type.Number({ description: "Specific version (Builder+ tier)" })),
      }),
      async execute(_id, params) {
        const value = await vault().get(params.name, { version: params.version });
        if (value === null) {
          return { content: [{ type: "text", text: `Secret "${params.name}" not found.` }] };
        }
        return {
          content: [{ type: "text", text: `Secret "${params.name}":\n\n${value}` }],
        };
      },
    });

    // ── delete_secret ────────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_delete_secret",
      description: "Permanently delete a secret.",
      parameters: Type.Object({
        name: Type.String({ description: "Secret name to delete" }),
      }),
      async execute(_id, params) {
        await vault().delete(params.name);
        return {
          content: [{ type: "text", text: `Secret "${params.name}" deleted.` }],
        };
      },
    });

    // ── list_secrets ─────────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_list_secrets",
      description: "List all secret names (values are never returned).",
      parameters: Type.Object({
        prefix: Type.Optional(Type.String({ description: "Filter by name prefix" })),
      }),
      async execute(_id, params) {
        const result = await vault().list({ prefix: params.prefix });
        if (result.data.length === 0) {
          return {
            content: [{ type: "text", text: "No secrets stored. Use lobstervault_set_secret to add one." }],
          };
        }
        const lines = result.data.map(
          (s) => `- ${s.name} (v${s.version}, updated ${s.updatedAt})`,
        );
        return {
          content: [{ type: "text", text: `${result.data.length} secret(s):\n\n${lines.join("\n")}` }],
        };
      },
    });

    // ── inject_secrets ───────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_inject_secrets",
      description: "Load all secrets into process.env (Pro+ tier).",
      parameters: Type.Object({}),
      async execute() {
        const result = await vault().inject(process.env);
        return {
          content: [{ type: "text", text: `Injected ${result.injected} secret(s) into environment.` }],
        };
      },
    });

    // ── rotate_secret ────────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_rotate_secret",
      description: "Re-encrypt a secret with a fresh Data Encryption Key (Pro+ tier).",
      parameters: Type.Object({
        name: Type.String({ description: "Secret name to rotate" }),
      }),
      async execute(_id, params) {
        const result = await vault().rotate(params.name);
        return {
          content: [
            { type: "text", text: `Secret "${params.name}" rotated (version ${result.version}).` },
          ],
        };
      },
    });

    // ── share_secret ─────────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_share_secret",
      description: "Create a time-limited share link for a secret (Builder+ tier).",
      parameters: Type.Object({
        name: Type.String({ description: "Secret name to share" }),
        expires_in_seconds: Type.Optional(Type.Number({ description: "Expiry in seconds (default: 3600)" })),
        max_reads: Type.Optional(Type.Number({ description: "Max read count before revoke" })),
      }),
      async execute(_id, params) {
        const result = await vault().share(params.name, {
          expiresInSeconds: params.expires_in_seconds,
          maxReads: params.max_reads,
        });
        return {
          content: [
            {
              type: "text",
              text: `Share created.\n\nShare ID: ${result.shareId}\nToken: ${result.shareToken}\nExpires: ${result.expiresAt}`,
            },
          ],
        };
      },
    });

    // ── get_account ──────────────────────────────────────────────
    api.registerTool({
      name: "lobstervault_get_account",
      description: "Get account info: tier, limits, usage.",
      parameters: Type.Object({}),
      async execute() {
        const acct = await vault().account();
        return {
          content: [
            {
              type: "text",
              text: [
                `Account: ${acct.id}`,
                `Tier: ${acct.tier} (${acct.tierName})`,
                `Secrets used: ${acct.usage.secretCount}`,
              ].join("\n"),
            },
          ],
        };
      },
    });
  },
});
