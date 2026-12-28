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
export function boundary(req: ApiRequest) { const origin = req.headers.origin; const host = req.headers.host; let originHost: string | undefined;
try { originHost = origin ? new URL(origin).host : undefined; } catch { throw new ApiError(403, 'Cross-origin requests are not allowed.'); }
if (origin && originHost !== host)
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
export async function upstream<T>(url: string, options?: RequestInit): Promise<T> { const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) }); const text = await response.text(); let body: unknown; try {
    body = JSON.parse(text);
}
catch {
    throw new ApiError(502, 'The provider returned an unreadable response.');
} if (!response.ok) {
    const detail = body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message : `Provider returned HTTP ${response.status}.`;
    const headers = new Headers(options?.headers);
    const secrets = ['x-api-key', 'x-lifi-api-key', 'authorization'].map(name => headers.get(name)).filter((value): value is string => !!value);
    throw new ApiError(response.status, secrets.reduce((message, secret) => message.replaceAll(secret, '[redacted]'), detail).slice(0, 1200));
} return body as T; }
export async function jsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
    let input: unknown = req.body;
    if (input === undefined) {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
            const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            size += bytes.length;
            if (size > 40000) throw new ApiError(413, 'Request too large.');
            chunks.push(bytes);
        }
        input = Buffer.concat(chunks).toString('utf8');
    }
    const serialized = typeof input === 'string' ? input : JSON.stringify(input);
    if (Buffer.byteLength(serialized ?? '', 'utf8') > 40000) throw new ApiError(413, 'Request too large.');
    try {
        const body = typeof input === 'string' ? JSON.parse(input) : input;
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error();
        return body as Record<string, unknown>;
    } catch { throw new ApiError(400, 'Invalid request body.'); }
}
export function apiKey() { const key = process.env.LIFI_API_KEY; if (!key)
    throw new ApiError(503, 'This provider connection is not configured yet.'); return key; }
export function requireStockRegion(req: ApiRequest) {
    const allowed = (process.env.STOCKS_ALLOWED_COUNTRIES ?? '').split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
    const country = String(req.headers['x-vercel-ip-country'] ?? '').toUpperCase();
    if (!country || !allowed.includes(country)) throw new ApiError(403, 'Stock trading is unavailable in this region or regional access is not configured.');
}
