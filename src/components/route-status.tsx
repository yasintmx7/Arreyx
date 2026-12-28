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
    return <aside className="route-status route-status-polished" data-status={state.status} aria-label={bridge ? 'Bridge execution status' : 'Swap and bridge route status'}>
        <div className="route-status-top"><span>YOUR ROUTE</span><span className="route-state-pill"><i aria-hidden="true"/>{state.status === 'success' ? 'Completed' : state.status === 'active' ? 'In progress' : state.status === 'quoting' ? 'Finding routes' : state.status === 'ready' ? 'Ready to review' : state.status === 'error' ? 'Needs attention' : 'Ready to explore'}</span></div>
        <div className="route-status-visual" aria-hidden="true"><span className="route-asset"><small>PAY</small><b className="route-token-label" key={state.from ?? 'source'}>{state.from ?? 'Source'}</b></span><svg viewBox="0 0 240 50" fill="none"><path d="M0 25H45Q60 25 60 12Q60 4 75 4H165Q180 4 180 16Q180 25 195 25H240"/><path className="route-status-flow" d="M0 25H45Q60 25 60 12Q60 4 75 4H165Q180 4 180 16Q180 25 195 25H240"/><g className="route-status-particle"><circle r="8" fill="var(--accent)" opacity=".15"/><circle r="3" fill="var(--accent)"/></g></svg><span className="route-asset"><small>RECEIVE</small><b className="route-token-label" key={state.to ?? 'destination'}>{state.to ?? 'Destination'}</b></span></div>
        <p role="status">{state.detail}</p><ol className="status-timeline">{['Compare', 'Wallet & execution', 'Complete'].map((label,index)=><li key={label} data-active={index===0?['ready','active','success'].includes(state.status):index===1?['active','success'].includes(state.status):state.status==='success'}><span aria-hidden="true">0{index+1}</span>{label}</li>)}</ol>
    </aside>;
}
