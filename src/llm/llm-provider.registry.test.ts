import { describe, it, expect, beforeEach } from 'vitest';
import { LLMProviderRegistry } from './llm-provider.registry';
import { OllamaProvider } from './providers/ollama/ollama.provider';

describe('LLMProviderRegistry', () => {
  beforeEach(() => {
    LLMProviderRegistry.getInstance().clear();
  });

  it('registers and retrieves providers correctly', () => {
    const registry = LLMProviderRegistry.getInstance();
    const ollama = new OllamaProvider();

    registry.registerProvider(ollama);

    expect(registry.hasProvider('ollama')).toBe(true);
    expect(registry.getProvider('ollama')).toBe(ollama);
    expect(registry.getAllProviders().length).toBe(1);
  });
});
