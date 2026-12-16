import { randomUUID } from 'node:crypto';

function updateCookieJar(response, cookies) {
  const headers = response.headers.getSetCookie?.() || [response.headers.get('set-cookie')].filter(Boolean);
  for (const header of headers) {
    const pair = header.split(';', 1)[0];
    const splitAt = pair.indexOf('=');
    if (splitAt > 0) cookies.set(pair.slice(0, splitAt), pair.slice(splitAt + 1));
  }
}

function getCookieHeader(cookies) {
  return [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
}

async function readJson(response, label) {
  const body = await response.text();
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`${label} returned a non-JSON response (HTTP ${response.status})`);
  }
}

export async function fetchAuthenticatedMesJson(targetUrl) {
  const username = process.env.MES_USERNAME || process.env.QUALITY_API_USERNAME;
  const password = process.env.MES_PASSWORD || process.env.QUALITY_API_PASSWORD;
  if (!username || !password) {
    throw new Error('MES_USERNAME and MES_PASSWORD must be configured');
  }

  const origin = new URL(targetUrl).origin;
  const cookies = new Map();
  const signal = AbortSignal.timeout(30_000);
  const loginPage = await fetch(`${origin}/`, { signal });
  if (!loginPage.ok) throw new Error(`MES login page returned HTTP ${loginPage.status}`);
  updateCookieJar(loginPage, cookies);

  const csrf = cookies.get('csrftoken');
  if (!csrf) throw new Error('MES login page did not provide a CSRF cookie');

  const body = new URLSearchParams({
    username,
    password,
    req_id: randomUUID(),
    csrfmiddlewaretoken: csrf
  });
  const loginResponse = await fetch(`${origin}/entry/login_check`, {
    method: 'POST',
    signal,
    headers: {
      Accept: 'application/json, text/javascript, */*; q=0.01',
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      Referer: `${origin}/`,
      Cookie: getCookieHeader(cookies)
    },
    body
  });
  updateCookieJar(loginResponse, cookies);
  const login = await readJson(loginResponse, 'MES login');
  if (!loginResponse.ok || login['bw-api-status'] !== 'Success') {
    throw new Error(login.reason || `MES login failed (HTTP ${loginResponse.status})`);
  }

  const response = await fetch(targetUrl, {
    signal,
    headers: { Accept: 'application/json', Cookie: getCookieHeader(cookies) }
  });
  const payload = await readJson(response, 'MES API');
  if (!response.ok) throw new Error(`MES API returned HTTP ${response.status}`);
  return payload;
}

