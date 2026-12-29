// Count decoded bytes: Content-Length can describe compressed data or be absent.
export async function boundedBytes(body: ReadableStream<Uint8Array>, limit: number, signal: AbortSignal,
  tooLarge: string) {
  const reader = body.getReader(), bytes = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      signal.throwIfAborted();
      if (done) return bytes.subarray(0, length);
      if (value.byteLength > limit - length) throw Error(tooLarge);
      bytes.set(value, length);
      length += value.byteLength;
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
}
