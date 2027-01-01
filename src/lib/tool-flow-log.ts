export type ToolFlow = {
  id: string;
  title: string;
  network: string;
  createdAt: number;
  status: 'started' | 'confirmed' | 'pending' | 'stopped' | 'posted' | 'unverified' | 'fulfilled' | 'cancelled' | 'expired';
  orderUid?: string;
};

const key = 'arreyx-tool-flows';

export function getToolFlows(): ToolFlow[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.createdAt === 'number') : [];
  } catch {
    return [];
  }
}

export function saveToolFlow(flow: ToolFlow) {
  try {
    const entries = getToolFlows().filter(item => item.id !== flow.id);
    localStorage.setItem(key, JSON.stringify([flow, ...entries].slice(0, 30)));
    window.dispatchEvent(new Event('arreyx-transactions'));
  } catch {
    // History storage must not affect execution.
  }
}
