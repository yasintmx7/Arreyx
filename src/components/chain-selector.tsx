'use client';
import { useRef, useState } from 'react';
import { NetworkIcon } from './token-icon';
export function ChainSelector({ value, onChange, chains, label = 'Network' }: {
    value: number;
    onChange: (id: number) => void;
    chains: {
        id: number;
        name: string;
    }[];
    label?: string;
}) { const dialog = useRef<HTMLDialogElement>(null); const trigger = useRef<HTMLButtonElement>(null); const [query, setQuery] = useState(''); const selected = chains.find(c => c.id === value); return <div className="chain-selector"><button ref={trigger} type="button" className="chain-selector-trigger" aria-haspopup="dialog" onClick={() => { setQuery(''); dialog.current?.showModal(); }}>{value > 0 && <NetworkIcon id={value} name={selected?.name} size={20}/>} {selected?.name ?? 'Choose network'} <span aria-hidden="true">⌄</span></button><dialog className="chain-dialog" ref={dialog} aria-label={`Choose ${label.toLowerCase()}`} onClose={() => trigger.current?.focus()}><div><h2>Choose {label.toLowerCase()}</h2><button type="button" aria-label="Close network selector" onClick={() => dialog.current?.close()}>✕</button></div><input type="search" aria-label="Search networks" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name or chain ID" autoFocus/><ul>{chains.filter(c => `${c.name} ${c.id}`.toLowerCase().includes(query.toLowerCase())).map(c => <li key={c.id}><button type="button" aria-pressed={value === c.id} onClick={() => { onChange(c.id); dialog.current?.close(); }}><NetworkIcon id={c.id} name={c.name}/>{c.name}<small>{c.id}</small></button></li>)}</ul>{!chains.some(c => `${c.name} ${c.id}`.toLowerCase().includes(query.toLowerCase())) && <p>No supported networks match.</p>}</dialog></div>; }
