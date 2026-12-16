import { describe, it, expect } from 'vitest';
import { parseOllamaGrammarResponse } from './ollama-grammar-response.parser';

const raw = (value: unknown) => JSON.stringify(value);

describe('parseOllamaGrammarResponse', () => {
  it('parses a valid suggestion into the nested shape with offsets', () => {
    const result = parseOllamaGrammarResponse(
      raw({
        suggestions: [
          {
            category: 'spelling',
            explanation: 'Spelling error',
            original: { text: 'recieve' },
            suggested: { text: 'receive' }
          }
        ]
      }),
      'I will recieve it'
    );

    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0].original.text).toBe('recieve');
    expect(result.suggestions[0].suggested.text).toBe('receive');
    expect(result.suggestions[0].original.index.start).toBe(7);
    expect(result.suggestions[0].original.index.end).toBe(14);
    expect(result.suggestions[0].category).toBe('spelling');
    expect(result.suggestions[0].id).toMatch(/^sug-\d+-0$/);
  });

  it('skips malformed items and keeps the valid ones', () => {
    const result = parseOllamaGrammarResponse(
      raw({
        suggestions: [
          {},
          null,
          'recieve',
          { original: null, suggested: { text: 'receive' } },
          { original: { text: 'recieve' } },
          { original: { text: 123 }, suggested: { text: 'receive' } },
          { original: { text: 'recieve' }, suggested: { text: '' } },
          {
            category: 'spelling',
            explanation: 'Spelling error',
            original: { text: 'recieve' },
            suggested: { text: 'receive' }
          }
        ]
      }),
      'I will recieve it'
    );

    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0].suggested.text).toBe('receive');
  });

  it('falls back to grammar category and a default explanation', () => {
    const result = parseOllamaGrammarResponse(
      raw({
        suggestions: [
          {
            category: 'unknown-category',
            original: { text: 'teh' },
            suggested: { text: 'the' }
          }
        ]
      }),
      'teh cat'
    );

    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0].category).toBe('grammar');
    expect(result.suggestions[0].explanation).toBe('Correction suggested');
  });

  it('reports start -1 and end 0 when the original text is not found', () => {
    const result = parseOllamaGrammarResponse(
      raw({
        suggestions: [
          {
            original: { text: 'missing' },
            suggested: { text: 'found' }
          }
        ]
      }),
      'hello world'
    );

    expect(result.suggestions[0].original.index.start).toBe(-1);
    expect(result.suggestions[0].original.index.end).toBe(0);
  });

  it('returns no suggestions for invalid JSON', () => {
    expect(parseOllamaGrammarResponse('not json', 'text').suggestions).toEqual([]);
  });

  it('returns no suggestions when suggestions is not an array', () => {
    expect(parseOllamaGrammarResponse(raw({ suggestions: 'nope' }), 'text').suggestions).toEqual([]);
    expect(parseOllamaGrammarResponse(raw(['a']), 'text').suggestions).toEqual([]);
    expect(parseOllamaGrammarResponse(raw(null), 'text').suggestions).toEqual([]);
  });

  it('strips markdown fences around the JSON', () => {
    const result = parseOllamaGrammarResponse(
      '```json\n' +
        raw({
          suggestions: [
            {
              original: { text: 'teh' },
              suggested: { text: 'the' }
            }
          ]
        }) +
        '\n```',
      'teh cat'
    );

    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0].suggested.text).toBe('the');
  });
});
