import { AppMotion } from './app-motion';
import { AppHeader, AppFooter } from './app-header';

export type InfoSection = { title: string; paragraphs: string[] };

export function InformationPage({ title, intro, updated, sections }: { title: string; intro: string; updated: string; sections: InfoSection[] }) {
  return <div className="app-shell info-shell"><AppMotion /><a className="skip-link" href="#main-content">Skip to content</a><AppHeader active="info" /><main id="main-content" className="info-main"><h1>{title}</h1><p className="info-intro">{intro}</p><p className="info-updated">Last updated: {updated}</p><nav className="info-outline" aria-label="On this page">{sections.map(section=><a href={`#${section.title.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`} key={section.title}>{section.title}</a>)}</nav>{sections.map(section => <section id={section.title.toLowerCase().replace(/[^a-z0-9]+/g,'-')} key={section.title}><h2>{section.title}</h2>{section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph.split(/(https:\/\/[^\s]+)/g).map((part,index)=>part.startsWith('https://')?<a key={index} href={part} target="_blank" rel="noopener noreferrer">{part}</a>:part)}</p>)}</section>)}</main><AppFooter /></div>;
}
