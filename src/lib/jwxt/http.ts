/**
 * 极简的「带 Cookie 的 fetch」：教务系统大多靠 JSESSIONID 维持登录态，
 * 这里手动处理 Set-Cookie 和 3xx 跳转，避免依赖浏览器环境。
 */

export type HttpResponse = {
  status: number;
  url: string;
  text: string;
  headers: Headers;
};

type RequestInitLite = {
  method?: string;
  body?: string;
  headers?: Record<string, string>;
};

export class JwxtSession {
  private cookies = new Map<string, string>();

  get cookieHeader(): string {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  private absorb(headers: Headers) {
    const list =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : [headers.get("set-cookie")].filter((value): value is string => Boolean(value));

    for (const raw of list) {
      const [pair] = raw.split(";");
      const index = pair.indexOf("=");
      if (index <= 0) continue;
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (value === "" || value === "deleted") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async request(url: string, init: RequestInitLite = {}): Promise<HttpResponse> {
    let target = new URL(url);
    let method = init.method ?? "GET";
    let body = init.body;
    const baseHeaders: Record<string, string> = {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36",
      accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
      "accept-language": "zh-CN,zh;q=0.9",
      ...init.headers,
    };

    for (let hop = 0; hop < 6; hop += 1) {
      const headers = { ...baseHeaders };
      const cookie = this.cookieHeader;
      if (cookie) headers.cookie = cookie;

      const response = await fetch(target, {
        method,
        body,
        headers,
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
      this.absorb(response.headers);

      const location = response.headers.get("location");
      const isRedirect = [301, 302, 303, 307, 308].includes(response.status);
      if (isRedirect && location) {
        target = new URL(location, target);
        if (response.status === 303 || (response.status === 302 && method === "POST")) {
          method = "GET";
          body = undefined;
        }
        continue;
      }

      const buffer = await response.arrayBuffer();
      return {
        status: response.status,
        url: target.toString(),
        text: new TextDecoder("utf-8").decode(buffer),
        headers: response.headers,
      };
    }

    throw new Error("教务系统跳转次数过多，已停止");
  }
}
