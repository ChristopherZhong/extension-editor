import { ProviderConfig } from '../llm/types/provider-config.interface';
import { ToneType } from '../llm/types/tone-type';

/** Persisted extension settings, stored in browser storage. */
export interface ExtensionSettings {
  /** Identifier of the currently active LLM provider. */
  activeProviderId: string;
  /** Quiet period in milliseconds after typing stops before a grammar check is sent. */
  debounceMs: number;
  /** Whether writing assistance is enabled at all. */
  enabled: boolean;
  /** Per-provider configuration, keyed by provider identifier. */
  providerConfigs: Record<string, ProviderConfig>;
}

/** Default settings used when nothing has been saved yet. */
export const DEFAULT_SETTINGS: ExtensionSettings = {
  activeProviderId: 'ollama',
  debounceMs: 800,
  enabled: true,
  providerConfigs: {
    ollama: {
      baseUrl: 'http://localhost:11434',
      customSystemPrompt: '',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama (Local LLM)'
    }
  }
};

/** Discriminant values for messages exchanged between extension contexts. */
export type MessageType =
  | 'CHECK_GRAMMAR'
  | 'GET_SETTINGS'
  | 'HEALTH_CHECK'
  | 'LIST_MODELS'
  | 'REWRITE_TEXT'
  | 'SAVE_SETTINGS';

/** Base shape shared by all extension messages. */
export interface BaseMessage {
  /** Discriminant identifying the message kind. */
  type: MessageType;
}

/** Requests a grammar and spelling check of `text`. */
export interface CheckGrammarMessage extends BaseMessage {
  /** Discriminant identifying the message kind. */
  type: 'CHECK_GRAMMAR';
  /** Text to check. */
  text: string;
}

/** Requests the current persisted settings. */
export interface GetSettingsMessage extends BaseMessage {
  /** Discriminant identifying the message kind. */
  type: 'GET_SETTINGS';
}

/** Requests a health check of a provider backend. */
export interface HealthCheckMessage extends BaseMessage {
  /** Discriminant identifying the message kind. */
  type: 'HEALTH_CHECK';
  /** Optional base URL overriding the saved provider configuration. */
  baseUrl?: string;
  /** Optional provider identifier; defaults to the active provider. */
  providerId?: string;
}

/** Requests the list of models available on a provider backend. */
export interface ListModelsMessage extends BaseMessage {
  /** Discriminant identifying the message kind. */
  type: 'LIST_MODELS';
  /** Optional base URL overriding the saved provider configuration. */
  baseUrl?: string;
  /** Optional provider identifier; defaults to the active provider. */
  providerId?: string;
}

/** Requests a rewrite of `text`. */
export interface RewriteTextMessage extends BaseMessage {
  /** Discriminant identifying the message kind. */
  type: 'REWRITE_TEXT';
  /** Optional additional instruction for the rewrite. */
  customPrompt?: string;
  /** Text to rewrite. */
  text: string;
  /** Optional tone to rewrite the text in. */
  tone?: ToneType;
}

/** Requests persisting a partial settings update. */
export interface SaveSettingsMessage extends BaseMessage {
  /** Discriminant identifying the message kind. */
  type: 'SAVE_SETTINGS';
  /** Settings fields to merge into the stored settings. */
  settings: Partial<ExtensionSettings>;
}

/** Any message that can be sent to the background worker. */
export type ExtensionMessage =
  | CheckGrammarMessage
  | GetSettingsMessage
  | HealthCheckMessage
  | ListModelsMessage
  | RewriteTextMessage
  | SaveSettingsMessage;

/** Envelope returned by background message handlers. */
export interface MessageResponse<T = any> {
  /** Payload returned on success. */
  data?: T;
  /** Human-readable failure description; present only when `success` is false. */
  error?: string;
  /** Whether the request was handled successfully. */
  success: boolean;
}
