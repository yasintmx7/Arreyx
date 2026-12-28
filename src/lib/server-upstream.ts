import type { IncomingMessage, ServerResponse } from 'node:http';
export type ApiRequest = IncomingMessage & {
    body?: unknown;
};
export class ApiError extends Error {
    constructor(public status: number, message: string) { super(message); }
}
export function send(res: ServerResponse, status: number, body: unknown) { res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.statusCode = status; res.end(JSON.stringify(body)); }
export function fail(res: ServerResponse, error: unknown) { send(res, error instanceof ApiError ? error.status : 502, { message: error instanceof Error ? error.message : 'Provider request failed.' }); }
const requests = new Map<string, {
    count: number;
    reset: number;
}>();
export function boundary(req: ApiRequest) { const origin = req.headers.origin; const host = req.headers.host; if (origin && new URL(origin).host !== host)
    throw new ApiError(403, 'Cross-origin requests are not allowed.'); const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0]; const now = Date.now(); const entry = requests.get(ip); if (entry && entry.reset > now) {
    if (entry.count >= 40)
        throw new ApiError(429, 'Too many requests. Please try again shortly.');
    entry.count++;
}
else
    requests.set(ip, { count: 1, reset: now + 60000 }); if (requests.size > 5000)
    for (const [key, value] of requests)
        if (value.reset < now)
            requests.delete(key); }
export async function upstream<T>(url: string, options?: RequestInit): Promise<T> { const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) }); const text = await response.text(); let body: unknown; try {
    body = JSON.parse(text);
}
catch {
    throw new ApiError(502, 'The provider returned an unreadable response.');
} if (!response.ok) {
    const detail = body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message : `Provider returned HTTP ${response.status}.`;
    throw new ApiError(response.status, detail.slice(0, 1200));
} return body as T; }
export async function jsonBody(req: ApiRequest): Promise<Record<string, unknown>> { if (req.body && typeof req.body === 'object' && !Array.isArray(req.body))
    return req.body as Record<string, unknown>; if (typeof req.body === 'string') {
    try {
        return JSON.parse(req.body);
    }
    catch {
        throw new ApiError(400, 'Invalid request body.');
    }
} let text = ''; for await (const chunk of req) {
    text += chunk;
    if (text.length > 40000)
        throw new ApiError(413, 'Request too large.');
} try {
    const body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body))
        throw Error();
    return body;
}
catch {
    throw new ApiError(400, 'Invalid request body.');
} }
export function apiKey() { const key = process.env.LIFI_API_KEY; if (!key)
    throw new ApiError(503, 'This provider connection is not configured yet.'); return key; }
export function requireStockRegion(req: ApiRequest) {
    const allowed = (process.env.STOCKS_ALLOWED_COUNTRIES ?? '').split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
    const country = String(req.headers['x-vercel-ip-country'] ?? '').toUpperCase();
    if (!country || !allowed.includes(country)) throw new ApiError(403, 'Stock trading is unavailable in this region or regional access is not configured.');
}
