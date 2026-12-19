/**
 * Builds the AI chat request for the selected provider.
 *
 * Provider separation guarantee: the user's own OpenRouter key is only
 * ever placed in the Authorization header of the OpenRouter request.
 * Keyless requests (Pollinations or LLM7) are built without the key at all,
 * and prompts always travel in the POST body, never in the URL.
 */
import {
  resolveKeylessModel,
  type ChatProvider,
  type KeylessModelOption,
} from './chatProvider';

export interface ChatApiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** Default reply cap for text chat. */
export const DEFAULT_MAX_TOKENS = 600;
/** Lower reply cap used only when spoken replies (voice mode) are on. */
export const VOICE_MAX_TOKENS = 250;

/** Appended to the system prompt in voice mode so replies stay short to listen to. */
export const VOICE_MODE_PROMPT = `

Voice mode: the reply will be read aloud. Answer in at most 2-3 short, warm sentences with no lists or markdown. If the person describes a crisis, self-harm, or urges to harm themselves or others, ignore this length limit and give the full safety guidance.`;

const CRISIS_PATTERN =
  /\b(suicide|suicidal|kill myself|end my life|self.?harm|hurt myself|want to die|better off dead)\b/i;

/**
 * Chooses the system-prompt suffix and token cap for a message. Voice mode
 * shortens replies; messages that look like a crisis are never shortened so
 * safety guidance is not truncated. Text mode is unchanged.
 */
export function getReplyLimits(
  voiceMode: boolean,
  userText: string,
): { promptSuffix: string; maxTokens: number } {
  if (voiceMode && !CRISIS_PATTERN.test(userText)) {
    return { promptSuffix: VOICE_MODE_PROMPT, maxTokens: VOICE_MAX_TOKENS };
  }
  return { promptSuffix: '', maxTokens: DEFAULT_MAX_TOKENS };
}

export interface ChatRequest {
  url: string;
  init: RequestInit;
}

export function buildKeylessChatRequest(
  option: KeylessModelOption,
  messages: ChatApiMessage[],
  maxTokens: number = DEFAULT_MAX_TOKENS,
): ChatRequest {
  if (option.backend === 'llm7') {
    return {
      url: 'https://api.llm7.io/v1/chat/completions',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: option.model,
          messages,
          max_tokens: maxTokens,
        }),
      },
    };
  }
  return {
    url: 'https://text.pollinations.ai/openai',
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: option.model || 'openai',
        messages,
        max_tokens: maxTokens,
      }),
    },
  };
}

export function buildChatRequest(
  provider: ChatProvider,
  ownKey: string,
  model: string,
  messages: ChatApiMessage[],
  origin: string,
  maxTokens: number = DEFAULT_MAX_TOKENS,
): ChatRequest {
  if (provider === 'keyless') {
    if (model.startsWith('llm7:')) {
      return buildKeylessChatRequest(resolveKeylessModel(model), messages, maxTokens);
    }
    if (model.startsWith('pollinations:')) {
      return buildKeylessChatRequest(resolveKeylessModel(model), messages, maxTokens);
    }
    // Preserve direct Pollinations fallback for plain model strings.
    return {
      url: 'https://text.pollinations.ai/openai',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'openai', messages, max_tokens: maxTokens }),
      },
    };
  }
  return {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    init: {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownKey}`,
        'HTTP-Referer': origin,
        'X-Title': 'Panic Support Website',
      },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens }),
    },
  };
}
