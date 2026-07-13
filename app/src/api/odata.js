const BASE = '/odata/v4/iam';
let csrfToken = null;

async function ensureCsrf() {
  if (csrfToken) return;
  const res = await fetch(`${BASE}/$metadata`, {
    headers: { 'x-csrf-token': 'fetch' }
  });
  csrfToken = res.headers.get('x-csrf-token') || 'dummy';
}

function buildUrl(path, params = {}) {
  const filtered = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null)
  );
  const qs = Object.entries(filtered)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return qs ? `${BASE}${path}?${qs}` : `${BASE}${path}`;
}

async function parse(res) {
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || data?.message || `HTTP ${res.status}`);
  return data;
}

export async function getList(entity, params = {}) {
  const res = await fetch(buildUrl(`/${entity}`, params), {
    headers: { accept: 'application/json' }
  });
  const data = await parse(res);
  return data?.value ?? [];
}

export async function getOne(entity, id) {
  const res = await fetch(`${BASE}/${entity}('${encodeURIComponent(id)}')`, {
    headers: { accept: 'application/json' }
  });
  return parse(res);
}

export async function create(entity, body) {
  await ensureCsrf();
  const res = await fetch(`${BASE}/${entity}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify(body)
  });
  return parse(res);
}

export async function update(entity, id, body) {
  await ensureCsrf();
  const res = await fetch(`${BASE}/${entity}('${encodeURIComponent(id)}')`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', accept: 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify(body)
  });
  return parse(res);
}

export async function remove(entity, id) {
  await ensureCsrf();
  const res = await fetch(`${BASE}/${entity}('${encodeURIComponent(id)}')`, {
    method: 'DELETE',
    headers: { 'x-csrf-token': csrfToken }
  });
  return parse(res);
}

export async function action(entity, id, actionName, body = {}) {
  await ensureCsrf();
  const res = await fetch(
    `${BASE}/${entity}('${encodeURIComponent(id)}')/IAMService.${actionName}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify(body)
    }
  );
  return parse(res);
}