'use client';
import { useEffect, useRef, useState } from 'react';
import type { Route } from '@lifi/sdk';
import { widgetEvents, WidgetEvent, type RouteExecutionUpdate, type FormFieldChanged } from '@lifi/widget';
import './route-status.css';
export function RouteStatus({ bridge }: {
    bridge: boolean;
}) {
    const hasAmount = useRef(false);
    const [state, setState] = useState<{
        status: 'idle' | 'quoting' | 'ready' | 'active' | 'success' | 'error';
        detail: string;
        from?: string;
        to?: string;
    }>({ status: 'idle', detail: 'Choose your assets to compare live routes.' });
    useEffect(() => {
        const form = (event: FormFieldChanged) => {
            if (!event) return;
            if (event.fieldName === 'fromAmount') hasAmount.current = Number.isFinite(Number(event.newValue)) && Number(event.newValue) > 0;
            setState(previous => previous.status === 'active' ? previous : {status:hasAmount.current?'quoting':'idle',detail:hasAmount.current?'Finding available routes for your assets.':'Choose your assets and enter an amount to explore routes.'});
        };
        const routes = (items: Route[]) => setState(previous => previous.status === 'active' ? previous : { from: items[0]?.fromToken.symbol, to: items[0]?.toToken.symbol, status: items.length ? 'ready' : 'idle', detail: items.length ? `${items.length} route${items.length === 1 ? '' : 's'} available. Compare fees and minimum received.` : 'No routes returned for these selections.' });
        const started = () => setState(previous => ({ ...previous, status: 'active', detail: 'Execution started. Follow the provider and wallet requests.' }));
        const updated = ({ route }: RouteExecutionUpdate) => setState({ status: 'active', detail: 'Transaction in progress. Destination completion is not yet confirmed.', from: route.fromToken.symbol, to: route.toToken.symbol });
        const completed = () => setState(previous => ({ ...previous, status: 'success', detail: 'Route reported complete. Check the receipts for received assets or refunds.' }));
        const failed = () => setState(previous => ({ ...previous, status: 'error', detail: 'Execution needs attention. Check transaction details before retrying.' }));
        widgetEvents.on(WidgetEvent.FormFieldChanged, form);
        widgetEvents.on(WidgetEvent.AvailableRoutes, routes);
        widgetEvents.on(WidgetEvent.RouteExecutionStarted, started);
        widgetEvents.on(WidgetEvent.RouteExecutionUpdated, updated);
        widgetEvents.on(WidgetEvent.RouteExecutionCompleted, completed);
        widgetEvents.on(WidgetEvent.RouteExecutionFailed, failed);
        return () => { widgetEvents.off(WidgetEvent.FormFieldChanged, form); widgetEvents.off(WidgetEvent.AvailableRoutes, routes); widgetEvents.off(WidgetEvent.RouteExecutionStarted, started); widgetEvents.off(WidgetEvent.RouteExecutionUpdated, updated); widgetEvents.off(WidgetEvent.RouteExecutionCompleted, completed); widgetEvents.off(WidgetEvent.RouteExecutionFailed, failed); };
    }, []);
    // The provider already renders quote loading, route details and empty states.
    // Only surface execution updates here; no second set of quote controls.
    if (!['active', 'success', 'error'].includes(state.status)) return null;
    return <aside className="route-status" data-status={state.status} aria-label={bridge ? 'Bridge execution status' : 'Swap and bridge execution status'}>
        <div className="execution-heading"><span className="execution-dot" aria-hidden="true" /><strong>{state.status === 'success' ? 'Route completed' : state.status === 'error' ? 'Execution needs attention' : 'Transaction in progress'}</strong></div>
        {state.from && state.to && <span className="execution-pair">{state.from} → {state.to}</span>}
        <p role="status">{state.detail}</p>
        <ol className="status-timeline">{['Review', 'Execution', 'Complete'].map((label,index)=><li key={label} data-active={index===0 || (index===1 && state.status!=='error') || (index===2 && state.status==='success')}><span aria-hidden="true"/>{label}</li>)}</ol>
    </aside>;
}
