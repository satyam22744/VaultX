const API_BASE = 'https://vaultx-api-mu.vercel.app/api';
async function parseResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data as T;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
  return parseResponse<T>(response);
}

export async function downloadApi(path: string): Promise<{ bytes: ArrayBuffer; encryptedMetadata: string }> {
  const response = await fetch(`${API_BASE}${path}`, { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Download failed.');
  }
  const encodedMetadata = response.headers.get('X-VaultX-Encrypted-Metadata') ?? '';
  const encryptedMetadata = atob(encodedMetadata);
  return { bytes: await response.arrayBuffer(), encryptedMetadata };
}

export async function uploadApi<T>(path: string, form: FormData): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    body: form,
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  return parseResponse<T>(response);
}
