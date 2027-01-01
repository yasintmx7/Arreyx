'use client';

import { useEffect, useState } from 'react';
import { CircleCheck, CircleMinus, CircleX, Clock3, ExternalLink } from 'lucide-react';
import { getTransactions, type AppTransaction } from '@/lib/transaction-log';
import { getToolFlows, type ToolFlow } from '@/lib/tool-flow-log';

const flowLabels: Record<ToolFlow['status'], string> = {
  started: 'Started',
  confirmed: 'Confirmed',
  pending: 'Awaiting receipt',
  stopped: 'Stopped before completion',
  posted: 'Order posted',
  unverified: 'Order submission unverified',
  fulfilled: 'Order filled',
  cancelled: 'Order cancelled',
  expired: 'Order expired',
};

function ActivityStatus({ status, label }: { status: ToolFlow['status'] | 'failed'; label: string }) {
  if (status === 'confirmed' || status === 'fulfilled') {
    return <span className="tool-status-label" data-tone="success"><CircleCheck size={14} aria-hidden="true"/>{label}</span>;
  }
  if (status === 'failed' || status === 'stopped') {
    return <span className="tool-status-label" data-tone="danger"><CircleX size={14} aria-hidden="true"/>{label}</span>;
  }
  if (status === 'pending' || status === 'unverified' || status === 'expired') {
    return <span className="tool-status-label" data-tone="warning"><Clock3 size={14} aria-hidden="true"/>{label}</span>;
  }
  return <span className="tool-status-label" data-tone="neutral"><CircleMinus size={14} aria-hidden="true"/>{label}</span>;
}

function TransactionStep({ item }: { item: AppTransaction }) {
  const url = /^https:\/\/[a-z0-9.-]+\//i.test(item.explorer) && /^0x[0-9a-f]{64}$/i.test(item.hash)
    ? item.explorer + item.hash : null;
  return <li className="tool-activity-step">
    <span><strong>{item.title}</strong><small>{item.network} · {new Date(item.createdAt).toLocaleString()}</small></span>
    <ActivityStatus status={item.status} label={item.status === 'failed' ? 'Reverted' : item.status === 'confirmed' ? 'Confirmed' : 'Pending'}/>
    {url && <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`View ${item.title} transaction`}>Explorer <ExternalLink size={13}/></a>}
  </li>;
}

export function DirectActivity() {
  const [history, setHistory] = useState<{ items: AppTransaction[]; flows: ToolFlow[] }>({ items: [], flows: [] });
  useEffect(() => {
    const sync = () => setHistory({ items: getTransactions(), flows: getToolFlows() });
    const frame = requestAnimationFrame(sync);
    window.addEventListener('arreyx-transactions', sync);
    window.addEventListener('storage', sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('arreyx-transactions', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const entries = [
    ...history.flows.map(flow => ({ id: flow.id, at: flow.createdAt, flow, steps: history.items.filter(item => item.flowId === flow.id).sort((a, b) => a.createdAt - b.createdAt) })),
    ...history.items.filter(item => !history.flows.some(flow => flow.id === item.flowId)).map(item => ({ id: item.hash, at: item.createdAt, flow: null, steps: [item] })),
  ].sort((a, b) => b.at - a.at);

  return <section className="direct-activity">
    <h2>Tool activity</h2>
    {entries.length === 0 ? <p>Approvals, liquidity actions, vault actions and orders from this browser will appear here.</p> : <>
      <p>Each submitted step has its own receipt. Check any pending receipt before retrying.</p>
      <ol className="tool-activity-list">
        {entries.map(({ id, flow, steps }) => <li key={id} className="tool-activity-entry">
          {flow && <div className="tool-activity-heading"><strong>{flow.title}</strong><span>{flow.network} <ActivityStatus status={flow.status} label={flowLabels[flow.status] ?? 'Status unavailable'}/></span></div>}
          {steps.length > 0 && <ol>{steps.map(step => <TransactionStep key={step.hash} item={step}/>)}</ol>}
          {flow?.orderUid && /^0x[0-9a-f]{112}$/i.test(flow.orderUid) && <a className="tool-help" href={`https://explorer.cow.fi/orders/${flow.orderUid}`} target="_blank" rel="noopener noreferrer">View order <ExternalLink size={14}/></a>}
          {flow?.status === 'stopped' && steps.some(step => step.status === 'confirmed') && <p>A step confirmed before this action stopped. Review its receipt and the approval before retrying.</p>}
        </li>)}
      </ol>
    </>}
  </section>;
}
