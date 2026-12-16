import { defineContentScript } from 'wxt/utils/define-content-script';
import '../src/components/llm-editor-floating-badge';
import '../src/components/llm-editor-suggestion-card';
import { LlmEditorFloatingBadge } from '../src/components/llm-editor-floating-badge';
import { LlmEditorSuggestionCard } from '../src/components/llm-editor-suggestion-card';
import { GrammarCheckResult } from '../src/llm/types/grammar-check-result.interface';
import { Suggestion } from '../src/llm/types/suggestion.interface';
import { ToneType } from '../src/llm/types/tone-type';
import { ExtensionMessage, MessageResponse } from '../src/types/messaging';

export default defineContentScript({
  matches: ['<all_urls>'],
  main(context) {
    let activeElement: HTMLInputElement | HTMLTextAreaElement | HTMLElement | null = null;
    let badgeElement: LlmEditorFloatingBadge | null = null;
    let cardElement: LlmEditorSuggestionCard | null = null;
    let currentSuggestions: Suggestion[] = [];
    let debounceTimer: any = null;

    function applySuggestion(suggestion: Suggestion) {
      if (!activeElement) return;
      const text = getElementText(activeElement);
      if (!text) return;

      const updatedText = text.replace(suggestion.original.text, suggestion.suggested.text);
      setElementText(activeElement, updatedText);

      currentSuggestions = currentSuggestions.filter((item) => item.id !== suggestion.id);
      if (badgeElement) badgeElement.count = currentSuggestions.length;
      if (cardElement) cardElement.suggestions = currentSuggestions;

      if (currentSuggestions.length === 0) {
        hideCard();
      }
    }

    async function applyToneRewrite(tone: ToneType) {
      if (!activeElement) return;
      const text = getElementText(activeElement);
      if (!text) return;

      if (cardElement) cardElement.loading = true;

      try {
        const response: MessageResponse<string> = await chrome.runtime.sendMessage({
          type: 'REWRITE_TEXT',
          text,
          tone
        });

        if (cardElement) cardElement.loading = false;

        if (response && response.success && response.data) {
          setElementText(activeElement, response.data);
          hideCard();
          triggerGrammarCheck(activeElement);
        } else if (cardElement) {
          cardElement.statusMessage = response?.error || 'Rewrite failed';
        }
      } catch (error) {
        if (cardElement) {
          cardElement.loading = false;
          cardElement.statusMessage = 'Failed to request rewrite';
        }
      }
    }

    function getElementText(element: HTMLElement): string {
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        return element.value;
      }
      return element.innerText || element.textContent || '';
    }

    function hideBadge() {
      if (badgeElement) badgeElement.style.display = 'none';
      hideCard();
    }

    function hideCard() {
      if (cardElement) cardElement.style.display = 'none';
    }

    function initBadge() {
      if (!badgeElement) {
        badgeElement = document.createElement('llm-editor-floating-badge') as LlmEditorFloatingBadge;
        document.body.appendChild(badgeElement);

        badgeElement.addEventListener('badge-click', () => {
          toggleSuggestionCard();
        });
      }
    }

    function initCard() {
      if (!cardElement) {
        cardElement = document.createElement('llm-editor-suggestion-card') as LlmEditorSuggestionCard;
        document.body.appendChild(cardElement);

        cardElement.addEventListener('accept-suggestion', (event: any) => {
          const suggestion: Suggestion = event.detail.suggestion;
          applySuggestion(suggestion);
        });

        cardElement.addEventListener('apply-tone', (event: any) => {
          const tone: ToneType = event.detail.tone;
          applyToneRewrite(tone);
        });

        cardElement.addEventListener('close-card', () => {
          hideCard();
        });
      }
    }

    function positionBadge(target: HTMLElement) {
      if (!badgeElement) return;
      const rect = target.getBoundingClientRect();
      const top = rect.bottom + window.scrollY - 34;
      const left = rect.right + window.scrollX - 38;
      badgeElement.style.top = `${Math.max(10, top)}px`;
      badgeElement.style.left = `${Math.max(10, left)}px`;
      badgeElement.style.display = 'block';
    }

    function positionCard(target: HTMLElement) {
      if (!cardElement) return;
      const rect = target.getBoundingClientRect();
      const top = rect.bottom + window.scrollY + 6;
      const left = Math.min(rect.left + window.scrollX, window.innerWidth - 340);
      cardElement.style.top = `${Math.max(10, top)}px`;
      cardElement.style.left = `${Math.max(10, left)}px`;
      cardElement.style.display = 'block';
    }

    function setElementText(element: HTMLElement, newText: string) {
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        element.value = newText;
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
      } else if (element.isContentEditable) {
        element.innerText = newText;
        element.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    function toggleSuggestionCard() {
      if (!activeElement) return;
      initCard();
      if (!cardElement) return;

      if (cardElement.style.display === 'block') {
        hideCard();
      } else {
        cardElement.suggestions = currentSuggestions;
        positionCard(activeElement);
      }
    }

    async function triggerGrammarCheck(element: HTMLElement) {
      const text = getElementText(element);
      if (!text || text.trim().length === 0) {
        currentSuggestions = [];
        if (badgeElement) {
          badgeElement.count = 0;
          badgeElement.loading = false;
        }
        return;
      }

      if (badgeElement) {
        badgeElement.loading = true;
        badgeElement.hasError = false;
      }

      try {
        const response: MessageResponse<GrammarCheckResult> = await chrome.runtime.sendMessage({
          type: 'CHECK_GRAMMAR',
          text
        });

        if (badgeElement) badgeElement.loading = false;

        if (response && response.success && response.data) {
          currentSuggestions = response.data.suggestions || [];
          if (badgeElement) {
            badgeElement.count = currentSuggestions.length;
            badgeElement.hasError = false;
          }
          if (cardElement && cardElement.style.display === 'block') {
            cardElement.suggestions = currentSuggestions;
          }
        } else {
          if (badgeElement) {
            badgeElement.hasError = true;
            badgeElement.statusMessage = response?.error || 'Connection error';
          }
        }
      } catch (error: any) {
        if (badgeElement) {
          badgeElement.loading = false;
          badgeElement.hasError = true;
          badgeElement.statusMessage = 'Failed to connect to background worker';
        }
      }
    }

    document.addEventListener('focusin', (event) => {
      const target = event.target as HTMLElement;
      if (
        target &&
        (target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target.isContentEditable)
      ) {
        activeElement = target;
        initBadge();
        positionBadge(target);
        triggerGrammarCheck(target);
      }
    });

    document.addEventListener('input', (event) => {
      const target = event.target as HTMLElement;
      if (target === activeElement) {
        positionBadge(target);
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          triggerGrammarCheck(target);
        }, 800);
      }
    });

    window.addEventListener('scroll', () => {
      if (activeElement && badgeElement && badgeElement.style.display === 'block') {
        positionBadge(activeElement);
        if (cardElement && cardElement.style.display === 'block') {
          positionCard(activeElement);
        }
      }
    }, true);
  }
});
