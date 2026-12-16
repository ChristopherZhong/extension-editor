import { GrammarCheckResult } from './grammar-check-result.interface';
import { HealthCheckResult } from './health-check-result.interface';
import { ProviderConfig } from './provider-config.interface';
import { RewriteOptions } from './rewrite-options.interface';

/** Strategy interface implemented by each LLM backend (e.g. Ollama). */
export interface LLMProvider {
  /** Unique provider identifier, matching `ProviderConfig.id`. */
  readonly id: string;
  /** Human-readable provider name shown in the UI. */
  readonly name: string;

  /**
   * Checks text for grammar and spelling issues.
   * @param text - The text to check.
   * @param config - Configuration of this provider instance.
   * @returns The suggestions found, possibly empty.
   */
  checkGrammar(text: string, config: ProviderConfig): Promise<GrammarCheckResult>;

  /**
   * Checks whether the provider's backend is reachable.
   * @param config - Configuration of this provider instance.
   * @returns Availability and an optional diagnostic message.
   */
  healthCheck(config: ProviderConfig): Promise<HealthCheckResult>;

  /**
   * Lists the models available on the provider's backend.
   * @param config - Configuration of this provider instance.
   * @returns Model identifiers, possibly empty.
   */
  listModels(config: ProviderConfig): Promise<string[]>;

  /**
   * Rewrites text according to the given options.
   * @param text - The text to rewrite.
   * @param options - Tone and custom instructions for the rewrite.
   * @param config - Configuration of this provider instance.
   * @returns The rewritten text.
   */
  rewriteText(text: string, options: RewriteOptions, config: ProviderConfig): Promise<string>;
}
