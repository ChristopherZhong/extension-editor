/** Configuration for a single LLM provider instance. */
export interface ProviderConfig {
  /** API key, for providers that require authentication. */
  apiKey?: string;
  /** Base URL of the provider's server. */
  baseUrl: string;
  /** Optional extra instructions appended to the system prompt of each request. */
  customSystemPrompt?: string;
  /** Identifier matching the `id` of the LLM provider this config belongs to. */
  id: string;
  /** Model name or identifier to use for requests. */
  model: string;
  /** Human-readable provider name shown in the UI. */
  name: string;
}
