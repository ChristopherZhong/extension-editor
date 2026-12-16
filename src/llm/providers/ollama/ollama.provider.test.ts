import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OllamaProvider } from './ollama.provider';
import { ProviderConfig } from '../../types/provider-config.interface';

describe('OllamaProvider', () => {
  it('healthCheck returns reachable status when API responds 200', async () => {
    const provider = new OllamaProvider();
    const mockConfig: ProviderConfig = {
      baseUrl: 'http://localhost:11434',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ models: [{ name: 'llama3.2:latest' }] })
    });

    const result = await provider.healthCheck(mockConfig);
    expect(result.isAvailable).toBe(true);
  });

  it('checkGrammar parses suggestions from JSON response', async () => {
    const provider = new OllamaProvider();
    const mockConfig: ProviderConfig = {
      baseUrl: 'http://localhost:11434',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };

    const mockJsonResponse = {
      response: JSON.stringify({
        suggestions: [
          {
            category: 'spelling',
            explanation: 'Spelling error',
            original: { text: 'recieve' },
            suggested: { text: 'receive' }
          }
        ]
      })
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockJsonResponse
    });

    const checkResult = await provider.checkGrammar('I will recieve the email.', mockConfig);
    expect(checkResult.suggestions.length).toBe(1);
    expect(checkResult.suggestions[0].original.text).toBe('recieve');
    expect(checkResult.suggestions[0].suggested.text).toBe('receive');
    expect(checkResult.suggestions[0].original.index.start).toBe('I will recieve the email.'.indexOf('recieve'));
    expect(checkResult.suggestions[0].original.index.end).toBe('I will recieve the email.'.indexOf('recieve') + 'recieve'.length);
  });

  it('listModels parses names from /api/tags', async () => {
    const provider = new OllamaProvider();
    const mockConfig: ProviderConfig = {
      baseUrl: 'http://localhost:11434/',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ models: [{ name: 'llama3.2:latest' }, { model: 'mistral:latest' }] })
    }) as any;

    await expect(provider.listModels(mockConfig)).resolves.toEqual(['llama3.2:latest', 'mistral:latest']);
    expect(global.fetch).toHaveBeenCalledWith('http://localhost:11434/api/tags');
  });

  it('healthCheck reports unavailable on HTTP error', async () => {
    const provider = new OllamaProvider();
    const mockConfig: ProviderConfig = {
      baseUrl: 'http://localhost:11434',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };

    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 }) as any;

    const result = await provider.healthCheck(mockConfig);
    expect(result.isAvailable).toBe(false);
    expect(result.message).toContain('503');
  });

  it('healthCheck reports unavailable when fetch rejects', async () => {
    const provider = new OllamaProvider();
    const mockConfig: ProviderConfig = {
      baseUrl: 'http://localhost:11434',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };

    global.fetch = vi.fn().mockRejectedValue(new Error('connection refused')) as any;

    const result = await provider.healthCheck(mockConfig);
    expect(result.isAvailable).toBe(false);
    expect(result.message).toContain('connection refused');
  });

  it('checkGrammar returns no suggestions for clean text', async () => {
    const provider = new OllamaProvider();
    const mockConfig: ProviderConfig = {
      baseUrl: 'http://localhost:11434',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ response: JSON.stringify({ suggestions: [] }) })
    }) as any;

    const result = await provider.checkGrammar('I will receive the email.', mockConfig);
    expect(result.suggestions).toEqual([]);
  });

  it('checkGrammar skips the request entirely for empty text', async () => {
    const provider = new OllamaProvider();
    const mockConfig: ProviderConfig = {
      baseUrl: 'http://localhost:11434',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };

    global.fetch = vi.fn() as any;

    const result = await provider.checkGrammar('   ', mockConfig);
    expect(result.suggestions).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('OllamaProvider Rewrite & Prompting', () => {
  let provider: OllamaProvider;
  let mockConfig: ProviderConfig;

  beforeEach(() => {
    provider = new OllamaProvider();
    mockConfig = {
      baseUrl: 'http://localhost:11434',
      id: 'ollama',
      model: 'llama3.2',
      name: 'Ollama'
    };
  });

  it('handles rewriteText for professional tone', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ response: 'I am writing to inquire regarding the project status.' })
    });

    const result = await provider.rewriteText('hey whats up with project', { tone: 'professional' }, mockConfig);
    expect(result).toBe('I am writing to inquire regarding the project status.');
    expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:11434/api/generate',
      expect.objectContaining({
        method: 'POST'
      })
    );
  });

  it('sends the shorten instruction for shorten tone', async () => {
    let sentBody: any;
    global.fetch = vi.fn().mockImplementation(async (_url: string, init: any) => {
      sentBody = JSON.parse(init.body);
      return { ok: true, json: async () => ({ response: 'This is important.' }) };
    }) as any;

    const result = await provider.rewriteText('this is just really very important', { tone: 'shorten' }, mockConfig);
    expect(result).toBe('This is important.');
    expect(sentBody.system).toContain('Shorten the text aggressively');
    expect(sentBody.model).toBe('llama3.2');
    expect(sentBody.stream).toBe(false);
  });

  it('handles empty response gracefully in checkGrammar', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ response: 'invalid json content' })
    });

    const result = await provider.checkGrammar('Testing input', mockConfig);
    expect(result.suggestions).toEqual([]);
  });
});
