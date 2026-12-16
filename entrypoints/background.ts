import { defineBackground } from 'wxt/utils/define-background';
import { LLMProviderRegistry } from '../src/llm/llm-provider.registry';
import { OllamaProvider } from '../src/llm/providers/ollama/ollama.provider';
import {
  CheckGrammarMessage,
  ExtensionMessage,
  ExtensionSettings,
  HealthCheckMessage,
  ListModelsMessage,
  MessageResponse,
  MessageType,
  RewriteTextMessage,
  SaveSettingsMessage
} from '../src/types/messaging';
import { getStoredSettings, saveStoredSettings } from '../src/utils/storage';

type MessageHandler<T extends ExtensionMessage = ExtensionMessage> = (
  message: T,
  settings: ExtensionSettings,
  registry: LLMProviderRegistry
) => Promise<MessageResponse>;

const messageHandlers: Record<MessageType, MessageHandler<any>> = {
  CHECK_GRAMMAR: async (message: CheckGrammarMessage, settings, registry) => {
    if (!settings.enabled) {
      return { success: true, data: { suggestions: [] } };
    }
    const providerId = settings.activeProviderId;
    const provider = registry.getProvider(providerId);
    if (!provider) {
      return { error: `Provider '${providerId}' not registered.`, success: false };
    }
    const config = settings.providerConfigs[providerId] || {
      baseUrl: 'http://localhost:11434',
      id: providerId,
      model: 'llama3.2',
      name: provider.name
    };
    const result = await provider.checkGrammar(message.text, config);
    return { data: result, success: true };
  },

  GET_SETTINGS: async (_message, settings) => {
    return { data: settings, success: true };
  },

  HEALTH_CHECK: async (message: HealthCheckMessage, settings, registry) => {
    const providerId = message.providerId || settings.activeProviderId;
    const provider = registry.getProvider(providerId);
    if (!provider) {
      return { error: `Provider '${providerId}' not registered.`, success: false };
    }
    const baseConfig = settings.providerConfigs[providerId] || {
      baseUrl: 'http://localhost:11434',
      id: providerId,
      model: 'llama3.2',
      name: provider.name
    };
    const config = message.baseUrl ? { ...baseConfig, baseUrl: message.baseUrl } : baseConfig;
    const health = await provider.healthCheck(config);
    return { data: health, success: true };
  },

  LIST_MODELS: async (message: ListModelsMessage, settings, registry) => {
    const providerId = message.providerId || settings.activeProviderId;
    const provider = registry.getProvider(providerId);
    if (!provider) {
      return { error: `Provider '${providerId}' not registered.`, success: false };
    }
    const baseConfig = settings.providerConfigs[providerId] || {
      baseUrl: 'http://localhost:11434',
      id: providerId,
      model: 'llama3.2',
      name: provider.name
    };
    const config = message.baseUrl ? { ...baseConfig, baseUrl: message.baseUrl } : baseConfig;
    const models = await provider.listModels(config);
    return { data: models, success: true };
  },

  REWRITE_TEXT: async (message: RewriteTextMessage, settings, registry) => {
    const providerId = settings.activeProviderId;
    const provider = registry.getProvider(providerId);
    if (!provider) {
      return { error: `Provider '${providerId}' not registered.`, success: false };
    }
    const config = settings.providerConfigs[providerId] || {
      baseUrl: 'http://localhost:11434',
      id: providerId,
      model: 'llama3.2',
      name: provider.name
    };
    const rewritten = await provider.rewriteText(
      message.text,
      { customPrompt: message.customPrompt, tone: message.tone },
      config
    );
    return { data: rewritten, success: true };
  },

  SAVE_SETTINGS: async (message: SaveSettingsMessage) => {
    const updated = await saveStoredSettings(message.settings);
    return { data: updated, success: true };
  },

};

export default defineBackground(() => {
  const registry = LLMProviderRegistry.getInstance();
  registry.registerProvider(new OllamaProvider());

  chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
    handleMessage(message)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ success: false, error: err.message || String(err) }));
    return true;
  });
});

async function handleMessage(message: ExtensionMessage): Promise<MessageResponse> {
  const registry = LLMProviderRegistry.getInstance();
  const settings = await getStoredSettings();

  const handler = messageHandlers[message.type];
  if (!handler) {
    return { success: false, error: 'Unknown message type' };
  }

  return handler(message, settings, registry);
}
