/**
 * Auto-route for keyless (free, no-key) chat models.
 *
 * The model the user selected is tried first. If it fails for any reason —
 * a rate limit (402/429), another HTTP error, a network failure, a timeout,
 * or an empty "could not generate" reply — the next keyless model in the
 * fallback chain is tried automatically, with no manual retry and without
 * re-sending or re-saving the user's message. If every cloud keyless model
 * fails, the on-device Offline CBT Guide answers instead, so a keyless send
 * always produces a reply.
 *
 * Fallback order (after the selected model): the LLM7 models come before
 * Pollinations, whose anonymous tier allows roughly one message per 45s.
 * Within LLM7, Mistral Nemo ("Fast") goes first, then GPT-OSS 20B
 * ("Balanced"), then Gemma 4 31B. Pollinations' reasoning model is last
 * because it is the slowest. Live-discovered extra models are only tried
 * when the user selected one themselves; their reliability is unknown, so
 * they are not added to everyone else's chain.
 */
import { KEYLESS_MODELS, type KeylessModelOption } from './chatProvider';

/** Per-model timeout for one keyless attempt before routing to the next. */
export const KEYLESS_ATTEMPT_TIMEOUT_MS = 20_000;

/** Built-in cloud keyless models in fallback order (selected model excluded). */
export const KEYLESS_FALLBACK_ORDER: readonly string[] = [
  'llm7:mistral-Nemo-Instruct-2407',
  'llm7:gpt-oss:20b',
  'llm7:gemma4:31b',
  'pollinations:openai',
  'pollinations:ovh-reasoning',
];

/**
 * Builds the cloud-model chain for a send: the selected model first, then
 * the remaining built-in keyless models in fallback order. The Offline CBT
 * Guide is never in the chain — it is the final step after the chain. A
 * selected offline guide yields an empty chain (no cloud attempt at all).
 */
export function buildKeylessFallbackChain(
  selected: KeylessModelOption,
  allModels: readonly KeylessModelOption[] = KEYLESS_MODELS,
): KeylessModelOption[] {
  if (selected.backend === 'local') return [];
  const byId = new Map(allModels.map((m) => [m.id, m]));
  const chain: KeylessModelOption[] = [selected];
  for (const id of KEYLESS_FALLBACK_ORDER) {
    if (id === selected.id) continue;
    const option = byId.get(id) ?? KEYLESS_MODELS.find((m) => m.id === id);
    if (option && option.backend !== 'local') chain.push(option);
  }
  return chain;
}

export interface KeylessAutoRouteResult {
  reply: string;
  /** Model that produced the reply (the offline guide if all cloud failed). */
  model: KeylessModelOption;
  /** Cloud models attempted, in order. */
  attempts: string[];
  /** True when every cloud model failed and the offline guide answered. */
  usedOffline: boolean;
  /** True when the reply did not come from the first (selected) model. */
  switched: boolean;
}

function isAbortError(error: unknown): boolean {
  // DOMException (what fetch rejects with) is not always an Error instance.
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

/**
 * Runs one keyless send through the fallback chain.
 *
 * `attempt` performs a single model request and resolves with the reply
 * text; an empty/whitespace reply counts as a failure (the old
 * "could not generate a reply" case). Any other rejection — rate limit,
 * HTTP error, network failure, or a timeout the caller converts to a
 * plain Error — also moves on to the next model. An `AbortError` is the
 * one exception: it means the send was deliberately stopped (e.g. the
 * slow-reply notice superseded it), so it is rethrown immediately and no
 * further model or offline reply is produced for the stopped send.
 *
 * `onSwitch` is called before each fallback attempt so the UI can show a
 * calm "trying another model" status while the next request runs.
 */
export async function runKeylessAutoRoute(options: {
  chain: readonly KeylessModelOption[];
  offlineModel: KeylessModelOption;
  attempt: (model: KeylessModelOption) => Promise<string>;
  offlineReply: () => string;
  onSwitch?: (from: KeylessModelOption, to: KeylessModelOption) => void;
}): Promise<KeylessAutoRouteResult> {
  const { chain, offlineModel, attempt, offlineReply, onSwitch } = options;
  const attempts: string[] = [];

  for (let i = 0; i < chain.length; i += 1) {
    const model = chain[i];
    attempts.push(model.id);
    try {
      const reply = (await attempt(model)).trim();
      if (!reply) throw new Error(`${model.label} returned an empty reply.`);
      return {
        reply,
        model,
        attempts,
        usedOffline: false,
        switched: i > 0,
      };
    } catch (error) {
      if (isAbortError(error)) throw error;
      const next = chain[i + 1];
      if (next) onSwitch?.(model, next);
    }
  }

  return {
    reply: offlineReply(),
    model: offlineModel,
    attempts,
    usedOffline: true,
    switched: chain.length > 0,
  };
}
