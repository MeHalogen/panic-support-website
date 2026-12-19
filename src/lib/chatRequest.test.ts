import { describe, expect, it } from 'vitest';
import {
  buildChatRequest,
  buildKeylessChatRequest,
  getReplyLimits,
  DEFAULT_MAX_TOKENS,
  VOICE_MAX_TOKENS,
} from './chatRequest';
import { KEYLESS_MODELS } from './chatProvider';

const messages = [{ role: 'user' as const, content: 'hello' }];
const KEY = 'sk-or-test-secret-key';

describe('buildChatRequest provider separation', () => {
  it('keyless request contains no own key anywhere', () => {
    const req = buildChatRequest('keyless', KEY, 'some/model', messages, 'https://example.app');
    expect(req.url).toBe('https://text.pollinations.ai/openai');
    expect(req.url).not.toContain(KEY);
    expect(JSON.stringify(req.init.headers)).not.toContain(KEY);
    expect(String(req.init.body)).not.toContain(KEY);
    expect(req.init.method).toBe('POST');
  });

  it('routes llm7 keyless models to api.llm7.io without any own key', () => {
    const llm7Option = KEYLESS_MODELS.find((m) => m.backend === 'llm7')!;
    const req = buildChatRequest('keyless', KEY, llm7Option.id, messages, 'https://example.app');
    expect(req.url).toBe('https://api.llm7.io/v1/chat/completions');
    expect(JSON.stringify(req.init.headers)).not.toContain(KEY);
    expect(String(req.init.body)).toContain(llm7Option.model);
    expect(String(req.init.body)).not.toContain(KEY);
  });

  it('buildKeylessChatRequest routes pollinations models properly', () => {
    const pollOption = KEYLESS_MODELS.find((m) => m.backend === 'pollinations')!;
    const req = buildKeylessChatRequest(pollOption, messages);
    expect(req.url).toBe('https://text.pollinations.ai/openai');
    expect(String(req.init.body)).toContain(pollOption.model);
  });

  it('own-key request sends the key only to OpenRouter, prompt in body', () => {
    const req = buildChatRequest('own-key', KEY, 'some/model', messages, 'https://example.app');
    expect(req.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(req.url).not.toContain('hello');
    expect(req.url).not.toContain(KEY);
    const headers = req.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(String(req.init.body)).toContain('hello');
    expect(String(req.init.body)).not.toContain(KEY);
  });
});

describe('voice mode reply limits', () => {
  it('keeps text mode unchanged', () => {
    const limits = getReplyLimits(false, 'I feel anxious');
    expect(limits.promptSuffix).toBe('');
    expect(limits.maxTokens).toBe(DEFAULT_MAX_TOKENS);
  });

  it('shortens replies in voice mode', () => {
    const limits = getReplyLimits(true, 'I feel anxious');
    expect(limits.promptSuffix).toContain('2-3 short');
    expect(limits.maxTokens).toBe(VOICE_MAX_TOKENS);
  });

  it('does not shorten crisis responses in voice mode', () => {
    const limits = getReplyLimits(true, 'I want to die');
    expect(limits.promptSuffix).toBe('');
    expect(limits.maxTokens).toBe(DEFAULT_MAX_TOKENS);
  });

  it('passes max_tokens through to every provider request', () => {
    const own = buildChatRequest('own-key', KEY, 'm', messages, 'https://x', VOICE_MAX_TOKENS);
    expect(String(own.init.body)).toContain(`"max_tokens":${VOICE_MAX_TOKENS}`);
    const keyless = buildChatRequest('keyless', KEY, 'x', messages, 'https://x');
    expect(String(keyless.init.body)).toContain(`"max_tokens":${DEFAULT_MAX_TOKENS}`);
  });
});
