import React, { useState, useEffect } from 'react';
import { useConsent } from '../context/ConsentContext';

interface HoldingLogoProps {
  ticker: string;
  logoUrl?: string;
  name?: string;
}

export const HoldingLogo: React.FC<HoldingLogoProps> = ({ ticker, logoUrl, name }) => {
  const { consent } = useConsent();
  const cleanFull = ticker
    .replace(/_US_EQ$/i, '')
    .replace(/_EU_EQ$/i, '')
    .replace(/_UK_EQ$/i, '')
    .replace(/[a-z]?_EQ$/i, '')
    .toUpperCase();
  const cleanSymbol = cleanFull === 'FB' ? 'META' : cleanFull;

  // Respect GDPR third-party embed consent: only request external stock logos after opt-in
  const candidates = consent.thirdPartyEmbeds
    ? [
        logoUrl,
        `https://financialmodelingprep.com/image-stock/${encodeURIComponent(cleanSymbol)}.png`
      ].filter((u): u is string => Boolean(u))
    : [];

  const [srcIdx, setSrcIdx] = useState(0);

  useEffect(() => {
    setSrcIdx(0);
  }, [ticker, logoUrl]);

  const currentSrc = candidates[srcIdx];

  if (!currentSrc) {
    return (
      <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] flex items-center justify-center text-[0.625rem] font-mono font-bold text-sky-600 dark:text-sky-400 shrink-0">
        {cleanSymbol.slice(0, 4)}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={name || ticker}
      onError={() => setSrcIdx((idx) => idx + 1)}
      className="w-8 h-8 rounded-lg object-contain bg-white dark:bg-[#141720] border border-slate-200 dark:border-[#242838] p-1 shrink-0"
    />
  );
};
