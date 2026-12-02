type ApiEnvelope<T> = { data: T };
type ApiErrorEnvelope = { error?: { message?: string; details?: unknown } };

/** 调用本站 REST API，自动解包 { data } 并抛出可读错误 */
export async function apiRequest<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const body = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | ApiErrorEnvelope
    | null;

  if (!response.ok) {
    const message =
      (body as ApiErrorEnvelope | null)?.error?.message ??
      `请求失败（HTTP ${response.status}）`;
    throw new Error(message);
  }

  return (body as ApiEnvelope<T>).data;
}
