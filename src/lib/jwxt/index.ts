/**
 * 教务系统导入：登录 → 找到课表页 → 解析课程。
 * 账号密码只在这一次请求里使用，不落库、不打日志。
 */

import { JwxtSession } from "./http";
import { decodeEntities } from "./html";
import { parseSchedule, type ParsedCourse } from "./parse-schedule";

export type ImportResult = {
  courses: ParsedCourse[];
  loginUrl: string;
  scheduleUrl: string;
  warnings: string[];
};

export class JwxtError extends Error {}

type FormField = { name: string; value: string; type: string };

type LoginForm = {
  action: string;
  method: "GET" | "POST";
  fields: FormField[];
  userField: string | null;
  passwordField: string | null;
  captchaField: string | null;
};

function normalizeBaseUrl(input: string): URL {
  const trimmed = input.trim();
  if (!trimmed) throw new JwxtError("请先填写教务系统地址");
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    throw new JwxtError("教务系统地址格式不对，例如 https://jw.example.edu.cn");
  }
  if (!url.pathname || url.pathname === "/") url.pathname = "/";
  return url;
}

function attrsOf(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(tag))) {
    attrs[match[1].toLowerCase()] = decodeEntities(match[3] ?? match[4] ?? match[5] ?? "");
  }
  return attrs;
}

function findLoginForm(html: string, pageUrl: string): LoginForm {
  const forms: string[] = [];
  const formRegex = /<form\b[^>]*>[\s\S]*?<\/form>/gi;
  let match: RegExpExecArray | null;
  while ((match = formRegex.exec(html))) forms.push(match[0]);

  const withPassword = forms.find((form) => /type\s*=\s*["']?password/i.test(form));
  if (!withPassword) {
    throw new JwxtError("这个页面里没找到登录表单，请确认填的是教务系统登录页地址");
  }

  const openTag = withPassword.match(/<form\b[^>]*>/i)?.[0] ?? "<form>";
  const attrs = attrsOf(openTag);
  const action = attrs.action ? new URL(attrs.action, pageUrl).toString() : pageUrl;
  const method = (attrs.method ?? "post").toUpperCase() === "GET" ? "GET" : "POST";

  const fields: FormField[] = [];
  const inputRegex = /<input\b[^>]*>/gi;
  let input: RegExpExecArray | null;
  while ((input = inputRegex.exec(withPassword))) {
    const inputAttrs = attrsOf(input[0]);
    const name = inputAttrs.name;
    if (!name) continue;
    fields.push({
      name,
      value: inputAttrs.value ?? "",
      type: (inputAttrs.type ?? "text").toLowerCase(),
    });
  }

  const passwordField = fields.find((field) => field.type === "password")?.name ?? null;
  const captchaField =
    fields.find((field) => /captcha|yzm|vcode|checkcode|verify/i.test(field.name))?.name ?? null;

  const candidates = fields.filter((field) => field.type !== "password" && field.type !== "hidden");
  const userField =
    candidates.find((field) => /^(username|user|account|loginname|userid|zjh|xh|name|no)$/i.test(field.name))?.name ??
    candidates.find((field) => /user|account|zjh|xh|login/i.test(field.name))?.name ??
    candidates[0]?.name ??
    null;

  return { action, method, fields, userField, passwordField, captchaField };
}

function buildBody(form: LoginForm, username: string, password: string): string {
  const params = new URLSearchParams();
  for (const field of form.fields) {
    if (field.type === "submit" || field.type === "button" || field.type === "checkbox") continue;
    params.set(field.name, field.value);
  }
  if (form.userField) params.set(form.userField, username);
  if (form.passwordField) params.set(form.passwordField, password);
  return params.toString();
}

function collectScheduleLinks(html: string, pageUrl: string): string[] {
  const links: string[] = [];
  const anchorRegex = /<a\b[^>]*href\s*=\s*("([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html))) {
    const href = decodeEntities(match[2] ?? match[3] ?? "");
    if (!href || /^(javascript:|#|mailto:)/i.test(href)) continue;
    const text = decodeEntities(match[4].replace(/<[^>]+>/g, "")).trim();
    if (!/课表|课程表|课表查询|kbcx|xskb|kb_list|schedule/i.test(`${text} ${href}`)) continue;
    try {
      links.push(new URL(href, pageUrl).toString());
    } catch {
      /* 忽略坏链接 */
    }
  }
  return [...new Set(links)];
}

const COMMON_SCHEDULE_PATHS = [
  "/jwglxt/kbcx/xskbcx_cxXsKb.html?gnmkdm=N2151",
  "/jsxsd/xskb/xskb_list.do",
  "/jwglxt/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151",
  "/xskbcx.aspx",
  "/kbcx",
  "/timetable",
];

export async function importFromJwxt(input: {
  baseUrl: string;
  username: string;
  password: string;
}): Promise<ImportResult> {
  if (!input.username.trim()) throw new JwxtError("请填写学号");
  if (!input.password) throw new JwxtError("请填写教务系统密码");

  const session = new JwxtSession();
  const loginUrl = normalizeBaseUrl(input.baseUrl).toString();
  const page = await session.request(loginUrl);
  if (page.status >= 400) throw new JwxtError(`打不开教务系统（HTTP ${page.status}），请检查地址或校园网`);

  const form = findLoginForm(page.text, page.url);
  if (form.captchaField) {
    throw new JwxtError("这个教务系统登录需要验证码，网页版暂时没法自动导入，可以先用「从文件导入」");
  }
  if (!form.userField || !form.passwordField) {
    throw new JwxtError("没能识别出登录表单的用户名/密码字段");
  }

  const body = buildBody(form, input.username.trim(), input.password);
  const submitUrl =
    form.method === "GET" ? `${form.action}${form.action.includes("?") ? "&" : "?"}${body}` : form.action;
  const submitted = await session.request(submitUrl, {
    method: form.method,
    body: form.method === "POST" ? body : undefined,
    headers: form.method === "POST" ? { "content-type": "application/x-www-form-urlencoded" } : undefined,
  });

  const failure = submitted.text.match(
    /(用户名或密码(?:错误|不正确)|密码错误|账号或密码错误|登录失败|验证码(?:错误|不正确)|用户不存在)/,
  );
  if (failure) throw new JwxtError(`登录失败：${failure[1]}`);

  const warnings: string[] = [];
  if (submitted.status >= 400) warnings.push(`登录后返回 HTTP ${submitted.status}，继续尝试读取课表`);

  const links = collectScheduleLinks(submitted.text, submitted.url);
  const candidates = [...links];
  for (const path of COMMON_SCHEDULE_PATHS) {
    try {
      candidates.push(new URL(path, loginUrl).toString());
    } catch {
      /* 忽略 */
    }
  }

  const tried = new Set<string>();
  for (const url of candidates.slice(0, 12)) {
    if (tried.has(url)) continue;
    tried.add(url);
    try {
      const response = await session.request(url);
      if (response.status >= 400) continue;
      const courses = parseSchedule(response.text);
      if (courses.length) {
        return { courses, loginUrl, scheduleUrl: response.url, warnings };
      }
    } catch {
      /* 下一个候选 */
    }
  }

  throw new JwxtError(
    "登录成功，但没找到能解析的课表页面。可以试着直接填课表页的完整地址，或改用「从文件导入」",
  );
}
