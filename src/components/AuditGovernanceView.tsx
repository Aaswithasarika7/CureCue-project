import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { AuditLogEntry } from '../types/clinical';
import { downloadTextFile } from '../lib/storage';

interface AuditGovernanceViewProps {
  auditEntries: AuditLogEntry[];
  onOpenPatient: (patientId: string) => void;
  onResetLocalData: () => void;
}

const NEWS2_REF_ROWS = [
  { param: 'Respiration rate (/min)', s3Low: '≤ 8', s2Low: '—', s1Low: '9–11', s0: '12–20', s1High: '—', s2High: '21–24', s3High: '≥ 25' },
  { param: 'SpO₂ Scale 1 (%)', s3Low: '≤ 91', s2Low: '92–93', s1Low: '94–95', s0: '≥ 96', s1High: '—', s2High: '—', s3High: '—' },
  { param: 'SpO₂ Scale 2 (%)', s3Low: '≤ 83', s2Low: '84–85', s1Low: '86–87', s0: '88–92 (or ≥93 air)', s1High: '93–94 O₂', s2High: '95–96 O₂', s3High: '≥ 97 O₂' },
  { param: 'Air or oxygen', s3Low: '—', s2Low: '—', s1Low: '—', s0: 'Air', s1High: '—', s2High: 'Oxygen', s3High: '—' },
  { param: 'Systolic BP (mmHg)', s3Low: '≤ 90', s2Low: '91–100', s1Low: '101–110', s0: '111–219', s1High: '—', s2High: '—', s3High: '≥ 220' },
  { param: 'Pulse / Heart rate (bpm)', s3Low: '≤ 40', s2Low: '—', s1Low: '41–50', s0: '51–90', s1High: '91–110', s2High: '111–130', s3High: '≥ 131' },
  { param: 'Consciousness (ACVPU)', s3Low: '—', s2Low: '—', s1Low: '—', s0: 'Alert (A)', s1High: '—', s2High: '—', s3High: 'C, V, P, or U' },
  { param: 'Temperature (°C)', s3Low: '≤ 35.0', s2Low: '—', s1Low: '35.1–36.0', s0: '36.1–38.0', s1High: '38.1–39.0', s2High: '≥ 39.1', s3High: '—' },
];

export function AuditGovernanceView({
  auditEntries,
  onOpenPatient,
  onResetLocalData,
}: AuditGovernanceViewProps) {
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  const actionTypes = useMemo(
    () => Array.from(new Set(auditEntries.map((a) => a.actionType))).sort(),
    [auditEntries]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...auditEntries]
      .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso))
      .filter((entry) => {
        if (actionFilter !== 'all' && entry.actionType !== actionFilter) return false;
        if (!q) return true;
        return (
          entry.caseCode.toLowerCase().includes(q) ||
          entry.bed.toLowerCase().includes(q) ||
          entry.staffName.toLowerCase().includes(q) ||
          entry.note.toLowerCase().includes(q) ||
          (entry.reason ?? '').toLowerCase().includes(q)
        );
      });
  }, [auditEntries, query, actionFilter]);

  const exportCsv = () => {
    const header = [
      'timestamp_iso',
      'case_code',
      'bed',
      'staff_name',
      'staff_role',
      'action_type',
      'status_after',
      'reason',
      'score_snapshot',
      'policy_snapshot',
      'note',
    ].join(',');
    const esc = (v: string | number | undefined) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((e) =>
      [
        esc(e.timestampIso),
        esc(e.caseCode),
        esc(e.bed),
        esc(e.staffName),
        esc(e.staffRole),
        esc(e.actionType),
        esc(e.statusAfter),
        esc(e.reason),
        esc(e.scoreSnapshot),
        esc(e.policySnapshot),
        esc(e.note),
      ].join(',')
    );
    downloadTextFile('wardline-audit-trail.csv', [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE2EA]">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Audit Log & Model Scope Governance
          </h1>
          <p className="text-sm text-[#475569]">
            Chronological record of staff alert reviews, false-alarm classifications, policy changes, and logged observations stored locally in this browser session.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-[#DDE2EA] text-[#0F172A] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Audit CSV
          </button>
          <button
            type="button"
            onClick={onResetLocalData}
            className="px-3.5 py-2 text-xs font-medium text-[#475569] hover:text-[#B91C1C] hover:bg-red-50 border border-[#DDE2EA] rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            Reset Demo Data
          </button>
        </div>
      </div>

      {/* Scope Boundary Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 bg-white border border-[#DDE2EA] rounded-lg divide-y md:divide-y-0 md:divide-x divide-[#E6EAF0]">
        <div className="p-5 space-y-2">
          <h2 className="text-sm font-semibold text-[#0F766E]">Validated In-Scope Uses</h2>
          <ul className="space-y-1.5 text-xs text-[#334155]">
            <li>• Combining core adult vital signs using standard NEWS2 (Scale 1 & Scale 2).</li>
            <li>• Exposing missing, carried-forward, or irregular observation intervals transparently.</li>
            <li>• Highlighting multi-hour vital slopes and Shock Index shifts as review cues.</li>
            <li>• Attributing each alert to contributing parameters and capturing clinician review notes.</li>
            <li>• Evaluating threshold policies for sensitivity, lead time, and false-alarm burden.</li>
          </ul>
        </div>
        <div className="p-5 space-y-2">
          <h2 className="text-sm font-semibold text-[#B91C1C]">Explicitly Out-of-Scope</h2>
          <ul className="space-y-1.5 text-xs text-[#334155]">
            <li>• Autonomous diagnosis (e.g., declaring sepsis, hemorrhage, or PE without clinician review).</li>
            <li>• Treatment prescriptions (antibiotics, vasopressors, fluid volumes, or oxygen flow orders).</li>
            <li>• Paediatric, obstetric, or end-of-life palliative pathways where adult NEWS2 is not validated.</li>
            <li>• Replacing direct bedside clinical judgement or physical sensor verification.</li>
            <li>• Production PHI deployment without institutional validation, security review, and regulatory clearance.</li>
          </ul>
        </div>
      </div>

      {/* Audit log table */}
      <section className="bg-white border border-[#DDE2EA] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDE2EA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Documentation & Action History ({filtered.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              aria-label="Filter audit action type"
              className="h-8 px-2.5 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
            >
              <option value="all">All Actions</option>
              {actionTypes.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes, staff, case..."
                aria-label="Search audit log"
                className="h-8 w-52 pl-8 pr-2.5 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A] placeholder:text-[#94A3B8]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px] text-xs">
            <thead>
              <tr className="border-b border-[#DDE2EA] bg-[#F8FAFC] text-[11px] font-medium text-[#64748B]">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-3">Case / Bed</th>
                <th className="py-2.5 px-3">Staff Member</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Score / Policy</th>
                <th className="py-2.5 px-4">Documentation Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#64748B]">
                    No audit entries match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#475569] whitespace-nowrap">
                      {new Date(entry.timestampIso).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {entry.patientId !== 'system' ? (
                        <button
                          type="button"
                          onClick={() => onOpenPatient(entry.patientId)}
                          className="font-mono font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {entry.caseCode}
                        </button>
                      ) : (
                        <span className="font-mono text-[#64748B]">System</span>
                      )}
                      {entry.bed !== '—' && (
                        <span className="ml-1.5 text-[#64748B] font-mono">{entry.bed}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#0F172A]">{entry.staffName}</div>
                      <div className="text-[11px] text-[#64748B]">{entry.staffRole}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-[#0F172A] font-medium">{entry.actionType}</div>
                      {entry.reason && (
                        <div className="text-[11px] text-[#64748B]">{entry.reason}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] text-[#475569]">
                      {entry.scoreSnapshot !== undefined ? `NEWS2 ${entry.scoreSnapshot}` : '—'}
                      {entry.policySnapshot && (
                        <div className="text-[#64748B] truncate max-w-[160px]">{entry.policySnapshot}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-[#334155] max-w-[300px] leading-relaxed">
                      {entry.note}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Validated RCP NEWS2 Reference Matrix */}
      <section className="bg-white border border-[#DDE2EA] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDE2EA]">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            RCP NEWS2 Scoring Reference Table
          </h2>
          <p className="text-xs text-[#64748B]">
            Deterministic thresholds applied inside the scoring engine. Reference dataset: PhysioNet clinical research patterns (synthetic demonstration records).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse text-xs font-mono tabular-nums min-w-[700px]">
            <thead>
              <tr className="border-b border-[#DDE2EA] bg-[#F8FAFC] text-[11px] font-sans font-medium text-[#64748B]">
                <th className="py-2 px-4 text-left">Physiological Parameter</th>
                <th className="py-2 px-2 text-[#B91C1C]">3</th>
                <th className="py-2 px-2 text-[#B45309]">2</th>
                <th className="py-2 px-2 text-[#1D4ED8]">1</th>
                <th className="py-2 px-2 text-[#0F766E]">0</th>
                <th className="py-2 px-2 text-[#1D4ED8]">1</th>
                <th className="py-2 px-2 text-[#B45309]">2</th>
                <th className="py-2 px-2 text-[#B91C1C]">3</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {NEWS2_REF_ROWS.map((row) => (
                <tr key={row.param}>
                  <td className="py-2 px-4 text-left font-sans font-medium text-[#0F172A]">
                    {row.param}
                  </td>
                  <td className="py-2 px-2 text-[#475569]">{row.s3Low}</td>
                  <td className="py-2 px-2 text-[#475569]">{row.s2Low}</td>
                  <td className="py-2 px-2 text-[#475569]">{row.s1Low}</td>
                  <td className="py-2 px-2 text-[#0F172A] bg-[#F8FAFC]">{row.s0}</td>
                  <td className="py-2 px-2 text-[#475569]">{row.s1High}</td>
                  <td className="py-2 px-2 text-[#475569]">{row.s2High}</td>
                  <td className="py-2 px-2 text-[#475569]">{row.s3High}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
