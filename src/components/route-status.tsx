'use client';
import { useEffect, useRef, useState } from 'react';
import type { Route } from '@lifi/sdk';
import { widgetEvents, WidgetEvent, type RouteExecutionUpdate, type FormFieldChanged } from '@lifi/widget';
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
            setState(previous => previous.status === 'active' ? previous : {status:hasAmount.current?'quoting':'idle',detail:hasAmount.current?'Waiting for LI.FI to return executable quotes.':'Choose your assets and enter an amount to compare live routes.'});
        };
        const routes = (items: Route[]) => setState({ from: items[0]?.fromToken.symbol, to: items[0]?.toToken.symbol, status: items.length ? 'ready' : 'idle', detail: items.length ? `${items.length} live route${items.length === 1 ? '' : 's'} returned. Review fees and minimum received.` : 'No routes returned for these selections.' });
        const started = () => setState(previous => ({ ...previous, status: 'active', detail: 'Execution started. Follow the provider and wallet requests.' }));
        const updated = ({ route }: RouteExecutionUpdate) => setState({ status: 'active', detail: 'Transaction in progress. Destination completion is not yet confirmed.', from: route.fromToken.symbol, to: route.toToken.symbol });
        const completed = () => setState(previous => ({ ...previous, status: 'success', detail: 'LI.FI reported completion. Review the received assets and provider details for partial delivery or refunds.' }));
        const failed = () => setState(previous => ({ ...previous, status: 'error', detail: 'LI.FI reported an execution failure. Review the provider details before retrying.' }));
        widgetEvents.on(WidgetEvent.FormFieldChanged, form);
        widgetEvents.on(WidgetEvent.AvailableRoutes, routes);
        widgetEvents.on(WidgetEvent.RouteExecutionStarted, started);
        widgetEvents.on(WidgetEvent.RouteExecutionUpdated, updated);
        widgetEvents.on(WidgetEvent.RouteExecutionCompleted, completed);
        widgetEvents.on(WidgetEvent.RouteExecutionFailed, failed);
        return () => { widgetEvents.off(WidgetEvent.FormFieldChanged, form); widgetEvents.off(WidgetEvent.AvailableRoutes, routes); widgetEvents.off(WidgetEvent.RouteExecutionStarted, started); widgetEvents.off(WidgetEvent.RouteExecutionUpdated, updated); widgetEvents.off(WidgetEvent.RouteExecutionCompleted, completed); widgetEvents.off(WidgetEvent.RouteExecutionFailed, failed); };
    }, []);
    return <aside className="route-status" data-status={state.status} aria-label={bridge ? 'Bridge execution status' : 'Swap route status'}><div className="route-status-top"><span>{bridge ? 'CROSS-CHAIN ROUTE' : 'YOUR ROUTE'}</span><span>{state.status === 'success' ? 'Completed' : state.status === 'active' ? 'In progress' : state.status === 'quoting' ? 'Waiting for quotes' : state.status === 'ready' ? 'Routes available' : state.status === 'error' ? 'Needs attention' : 'Ready to explore'}</span></div><div className="route-status-visual" aria-hidden="true"><span className="route-token-label" key={state.from ?? 'source'}>{state.from ?? 'Source'}</span><svg viewBox="0 0 240 50" fill="none"><path d="M0 25H45Q60 25 60 12Q60 4 75 4H165Q180 4 180 16Q180 25 195 25H240"/><path className="route-status-flow" d="M0 25H45Q60 25 60 12Q60 4 75 4H165Q180 4 180 16Q180 25 195 25H240"/><g className="route-status-particle"><circle r="8" fill="var(--accent)" opacity=".15"/><circle r="3" fill="var(--accent)"/></g></svg><span className="route-token-label" key={state.to ?? 'destination'}>{state.to ?? 'Destination'}</span></div><p role="status">{state.detail}</p><ol className="status-timeline"><li data-active={['ready', 'active', 'success'].includes(state.status)}>Compare</li><li data-active={['active', 'success'].includes(state.status)}>Wallet & execution</li><li data-active={state.status === 'success'}>Complete</li></ol></aside>;
}
