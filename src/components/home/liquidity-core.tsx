import Image from 'next/image';
import styles from './home.module.css';

const chains = ['ethereum', 'arbitrum', 'base', 'optimism', 'polygon', 'avalanche', 'solana', 'bsc'];

export function LiquidityCore() {
  return <div className={styles.coreScene} aria-hidden="true">
    <div className={styles.coreDepth}>
      <div className={styles.coreHalo} />
      <svg className={styles.corePaths} viewBox="0 0 440 440" fill="none">
        <circle cx="220" cy="220" r="188" className={styles.coreOuterRing} />
        <circle cx="220" cy="220" r="152" className={styles.coreInnerRing} />
        <circle cx="220" cy="220" r="107" className={styles.coreOuterRing} />
        {chains.map((chain, i) => { const a = i * Math.PI / 4 - Math.PI / 2; const x = 220 + 152 * Math.cos(a); const y = 220 + 152 * Math.sin(a); return <path key={chain} d={`M${x} ${y}L220 220`} className={styles.coreSpoke} />; })}
        <circle cx="220" cy="220" r="152" className={styles.coreSignal} />
      </svg>
      <div className={styles.coreOrb}><svg viewBox="0 0 40 40"><path d="M2 33 18 5h8L10 33zm20 0 6-11 11 11zM27 5h12L28 17z" fill="currentColor" /></svg></div>
      {chains.map((chain,i) => { const angle = i * Math.PI / 4 - Math.PI / 2; return <span className={styles.coreNode} key={chain} style={{ left: `${50 + 152 / 440 * 100 * Math.cos(angle)}%`, top: `${50 + 152 / 440 * 100 * Math.sin(angle)}%`, animationDelay: `${-i * .42}s` }}><Image src={`/home/networks/${chain}.svg`} alt="" width={30} height={30} unoptimized /></span>; })}
    </div>
  </div>;
}
