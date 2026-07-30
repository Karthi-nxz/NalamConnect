const CHAT_API = "http://localhost:3001/api/chat";

/**
 * Send a chat message and stream the response.
 * @param {Array}    messages   - Conversation history [{role, text}]
 * @param {Object}   profile    - User profile object
 * @param {string}   language   - Response language
 * @param {Function} onChunk    - Called with each text delta (string)
 * @param {Function} onDone     - Called when stream completes ({ usage, stopReason })
 * @param {Function} onError    - Called with error message string
 * @returns {Function}          - Abort function to cancel the stream
 */
export async function sendChatMessage(messages, profile, language, onChunk, onDone, onError) {
  const controller = new AbortController();

  try {
    const res = await fetch(CHAT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, profile, language }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Network error" }));
      onError(err.error || "Failed to connect to the AI assistant.");
      return () => {};
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop(); // keep incomplete last line

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        try {
          const event = JSON.parse(line.slice(6));
          if (event.type === "delta") {
            onChunk(event.text);
          } else if (event.type === "done") {
            onDone({ usage: event.usage, stopReason: event.stopReason });
          } else if (event.type === "error") {
            onError(event.message);
          }
        } catch {
          // malformed line, skip
        }
      }
    }
  } catch (err) {
    if (err.name !== "AbortError") {
      onError("Connection lost. Please check that the backend server is running.");
    }
  }

  return () => controller.abort();
}
