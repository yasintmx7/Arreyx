import { getOrderId, type Order } from '@relay-protocol/settlement-sdk/dist/order/index.js';
import { decodeFunctionData, encodeFunctionData, erc20Abi, isAddress, parseAbi, zeroAddress } from 'viem';
import type { Quote } from '@relayprotocol/relay-sdk';
import type { RelayNetwork, RelayReview, RelayTerms, RelayTransaction } from './relay-types.js';
const depositAbi = parseAbi(['function depositNative(address depositor,bytes32 id)', 'function depositErc20(address depositor,address token,uint256 amount,bytes32 id)']);
const same = (a: unknown, b: string) => typeof a === 'string' && a.toLowerCase() === b.toLowerCase();
const rwa = (value: unknown) => !!value && typeof value === 'object' && 'rwa' in value && !!value.rwa;
export function validRelayTerms(body: Record<string, unknown>): RelayTerms {
  const addresses = ['originCurrency', 'destinationCurrency', 'user', 'recipient'] as const;
  if (!Number.isSafeInteger(body.originChainId) || !Number.isSafeInteger(body.destinationChainId) || addresses.some(k => typeof body[k] !== 'string' || !isAddress(body[k] as string)) || same(body.user, zeroAddress) || same(body.user, '0x000000000000000000000000000000000000dead') || !same(body.recipient, body.user as string) || typeof body.amount !== 'string' || !/^[1-9]\d{0,77}$/.test(body.amount) || BigInt(body.amount) >= 2n ** 256n || typeof body.slippageTolerance !== 'string' || !/^\d{1,3}$/.test(body.slippageTolerance) || Number(body.slippageTolerance) < 1 || Number(body.slippageTolerance) > 300) throw Error('Invalid chains, connected wallet, amount or slippage.');
  if (body.originChainId === body.destinationChainId && same(body.originCurrency, body.destinationCurrency as string)) throw Error('Choose different currencies or networks.');
  return { originChainId: body.originChainId as number, destinationChainId: body.destinationChainId as number, originCurrency: body.originCurrency as string, destinationCurrency: body.destinationCurrency as string, user: body.user as string, recipient: body.recipient as string, amount: body.amount, slippageTolerance: body.slippageTolerance };
}
export function validateRelayQuote(quote: Quote, terms: RelayTerms, chains: RelayNetwork[], now = Date.now()): RelayReview {
  delete quote.request; // Never forward request configuration or credentials from an upstream response.
  const origin = chains.find(c => c.id === terms.originChainId), destination = chains.find(c => c.id === terms.destinationChainId);
  if (!origin || !destination) throw Error('Unverified Relay network.');
  const p = quote.protocol?.v2;
  if (!p || !('orderData' in p)) throw Error('This route does not include the required verifiable Relay protocol data.');
  const order = p.orderData as Order;
  const payment = order.inputs?.[0]?.payment, output = order.output?.payments?.[0];
  if (order.version !== 'v1' || order.inputs?.length !== 1 || order.output?.payments?.length !== 1 || order.output.calls?.length !== 0 || payment?.chainId !== origin.protocol.v2.chainId || !same(payment.currency, terms.originCurrency) || payment.amount !== terms.amount || order.output.chainId !== destination.protocol.v2.chainId || !same(output?.recipient, terms.recipient) || !same(output?.currency, terms.destinationCurrency) || !/^[1-9]\d*$/.test(output?.minimumAmount ?? '') || !/^[1-9]\d*$/.test(output?.expectedAmount ?? '') || BigInt(output.minimumAmount) > BigInt(output.expectedAmount) || !Number.isSafeInteger(order.output.deadline) || order.output.deadline * 1000 <= now) throw Error('Relay order does not match the reviewed payment, output, recipient or expiry.');
  for (const refund of order.inputs[0].refunds ?? []) if (!same(refund.recipient, terms.user)) throw Error('Unexpected Relay refund recipient.');
  const config = Object.fromEntries(chains.map(c => [c.protocol.v2.chainId, 'ethereum-vm' as const]));
  const orderId = getOrderId(order, config);
  if (!p.orderId || !same(orderId, p.orderId) || !same(p.paymentDetails?.depository, origin.protocol.v2.depository)) throw Error('Relay order commitment or canonical depository mismatch.');
  const details = quote.details;
  if (!same(details?.sender, terms.user) || !same(details?.recipient, terms.recipient) || details?.currencyIn?.currency?.chainId !== terms.originChainId || !same(details.currencyIn.currency.address, terms.originCurrency) || details.currencyIn.amount !== terms.amount || details.currencyOut?.currency?.chainId !== terms.destinationChainId || !same(details.currencyOut.currency.address, terms.destinationCurrency) || details.currencyOut.minimumAmount !== output.minimumAmount || rwa(details.currencyOut.currency.metadata) || rwa(details.currencyIn.currency.metadata)) throw Error('Relay display details do not match the verified order, or the route includes disabled RWA assets.');
  if (BigInt(output.minimumAmount) < BigInt(output.expectedAmount) * BigInt(10000 - Number(terms.slippageTolerance)) / 10000n) throw Error('Relay minimum output exceeds the selected slippage tolerance.');
  if (!quote.requestId || !Array.isArray(quote.steps) || quote.steps.length < 1 || quote.steps.length > 3) throw Error('Invalid Relay execution steps.');
  const transactions: RelayTransaction[] = [];
  let deposits = 0;
  for (const step of quote.steps) {
    if (step.kind !== 'transaction' || step.depositAddress || !['approve', 'deposit'].includes(step.id)) throw Error('This route needs an unsupported signature, address deposit or transaction flow.');
    const tx = step.data as Record<string, unknown> | undefined;
    if (!tx || tx.chainId !== terms.originChainId || !same(tx.from, terms.user) || !isAddress(String(tx.to)) || typeof tx.data !== 'string' || !/^0x[\da-f]*$/i.test(tx.data) || typeof tx.value !== 'string') throw Error('Invalid Relay transaction identity.');
    const value = BigInt(tx.value);
    if (step.id === 'approve') {
      if (deposits || terms.originCurrency === zeroAddress || !same(tx.to, terms.originCurrency) || value !== 0n) throw Error('Unexpected Relay approval.');
      const decoded = decodeFunctionData({ abi: erc20Abi, data: tx.data as `0x${string}` });
      if (decoded.functionName !== 'approve' || !same(decoded.args?.[0], origin.protocol.v2.depository)) throw Error('Unexpected Relay approval spender or method.');
      // Approval is not part of the order commitment. Tighten every positive provider allowance to the exact input.
      tx.data = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [origin.protocol.v2.depository as `0x${string}`, decoded.args[1] === 0n ? 0n : BigInt(terms.amount)] });
    } else {
      deposits++;
      if (!same(tx.to, origin.protocol.v2.depository)) throw Error('Unexpected deposit target.');
      const call = decodeFunctionData({ abi: depositAbi, data: tx.data as `0x${string}` });
      if (!same(call.args[0], terms.user) || !same(call.args.at(-1), orderId)) throw Error('Deposit does not bind this wallet to the verified order.');
      if (terms.originCurrency === zeroAddress) { if (call.functionName !== 'depositNative' || value !== BigInt(terms.amount)) throw Error('Native deposit amount mismatch.'); }
      else if (call.functionName !== 'depositErc20' || !same(call.args[1], terms.originCurrency) || call.args[2] !== BigInt(terms.amount) || value !== 0n) throw Error('ERC-20 deposit amount mismatch.');
    }
    if (step.check) { const endpoint = new URL(step.check.endpoint ?? '', 'https://api.relay.link'); if (step.check.method !== 'GET' || endpoint.origin !== 'https://api.relay.link' || endpoint.pathname !== '/intents/status/v3' || endpoint.searchParams.get('requestId') !== quote.requestId) throw Error('Unexpected Relay status endpoint.'); }
    transactions.push({ chainId: terms.originChainId, from: terms.user as `0x${string}`, to: tx.to as `0x${string}`, data: tx.data as `0x${string}`, value: value.toString(), kind: step.id as 'approve' | 'deposit' });
  }
  if (deposits !== 1) throw Error('Exactly one canonical Relay deposit is required.');
  return { quote, terms, transactions, createdAt: now, deadline: order.output.deadline, minimumAmount: output.minimumAmount, expectedAmount: output.expectedAmount };
}
