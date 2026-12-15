/** 投稿請求可逾時，沿用舊版 Safari 支援的 AbortController。 */
export async function withPostDeadline<T>(operation: (signal: AbortSignal) => Promise<T>, milliseconds: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error('連線逾時，請稍後再試'));
        controller.abort();
      }, milliseconds);
    });
    return await Promise.race([operation(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
