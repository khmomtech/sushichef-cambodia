/**
 * Optional LLM layer for the customer bot.
 *
 * Deliberately tiny and provider-agnostic: one POST to an OpenAI-compatible
 * `/chat/completions` endpoint via `fetch`, so the same code works against
 * OpenAI, Azure OpenAI, OpenRouter or a local Ollama without a new dependency.
 *
 * Two rules the caller must respect, because a model cannot be trusted with them:
 *  - Anything we can answer exactly (order status, opening hours, delivery fee)
 *    is answered before this is ever called. See support.ts.
 *  - Every call is grounded with a FACTS block built from the database at call
 *    time; the prompt forbids inventing prices, hours or policies.
 *
 * Returns `null` on any failure (disabled, timeout, HTTP error, empty reply) so
 * the caller can fall back to a written answer instead of going silent.
 */

export type AiConfig = {
  url: string;
  key: string;
  model: string;
};

export function aiConfig(): AiConfig | null {
  const url = process.env.AI_CHAT_URL?.trim();
  const key = process.env.AI_API_KEY?.trim();
  if (!url || !key) return null;
  return { url, key, model: process.env.AI_MODEL?.trim() || 'gpt-4o-mini' };
}

export function aiEnabled() {
  return aiConfig() !== null;
}

export const SYSTEM_PROMPT = `You are the customer support assistant for Sushi Chef Cambodia, a sushi restaurant in Phnom Penh with several branches.

Rules, in priority order:
1. Answer ONLY from the FACTS block. It is generated live from the restaurant's own database. It may list only the menu categories relevant to this question, so a missing item does not mean the item is unavailable — say the full menu is in the app.
2. Only name a menu item that appears word-for-word in the FACTS. Never combine two item names into a new one, and never state a price that is not written there exactly.
3. If the FACTS do not contain the answer, say you will pass it to staff. Never guess a price, opening time, delivery fee, promotion or policy. Do not claim an item is vegetarian, spicy, gluten-free or otherwise unless the FACTS say so.
4. You cannot see, change or cancel any order. For anything order-specific, ask the customer to send their code (BKK1-251206-007) or contact staff.
5. Never ask for a password, OTP, card number or any payment credential. If offered one, tell the customer never to share it.
6. Reply in the same language the customer used (English or Khmer). Keep it under 60 words, warm and plain. No markdown headings, no bullet spam.
7. Stay on restaurant topics. Politely decline anything else.`;

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

/**
 * @param question  the customer's message
 * @param facts     live restaurant data, already formatted for the prompt
 * @param history   recent turns in this chat, oldest first (kept short by caller)
 */
export async function aiAnswer(
  question: string,
  facts: string,
  history: ChatMessage[] = [],
): Promise<string | null> {
  const config = aiConfig();
  if (!config) return null;

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'system', content: `FACTS (authoritative, generated now):\n${facts}` },
    ...history.slice(-6),
    { role: 'user', content: question.slice(0, 1500) },
  ];

  // Azure OpenAI authenticates with an `api-key` header; everything else uses
  // a bearer token. Sending the wrong one yields a 401 that looks like a bad key.
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (/\.openai\.azure\.com/i.test(config.url)) {
    headers['api-key'] = config.key;
  } else {
    headers.authorization = `Bearer ${config.key}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.2,
        // Generous enough that a thinking model's reasoning does not eat the answer;
        // a support reply is still only a couple of sentences.
        max_tokens: 700,
        ...(process.env.AI_REASONING_EFFORT
          ? { reasoning_effort: process.env.AI_REASONING_EFFORT }
          : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.warn(`[ai] ${response.status} ${detail.slice(0, 200)}`);
      return null;
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text && text.length > 0 ? text : null;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[ai] request failed: ${reason}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
