import type { ServerResponse } from 'node:http';
import type { Quote } from '@relayprotocol/relay-sdk';
import { ApiError, boundary, fail, jsonBody, send, type ApiRequest } from '../../src/lib/server-upstream.js';
import { relayCurrencies, relayCurrency, relayKey, relayNetwork, relayNetworks, relayRequest } from '../../src/lib/relay-server.js';
import { validRelayTerms, validateRelayQuote } from '../../src/lib/relay-validation.js';
export default async function handler(req: ApiRequest, res: ServerResponse) {
  try {
    boundary(req);
    const url = new URL(req.url ?? '/', 'https://arreyx.vercel.app');
    const path = url.pathname.replace(/^\/api\/relay/, '');
    if (req.method === 'GET' && path === '/health') { relayKey(); await relayNetworks(); send(res, 200, { configured: true, stocksEnabled: false }); return; }
    if (req.method === 'GET' && path === '/chains') { send(res, 200, { chains: await relayNetworks() }); return; }
    if (req.method === 'POST' && path === '/currencies/v2') {
      const body = await jsonBody(req);
      if (!Array.isArray(body.chainIds) || body.chainIds.length !== 1 || !Number.isSafeInteger(body.chainIds[0]) || (body.term !== undefined && typeof body.term !== 'string') || (body.address !== undefined && typeof body.address !== 'string')) throw new ApiError(400, 'Select one supported network and a valid token search.');
      send(res, 200, await relayCurrencies(body.chainIds[0], { term: body.term as string | undefined, address: body.address as string | undefined })); return;
    }
    if (req.method === 'POST' && path === '/quote/v3') {
      let terms; try { terms = validRelayTerms(await jsonBody(req)); } catch (reason) { throw new ApiError(400, reason instanceof Error ? reason.message : 'Invalid quote request.'); }
      await Promise.all([relayNetwork(terms.originChainId), relayNetwork(terms.destinationChainId), relayCurrency(terms.originChainId, terms.originCurrency), relayCurrency(terms.destinationChainId, terms.destinationCurrency)]);
      const quote = await relayRequest<Quote>('/quote/v3', { ...terms, tradeType: 'EXACT_INPUT', source: 'arreyx.vercel.app', explicitDeposit: true, usePermit: false, includeProtocolData: true, forceSolverExecution: true, useDepositAddress: false });
      const review = validateRelayQuote(quote, terms, await relayNetworks());
      send(res, 200, review); return;
    }
    if (req.method === 'GET' && path === '/intents/status/v3') {
      const id = url.searchParams.get('requestId') ?? '';
      if (!/^(?:0x[\da-fA-F]{64}|[\da-fA-F-]{36})$/.test(id)) throw new ApiError(400, 'Invalid Relay request ID.');
      send(res, 200, await relayRequest(`/intents/status/v3?requestId=${encodeURIComponent(id)}`)); return;
    }
    if (req.method === 'POST' && (path === '/transactions/index' || path === '/transactions/single')) {
      const body = await jsonBody(req), chainId = Number(body.chainId);
      await relayNetwork(chainId);
      if (path === '/transactions/index') {
        if (typeof body.txHash !== 'string' || !/^0x[\da-fA-F]{64}$/.test(body.txHash)) throw new ApiError(400, 'Invalid submitted transaction hash.');
        send(res, 200, await relayRequest(path, { chainId: String(chainId), txHash: body.txHash, referrer: 'arreyx.vercel.app' }));
      } else {
        if (typeof body.tx !== 'string' || !/^0x[\da-fA-F]{2,100000}$/.test(body.tx) || typeof body.requestId !== 'string' || !/^0x[\da-fA-F]{64}$/.test(body.requestId)) throw new ApiError(400, 'Invalid transaction index request.');
        send(res, 200, await relayRequest(path, { chainId: String(chainId), tx: body.tx, requestId: body.requestId, referrer: 'arreyx.vercel.app' }));
      }
      return;
    }
    throw new ApiError(404, 'This Relay API operation is unavailable.');
  } catch (error) { fail(res, error); }
}
