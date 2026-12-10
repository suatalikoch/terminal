import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { NavTab } from './Sidebar';
import { WebsiteLayout, WebsitePage } from './WebsiteLayout';
import { useConsent } from '../context/ConsentContext';
import { SegmentedControl } from './SegmentedControl';
import { DataTable } from './DataTable';

export type LegalPageId = 'privacy' | 'terms' | 'cookies' | 'refunds';

interface LegalPageProps {
  page: LegalPageId;
  onNavigatePage: (page: WebsitePage) => void;
  onEnter: (initialTab?: NavTab) => void;
}

const LAST_UPDATED = 'December 9, 2026';

export const LegalPages: React.FC<LegalPageProps> = ({ page, onNavigatePage, onEnter }) => {
  const { openPreferences } = useConsent();

  return (
    <WebsiteLayout currentPage={page} onNavigatePage={onNavigatePage} onEnter={onEnter}>
      <article className="max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-8">
        {/* Legal Navigation Tabs (Unified SegmentedControl) */}
        <nav aria-label="Legal documents">
          <SegmentedControl
            scrollable
            value={page}
            onChange={(id) => onNavigatePage(id)}
            options={[
              { id: 'privacy', label: 'Privacy Policy' },
              { id: 'terms', label: 'Terms & Conditions' },
              { id: 'cookies', label: 'Cookie Policy' },
              { id: 'refunds', label: 'Refund Policy' },
            ]}
          />
        </nav>

        {/* Operator / Business Details Notice (calm inline callout — avoids ad-like banner blindness) */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] border-l-2 border-l-sky-500 text-xs text-slate-700 dark:text-zinc-300 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-sky-500" aria-hidden="true" />
          <div className="space-y-1 leading-relaxed">
            <div className="font-semibold text-slate-900 dark:text-white">Operator &amp; Business Identification (Update Before Public Launch)</div>
            <p>
              Replace the bracketed placeholders below (<strong>[Legal Entity / Operator Name]</strong>,{' '}
              <strong>[Registered Business Address]</strong>, <strong>[Jurisdiction]</strong>, and{' '}
              <strong>[legal@yourdomain.com]</strong>) with your real registered business details and have a qualified
              lawyer in your jurisdiction review these documents before commercial launch.
            </p>
          </div>
        </div>

        {page === 'privacy' && (
          <section className="space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
            <header className="space-y-1 border-b border-slate-200 dark:border-[#1e222d] pb-4">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Privacy Policy
              </h1>
              <p className="text-xs font-mono text-slate-500 dark:text-zinc-400">
                Last Updated: {LAST_UPDATED}
              </p>
            </header>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">1. Data Controller &amp; Business Details</h2>
              <p>
                This application (<strong>Terminal</strong>) is operated by <strong>[Legal Entity / Operator Name]</strong>,
                located at <strong>[Registered Business Address, City, Country]</strong>, Registration / VAT No.:{' '}
                <strong>[Registration Number]</strong>. Privacy inquiries and data subject requests may be sent to{' '}
                <strong>[legal@yourdomain.com]</strong>.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">2. Data Minimization — What We Collect</h2>
              <p>
                Terminal follows a <strong>local-first, data-minimization</strong> architecture. We only process data strictly
                necessary for the features you actively use:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Local Browser Storage:</strong> UI preferences (theme, privacy mask, sidebar layout, watchlist,
                  personal finance/crypto/real-estate entries you manually add, and optional display name/email) are stored
                  locally on your own device via <code>localStorage</code> and are not sold or shared with advertisers.
                </li>
                <li>
                  <strong>Self-Hosted Backend Proxy:</strong> If you connect a brokerage API key on your own backend server,
                  portfolio queries are proxied through your configured server URL.
                </li>
                <li>
                  <strong>No Behavioral Ad Tracking:</strong> No third-party advertising pixels, cross-site trackers, or data
                  brokers are integrated into this application.
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">3. Third-Party Services &amp; Embeds (Opt-In)</h2>
              <p>
                External third-party assets are disabled until you grant explicit consent via our Cookie &amp; Privacy
                Preferences banner:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>OpenStreetMap &amp; Nominatim:</strong> Used for interactive property map tiles and address
                  geocoding in the Real Estate view (subject to the OpenStreetMap Foundation Privacy Policy).
                </li>
                <li>
                  <strong>External Stock Logos &amp; Country Flags:</strong> Optional third-party image CDNs
                  (Financial Modeling Prep / FlagCDN). When disabled, Terminal renders local monogram badges instead.
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">4. Legal Basis &amp; Your Rights (GDPR / UK GDPR / CCPA)</h2>
              <p>
                Under applicable data protection laws (including EU GDPR Art. 6 &amp; Art. 15–22 and California CCPA/CPRA),
                you have the right to access, export, correct, or delete your personal data, restrict processing, and withdraw
                consent at any time. Because workspace data is stored locally on your device, you can export your portfolio
                via CSV/PDF or clear your browser storage at any time, or contact <strong>[legal@yourdomain.com]</strong>.
              </p>
            </div>
          </section>
        )}

        {page === 'terms' && (
          <section className="space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
            <header className="space-y-1 border-b border-slate-200 dark:border-[#1e222d] pb-4">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Terms &amp; Conditions
              </h1>
              <p className="text-xs font-mono text-slate-500 dark:text-zinc-400">
                Last Updated: {LAST_UPDATED}
              </p>
            </header>

            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200 space-y-1.5">
              <h2 className="text-sm font-bold">1. No Financial, Investment, Legal, or Tax Advice</h2>
              <p className="text-xs leading-relaxed">
                Terminal is strictly a software tool for personal portfolio visualization, analytics, and record-keeping.
                Nothing displayed in this application—including sample demo portfolios, dividend projections, FIFO tax
                estimates, risk scores, rebalancing calculations, or compound growth simulations—constitutes financial,
                investment, brokerage, legal, or tax advice. Always verify calculations and consult a licensed financial
                advisor or qualified tax professional before making investment or tax decisions. Past or simulated
                performance does not guarantee future results.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">2. Non-Affiliation &amp; Trademarks</h2>
              <p>
                Terminal is an independent software project and is <strong>not affiliated with, endorsed by, or sponsored by</strong>{' '}
                Trading 212, Apple Inc., OpenStreetMap, or any financial institution, index provider, or listed company whose
                name, ticker, or logo may appear for identification purposes. All trademarks belong to their respective owners.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">3. Accuracy of Market Data &amp; As-Is Warranty</h2>
              <p>
                Market quotes, exchange rates, dividend schedules, and news feeds may be delayed, incomplete, or inaccurate.
                The software is provided &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo; without warranties of any kind,
                express or implied. To the maximum extent permitted by applicable law, <strong>[Legal Entity / Operator Name]</strong>{' '}
                shall not be liable for any trading losses, tax penalties, or indirect/consequential damages arising from
                use of this software.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">4. Acceptable Use &amp; Governing Law</h2>
              <p>
                You are responsible for safeguarding your own API credentials and complying with the terms of service of any
                brokerage or data provider you connect. These Terms are governed by the laws of <strong>[Jurisdiction / Country]</strong>,
                without prejudice to mandatory consumer protection laws in your country of residence.
              </p>
            </div>
          </section>
        )}

        {page === 'cookies' && (
          <section className="space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
            <header className="space-y-1 border-b border-slate-200 dark:border-[#1e222d] pb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Cookie &amp; Local Storage Policy
                </h1>
                <p className="text-xs font-mono text-slate-500 dark:text-zinc-400">
                  Last Updated: {LAST_UPDATED}
                </p>
              </div>
              <button
                type="button"
                onClick={openPreferences}
                className="px-3.5 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 cursor-pointer"
              >
                Manage Cookie Preferences
              </button>
            </header>

            <p>
              Terminal does not set third-party advertising cookies. We use browser <code>localStorage</code> for strictly
              necessary interface state and request your opt-in consent before loading optional third-party embeds or analytics.
            </p>

            <DataTable
              enableSort={false}
              enableRowAnimations={false}
              getRowId={(r) => r.key}
              data={[
                { key: 'terminal_cookie_consent_v1', category: 'Strictly Necessary', purpose: 'Stores your cookie & third-party embed consent choices.', retention: 'Until cleared' },
                { key: 'p212_theme / p212_privacy_mode', category: 'Strictly Necessary', purpose: 'Remembers Light/Dark theme and Privacy Mask state.', retention: 'Until cleared' },
                { key: 'p212_workspace / p212_active_tab', category: 'Strictly Necessary', purpose: 'Restores your active workspace and sidebar layout.', retention: 'Until cleared' },
                { key: 'OpenStreetMap / Logo / Flag CDNs', category: 'Third-Party Embeds (Opt-In)', purpose: 'Loads map tiles, ticker logos, and country flags only after consent.', retention: 'Per provider' },
              ]}
              columns={[
                { key: 'key', header: 'Storage Key', render: (r) => r.key },
                { key: 'category', header: 'Category', render: (r) => r.category },
                { key: 'purpose', header: 'Purpose', cellClassName: 'font-sans', render: (r) => r.purpose },
                { key: 'retention', header: 'Retention', render: (r) => r.retention },
              ]}
            />
          </section>
        )}

        {page === 'refunds' && (
          <section className="space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
            <header className="space-y-1 border-b border-slate-200 dark:border-[#1e222d] pb-4">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Refund Policy
              </h1>
              <p className="text-xs font-mono text-slate-500 dark:text-zinc-400">
                Last Updated: {LAST_UPDATED}
              </p>
            </header>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">1. Free / Self-Hosted Access</h2>
              <p>
                Demo Mode and local self-hosted access to Terminal are currently provided free of charge, so no payment or
                refund applies unless you purchase a paid plan or license.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">2. Paid Subscriptions &amp; Digital Purchases</h2>
              <p>
                If paid plans or licenses are offered by <strong>[Legal Entity / Operator Name]</strong>:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>14-Day Refund / EU Right of Withdrawal:</strong> Consumers in the European Union and United Kingdom
                  have a statutory 14-day right of withdrawal from the date of purchase for digital services, unless you
                  expressly consent to immediate performance and acknowledge waiver of withdrawal rights where permitted by law.
                </li>
                <li>
                  <strong>Billing Errors &amp; Duplicate Charges:</strong> Any accidental duplicate charge or billing error
                  will be refunded in full upon verification.
                </li>
                <li>
                  <strong>How to Request a Refund:</strong> Email <strong>[legal@yourdomain.com]</strong> with your order
                  reference and account email. Approved refunds are processed back to the original payment method within
                  5–10 business days.
                </li>
              </ul>
            </div>
          </section>
        )}
      </article>
    </WebsiteLayout>
  );
};
