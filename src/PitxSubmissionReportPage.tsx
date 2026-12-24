import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  pitxSubmissionPrimaryStates,
  type PitxSubmissionEvidenceDetails,
  type PitxSubmissionFinancialComparison,
  type PitxSubmissionFilters,
  type PitxSubmissionReport,
  type PitxSubmissionReportingClient,
  type PitxSubmissionRow,
  type PitxSubmissionSourceFacts,
  type PitxSubmissionSite
} from "./pitxSubmissionReporting";
import type { ManagementPlatformUiError } from "./types";

interface PitxSubmissionReportPageProps {
  client: PitxSubmissionReportingClient;
}

const pageSize = 50;

export function PitxSubmissionReportPage({ client }: PitxSubmissionReportPageProps) {
  const [sites, setSites] = useState<PitxSubmissionSite[]>();
  const [siteError, setSiteError] = useState<ManagementPlatformUiError>();
  const [siteReference, setSiteReference] = useState("");
  const [draft, setDraft] = useState<FilterDraft>(emptyDraft);
  const [filters, setFilters] = useState<PitxSubmissionFilters>({});
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [report, setReport] = useState<PitxSubmissionReport>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ManagementPlatformUiError>();
  const [detail, setDetail] = useState<PitxSubmissionReport>();
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<ManagementPlatformUiError>();
  const detailRequestGeneration = useRef(0);
  const detailRequestController = useRef<AbortController | undefined>(undefined);

  const invalidateDetailRequest = useCallback(() => {
    detailRequestGeneration.current += 1;
    detailRequestController.current?.abort();
    detailRequestController.current = undefined;
    setDetail(undefined);
    setDetailError(undefined);
    setDetailLoading(false);
  }, []);

  const loadSites = useCallback(async (signal?: AbortSignal) => {
    setSiteError(undefined);
    try {
      const value = await client.listSites(signal);
      setSites(value);
      setSiteReference((current) => value.some((site) => site.siteId === current) ? current : value[0]?.siteId ?? "");
    } catch (reason) {
      if (!signal?.aborted) setSiteError(asUiError(reason));
    }
  }, [client]);

  useEffect(() => {
    const controller = new AbortController();
    void loadSites(controller.signal);
    return () => controller.abort();
  }, [loadSites]);

  useEffect(() => {
    if (!siteReference) return;
    const controller = new AbortController();
    setLoading(true);
    setError(undefined);
    invalidateDetailRequest();
    void client.list({ siteReference, ...filters, page, pageSize }, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setReport(value);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) {
          setReport(undefined);
          setError(asUiError(reason));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [client, filters, invalidateDetailRequest, page, refreshVersion, siteReference]);

  useEffect(() => () => {
    detailRequestGeneration.current += 1;
    detailRequestController.current?.abort();
  }, []);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    invalidateDetailRequest();
    setFilters({
      fromBusinessDate: clean(draft.fromBusinessDate),
      throughBusinessDate: clean(draft.throughBusinessDate),
      invoiceNumber: clean(draft.invoiceNumber),
      terminalId: clean(draft.terminalId),
      state: draft.state || undefined,
      search: clean(draft.search)
    });
    setPage(1);
  }

  async function openDetail(row: PitxSubmissionRow) {
    if (!row.deliveryId) return;
    detailRequestController.current?.abort();
    const controller = new AbortController();
    const generation = detailRequestGeneration.current + 1;
    detailRequestGeneration.current = generation;
    detailRequestController.current = controller;
    setDetail(undefined);
    setDetailError(undefined);
    setDetailLoading(true);
    try {
      const value = await client.detail(siteReference, row.deliveryId, 0, 100, controller.signal);
      if (!controller.signal.aborted && detailRequestGeneration.current === generation) setDetail(value);
    } catch (reason) {
      if (!controller.signal.aborted && detailRequestGeneration.current === generation) setDetailError(asUiError(reason));
    } finally {
      if (detailRequestGeneration.current === generation) {
        detailRequestController.current = undefined;
        setDetailLoading(false);
      }
    }
  }

  if (!sites && !siteError) return <ReportState title="Loading PITX submission report" message="Resolving your authorized reporting Sites." />;
  if (siteError) return <ReportError error={siteError} onRetry={() => void loadSites()} />;
  if (!sites?.length) return <ReportState title="No authorized Sites" message="No Site is currently available for this report under your active role and scope assignments." tone="warning" />;

  return (
    <div className="paymentReportPage pitxSubmissionReportPage">
      <section className="panel paymentReportHeader" aria-labelledby="pitx-submission-report-title">
        <div className="paymentReportTitleRow">
          <div>
            <p className="eyebrow">Read-only PITX evidence</p>
            <h2 id="pitx-submission-report-title">PITX Submission Report</h2>
            <p>Review bounded submission, receipt, and finality evidence retained by the PITX integration middleware.</p>
          </div>
          <span className="readOnlyBadge">Read only</span>
        </div>
        <form className="pitxSubmissionFilters" onSubmit={applyFilters}>
          <label><span>Site</span><select aria-label="PITX report Site" value={siteReference} onChange={(event) => { invalidateDetailRequest(); setSiteReference(event.target.value); setPage(1); }}>
            {sites.map((site) => <option key={site.siteId} value={site.siteId}>{site.displayName} — {site.siteGroupDisplayName}</option>)}
          </select></label>
          <label><span>Fiscal business date from</span><input aria-label="Fiscal business date from" type="date" value={draft.fromBusinessDate} onChange={(event) => setDraft((current) => ({ ...current, fromBusinessDate: event.target.value }))} /></label>
          <label><span>Fiscal business date through</span><input aria-label="Fiscal business date through" type="date" value={draft.throughBusinessDate} onChange={(event) => setDraft((current) => ({ ...current, throughBusinessDate: event.target.value }))} /></label>
          <label><span>Invoice number</span><input aria-label="Invoice number" maxLength={200} value={draft.invoiceNumber} onChange={(event) => setDraft((current) => ({ ...current, invoiceNumber: event.target.value }))} /></label>
          <label><span>Terminal ID</span><input aria-label="Terminal ID" value={draft.terminalId} onChange={(event) => setDraft((current) => ({ ...current, terminalId: event.target.value }))} /></label>
          <label><span>Primary state</span><select aria-label="Primary state" value={draft.state} onChange={(event) => setDraft((current) => ({ ...current, state: event.target.value as FilterDraft["state"] }))}>
            <option value="">All primary states</option>
            {pitxSubmissionPrimaryStates.map((state) => <option key={state} value={state}>{label(state)}</option>)}
          </select></label>
          <label><span>Search identifiers</span><input aria-label="Search identifiers" maxLength={80} value={draft.search} onChange={(event) => setDraft((current) => ({ ...current, search: event.target.value }))} /></label>
          <div className="pitxSubmissionFilterActions">
            <button type="submit" disabled={loading}>Apply filters</button>
            <button type="button" className="secondaryButton" disabled={loading} onClick={() => { invalidateDetailRequest(); setRefreshVersion((value) => value + 1); }}>Refresh</button>
          </div>
        </form>
      </section>

      {error && <ReportError error={error} onRetry={error.retryable ? () => setRefreshVersion((value) => value + 1) : undefined} />}
      {loading && <ReportState title="Loading report" message="Reading one bounded middleware snapshot for the selected Site." />}
      {!loading && report && <>
        <ReportHeader report={report} />
        <Summary report={report} />
        <Coverage report={report} />
        <SubmissionTable report={report} onDetail={(row) => void openDetail(row)} />
        <div className="paginationControls" aria-label="PITX submission report pages">
          <button type="button" className="secondaryButton" disabled={report.page <= 1 || loading} onClick={() => { invalidateDetailRequest(); setPage((value) => Math.max(1, value - 1)); }}>Previous</button>
          <span>Page {report.page}</span>
          <button type="button" className="secondaryButton" disabled={!report.hasMore || loading} onClick={() => { invalidateDetailRequest(); setPage((value) => value + 1); }}>Next</button>
        </div>
      </>}

      {detailLoading && <ReportState title="Loading submission detail" message="Reading the selected delivery from the same authorized Site." />}
      {detailError && <ReportError error={detailError} />}
      {detail && <SubmissionDetail report={detail} onClose={invalidateDetailRequest} />}
    </div>
  );
}

function ReportHeader({ report }: { report: PitxSubmissionReport }) {
  return <section className={`panel pitxSubmissionMonitoring ${report.monitoring.stale ? "isStale" : ""}`} aria-labelledby="pitx-monitoring-title">
    <div className="sectionHeader"><div><p className="eyebrow">Snapshot authority</p><h3 id="pitx-monitoring-title">{report.site.displayName}</h3></div><div className="dashboardStatusPair"><span className="dashboardBadge">Environment: {report.environment}</span><span className={`dashboardBadge ${report.monitoring.stale ? "freshness-stale" : "freshness-current"}`}>{report.monitoring.stale ? "Stale" : "Current"}</span></div></div>
    <dl className="dashboardTimestamps pitxSubmissionMetadata">
      <div><dt>Generated</dt><dd>{formatUtc(report.generatedAtUtc)}</dd></div>
      <div><dt>Snapshot cutoff</dt><dd>{formatUtc(report.cutoffUtc)}</dd></div>
      <div><dt>Last observation</dt><dd>{report.monitoring.observedAtUtc ? formatUtc(report.monitoring.observedAtUtc) : "Not retained"}</dd></div>
      <div><dt>Process</dt><dd>{report.monitoring.processState ?? "Unavailable"}</dd></div>
      <div><dt>Source</dt><dd>{report.monitoring.sourceState ?? "Unavailable"}</dd></div>
      <div><dt>Outbound delivery</dt><dd>{report.monitoring.outboundState ?? "Unavailable"}</dd></div>
    </dl>
    <p className="reportBoundary">{report.limitation}</p>
    {report.monitoring.stale && <p className="reconciliationQualified">The report is stale. Values remain visible with their cutoff, but should not be treated as current operational state.</p>}
  </section>;
}

function Summary({ report }: { report: PitxSubmissionReport }) {
  return <section className="panel paymentReportSection" aria-labelledby="pitx-summary-title">
    <div className="sectionHeader"><div><p className="eyebrow">Disjoint primary states</p><h3 id="pitx-summary-title">Submission summary</h3></div><strong>{report.summary.totalMatchingRecords.toLocaleString()} matching</strong></div>
    <div className="pitxSummaryGrid">{pitxSubmissionPrimaryStates.map((state) => <article key={state}><span>{label(state)}</span><strong>{report.summary.primaryStates[state].toLocaleString()}</strong></article>)}</div>
    <div className="pitxMilestoneGrid"><article><span>Records with receipt</span><strong>{report.summary.recordsWithReceipt.toLocaleString()}</strong></article><article><span>Records with final acceptance</span><strong>{report.summary.recordsWithFinalAcceptance.toLocaleString()}</strong></article></div>
    <p className="reportBoundary">Receipt and final-acceptance counts overlap the primary states and are not additional records.</p>
  </section>;
}

function Coverage({ report }: { report: PitxSubmissionReport }) {
  return <section className="panel paymentReportSection" aria-labelledby="pitx-coverage-title">
    <div className="sectionHeader"><div><p className="eyebrow">Bounded source coverage</p><h3 id="pitx-coverage-title">Coverage and continuity</h3></div></div>
    <div className="paymentTableScroll"><table className="paymentReportTable"><caption>PITX retained source coverage</caption><thead><tr><th>Stream</th><th>State</th><th>Observed</th><th>Acquired</th><th>High water</th><th>Completed</th><th>Continuity</th></tr></thead><tbody>{report.coverage.map((row) => <tr key={row.streamId}><th scope="row"><code>{short(row.streamId)}</code></th><td>{row.state}{row.stale ? " (stale)" : ""}</td><td>{row.observedAtUtc ? formatUtc(row.observedAtUtc) : "Not retained"}</td><td>{number(row.acquiredSequence)}</td><td>{number(row.highWater)}</td><td>{number(row.completedThrough)}</td><td>{row.retainedContiguous && row.currentBoundedCoverage ? "Current and contiguous" : row.limitation}</td></tr>)}</tbody></table></div>
  </section>;
}

function SubmissionTable({ report, onDetail }: { report: PitxSubmissionReport; onDetail: (row: PitxSubmissionRow) => void }) {
  return <section className="panel paymentReportSection" aria-labelledby="pitx-records-title">
    <div className="sectionHeader"><div><p className="eyebrow">Snapshot records</p><h3 id="pitx-records-title">Submission records</h3></div><span>Cutoff {formatUtc(report.cutoffUtc)}</span></div>
    {report.rows.length === 0 ? <p>No matching submission record is retained in this page.</p> : <div className="paymentTableScroll"><table className="paymentReportTable pitxSubmissionTable"><caption>PITX submission report rows</caption><thead><tr><th>Invoice / event</th><th>Fiscal business date</th><th>Terminal</th><th>Completion channel</th><th>Source payable</th><th>Primary state</th><th>Receipt</th><th>Finality</th><th>Attempts</th><th>Detail</th></tr></thead><tbody>{report.rows.map((row) => <tr key={row.eventId}>
      <th scope="row"><strong>{row.invoiceNumber ?? row.sourceEventReference ?? short(row.eventId)}</strong><small>{row.operation} · seq {row.sourceSequence}</small></th>
      <td>{row.businessDate ?? "Not retained"}</td><td>{row.terminalId ? short(row.terminalId) : "Not retained"}</td>
      <td>{row.sourceFacts ? channelFact(row.sourceFacts.completionChannel) : "Not established"}</td>
      <td>{row.sourcePayable ? formatAmount(row.sourcePayable.amount, row.sourcePayable.currency) : row.sourcePayableUnavailableReason ?? "Unavailable"}</td>
      <td><Status state={row.state} />{row.ledgerState && <small>Ledger: {row.ledgerState}</small>}</td>
      <td>{row.hasReceipt ? `Recorded${row.receiptReference ? ` · ${row.receiptReference}` : ""}` : "Not recorded"}</td>
      <td>{row.hasFinalAcceptance ? `Accepted${row.acceptedAtUtc ? ` · ${formatUtc(row.acceptedAtUtc)}` : ""}` : row.evidenceUnavailableReason ?? "Not recorded"}</td>
      <td>{row.submissionAttempts} submit / {row.observationAttempts} observe</td>
      <td>{row.deliveryId ? <button type="button" className="secondaryButton" onClick={() => onDetail(row)}>View detail</button> : <span>Not available</span>}</td>
    </tr>)}</tbody></table></div>}
  </section>;
}

function SubmissionDetail({ report, onClose }: { report: PitxSubmissionReport; onClose: () => void }) {
  const row = report.rows[0];
  const history = report.history;
  const sourceFacts = history?.sourceFacts ?? row.sourceFacts;
  const comparisons = history?.financialComparisons.length ? history.financialComparisons : row.financialComparisons;
  return <section className="panel pitxSubmissionDetail" aria-labelledby="pitx-detail-title">
    <div className="sectionHeader"><div><p className="eyebrow">Authorized retained detail</p><h3 id="pitx-detail-title">{row.invoiceNumber ?? row.sourceEventReference ?? short(row.eventId)}</h3></div><button type="button" className="secondaryButton" onClick={onClose}>Close detail</button></div>
    <dl className="detailGrid">
      <dt>Primary state</dt><dd>{label(row.state)}</dd><dt>Ledger state</dt><dd>{row.ledgerState ?? "Not retained"}</dd><dt>Submission delivery reference</dt><dd><code>{row.deliveryId ?? "Not retained"}</code></dd><dt>Source event ID</dt><dd><code>{row.eventId}</code></dd><dt>Source event reference</dt><dd>{row.sourceEventReference ?? "Not retained"}</dd><dt>Fiscal business date</dt><dd>{row.businessDate ?? "Not retained"}</dd><dt>Fiscal number assigned</dt><dd>{row.fiscalNumberAssignedAtUtc ? formatUtc(row.fiscalNumberAssignedAtUtc) : "Not retained"}</dd><dt>Source effective time</dt><dd>{row.sourceEffectiveAtUtc ? formatUtc(row.sourceEffectiveAtUtc) : "Not retained"}</dd><dt>Timestamp provenance</dt><dd>{row.invoiceTimestampProvenance}</dd><dt>Completion channel</dt><dd>{sourceFacts ? channelFact(sourceFacts.completionChannel) : "Not established"}</dd><dt>Canonical source payable</dt><dd>{row.sourcePayable ? formatAmount(row.sourcePayable.amount, row.sourcePayable.currency) : row.sourcePayableUnavailableReason ?? "Unavailable"}</dd><dt>Evidence status</dt><dd>{row.evidenceUnavailableReason ?? "Available under the fields shown below"}</dd>
    </dl>
    <SourceFinancialFacts facts={sourceFacts} comparisons={comparisons} />
    <SubmittedValues values={row.submittedValues} />
    {(row.blockers.length > 0 || row.exceptions.length > 0) && <div className="dashboardMessages">{row.blockers.length > 0 && <section className="dashboardWarning"><h4>Blockers</h4><ul>{row.blockers.map((item) => <li key={item}>{item}</li>)}</ul></section>}{row.exceptions.length > 0 && <section className="dashboardLimitation"><h4>Exceptions</h4><ul>{row.exceptions.map((item) => <li key={item}>{item}</li>)}</ul></section>}</div>}
    {history && <>
      <section aria-labelledby="pitx-attempt-history-title"><h4 id="pitx-attempt-history-title">Attempt history</h4>{history.attempts.length === 0 ? <p>No attempt history is retained.</p> : <div className="paymentTableScroll"><table className="paymentReportTable"><caption>Submission attempt history</caption><thead><tr><th>Operation</th><th>Started</th><th>Outcome</th><th>Acknowledgment</th><th>Safe error</th></tr></thead><tbody>{history.attempts.map((attempt) => <tr key={attempt.attemptId}><th scope="row">{attempt.operation} #{attempt.ordinal}</th><td>{formatUtc(attempt.startedAtUtc)}</td><td>{attempt.outcome}{attempt.externalStatus ? ` · ${attempt.externalStatus}` : ""}</td><td>{attempt.acknowledgmentReference ?? "None"}</td><td>{attempt.safeError ?? "None"}</td></tr>)}</tbody></table></div>}</section>
      <Evidence details={history.evidenceDetails} />
      {(history.hasMoreAttempts || history.hasMoreControls) && <p className="reportBoundary">More retained history exists. This bounded view shows the first {history.limit} entries from offset {history.offset}.</p>}
    </>}
    <p className="reportBoundary">This view does not submit, observe, retry, reconcile, or otherwise control PITX delivery.</p>
  </section>;
}

function SourceFinancialFacts({ facts, comparisons }: { facts?: PitxSubmissionSourceFacts; comparisons: PitxSubmissionFinancialComparison[] }) {
  if (!facts) return <section><h4>Source financial facts</h4><p>No typed source financial facts are retained for this record.</p></section>;
  const canonical = facts.canonicalFinancial;
  const issued = facts.supplement?.issuedInvoice;
  return <section aria-labelledby="pitx-source-financial-title">
    <h4 id="pitx-source-financial-title">Source and issued-invoice reconciliation</h4>
    <dl className="detailGrid">
      <dt>Completion channel</dt><dd>{channelFact(facts.completionChannel)}</dd>
      <dt>Request origin</dt><dd>{channelFact(facts.requestOrigin)}</dd>
      <dt>Legacy statutory source channel</dt><dd>{facts.legacyStatutorySourcePaymentChannel ?? "Not retained"}</dd>
      <dt>Supplement state</dt><dd>{label(facts.supplementState)}{facts.supplementReason ? ` · ${facts.supplementReason}` : ""}</dd>
      <dt>Source document reference</dt><dd><code>{facts.binding?.documentId ?? "Not retained"}</code></dd>
      <dt>Source sequence</dt><dd>{facts.binding?.sourceSequence ?? "Not retained"}</dd>
      <dt>Normalization fingerprint</dt><dd><code>{facts.binding?.normalizationFingerprint ?? "Not retained"}</code></dd>
      <dt>Original issued SI reference</dt><dd>{issued?.invoiceNumber ?? "Not retained"}</dd>
      <dt>Original SI fiscal business date</dt><dd>{issued?.businessDate ?? "Not retained"}</dd>
      <dt>Original SI issued timestamp</dt><dd>{issued?.issuedAtUtc ? formatUtc(issued.issuedAtUtc) : "Not retained"}{issued ? ` · ${issued.timestampProvenance}` : ""}</dd>
      <dt>Original SI evidence reference</dt><dd><code>{issued?.evidenceReference ?? "Not retained"}</code></dd>
    </dl>
    <MinorUnitValues title="Canonical source financial measures" ariaLabel="Canonical source financial measures" values={canonical?.amounts ?? []} />
    {canonical && <>
      <section><h5>Canonical source tax facts</h5>{canonical.taxes.length === 0 ? <p>No canonical source tax rows are retained.</p> : <div className="paymentTableScroll"><table className="paymentReportTable" aria-label="Canonical source tax facts"><thead><tr><th>Classification</th><th>Rate</th><th>Basis</th><th>Tax</th></tr></thead><tbody>{canonical.taxes.map((tax) => <tr key={`${tax.typeId}:${tax.classificationId}`}><th scope="row">{tax.classification ?? tax.classificationId}</th><td>{tax.rate ?? "Not retained"}</td><td>{minorUnits(tax.basisMinorUnits, tax.currency)}</td><td>{minorUnits(tax.amountMinorUnits, tax.currency)}</td></tr>)}</tbody></table></div>}</section>
      <section><h5>Canonical source totals</h5>{canonical.totals.length === 0 ? <p>No canonical source total rows are retained.</p> : <div className="paymentTableScroll"><table className="paymentReportTable" aria-label="Canonical source totals"><thead><tr><th>Total</th><th>Recorded value</th></tr></thead><tbody>{canonical.totals.map((total) => <tr key={total.typeId}><th scope="row">{total.typeKey ?? total.typeId}</th><td>{minorUnits(total.amountMinorUnits, total.currency)}</td></tr>)}</tbody></table></div>}</section>
      <p className="reportBoundary">Entitlement: {canonical.entitlementType ?? "Not retained"}; benefit: {canonical.benefitClassification ?? "Not retained"}; VAT treatment: {canonical.vatTreatment ?? "Not retained"}{canonical.unavailableReason ? `; ${canonical.unavailableReason}` : ""}.</p>
    </>}
    <MinorUnitValues title="Persisted original issued-SI measures" ariaLabel="Persisted original issued SI measures" values={issued?.amounts ?? []} />
    <FinancialComparisons comparisons={comparisons} />
  </section>;
}

function MinorUnitValues({ title, ariaLabel, values }: { title: string; ariaLabel: string; values: Array<{ name: string; amountMinorUnits: number; currency: string }> }) {
  return <section><h5>{title}</h5>{values.length === 0 ? <p>No values retained.</p> : <div className="paymentTableScroll"><table className="paymentReportTable" aria-label={ariaLabel}><thead><tr><th>Measure</th><th>Recorded value</th></tr></thead><tbody>{values.map((value, index) => <tr key={`${value.name}:${index}`}><th scope="row">{value.name}</th><td>{minorUnits(value.amountMinorUnits, value.currency)}</td></tr>)}</tbody></table></div>}</section>;
}

function FinancialComparisons({ comparisons }: { comparisons: PitxSubmissionFinancialComparison[] }) {
  return <section><h5>Recorded financial comparisons</h5>{comparisons.length === 0 ? <p>No explicit financial comparison is retained.</p> : <div className="paymentTableScroll"><table className="paymentReportTable" aria-label="Recorded financial comparisons"><thead><tr><th>Rule</th><th>State</th><th>Left</th><th>Right</th><th>Reason</th></tr></thead><tbody>{comparisons.map((comparison) => <tr key={`${comparison.name}:${comparison.leftView}:${comparison.rightView}`}><th scope="row">{comparison.name}</th><td><Status state={comparison.state} /></td><td>{comparison.leftMinorUnits === undefined ? `${label(comparison.leftView)} · Not retained` : `${label(comparison.leftView)} · ${minorUnits(comparison.leftMinorUnits, comparison.currency)}`}</td><td>{comparison.rightMinorUnits === undefined ? `${label(comparison.rightView)} · Not retained` : `${label(comparison.rightView)} · ${minorUnits(comparison.rightMinorUnits, comparison.currency)}`}</td><td>{comparison.reason ?? "None"}</td></tr>)}</tbody></table></div>}</section>;
}
function channelFact(fact: PitxSubmissionSourceFacts["completionChannel"]): string {
  return `${fact.value ? label(fact.value) : "Not retained"} · ${label(fact.state)} · ${fact.provenance}${fact.reason ? ` · ${fact.reason}` : ""}`;
}

function minorUnits(value: number, currency?: string): string {
  return `${value.toLocaleString()} minor units${currency ? ` (${currency})` : ""}`;
}

function SubmittedValues({ values }: { values: PitxSubmissionRow["submittedValues"] }) {
  return <section aria-labelledby="pitx-submitted-values-title">
    <h4 id="pitx-submitted-values-title">As-submitted PITX financial values</h4>
    {values.length === 0 ? <p>No as-submitted PITX financial values are retained.</p> : <div className="paymentTableScroll"><table className="paymentReportTable" aria-label="As-submitted PITX financial values">
      <thead><tr><th>Name</th><th>Amount</th><th>Mapping</th><th>Source total reference</th></tr></thead>
      <tbody>{values.map((value, index) => <tr key={`${value.name}:${value.sourceTotalId ?? index}`}>
        <th scope="row">{value.name}</th>
        <td>{formatPitxSubmissionAmount(value.amount, value.currency)}</td>
        <td>{value.mappingVersion ?? "Not retained"}</td>
        <td>{value.sourceTotalId ? <code>{value.sourceTotalId}</code> : "Not retained"}</td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}

function Evidence({ details }: { details?: PitxSubmissionEvidenceDetails }) {
  if (!details) return <section><h4>Evidence facts</h4><p>No typed evidence detail is available.</p></section>;
  return <section aria-labelledby="pitx-evidence-title"><h4 id="pitx-evidence-title">Evidence facts</h4><dl className="detailGrid">
    <dt>Submitted transaction</dt><dd>{details.submittedTransactionId ?? "Not retained"}</dd>
    <dt>Submitted timestamp</dt><dd>{details.submittedTimestamp ? `${details.submittedTimestamp.value} (${details.submittedTimestamp.basis})` : "Not retained"}</dd>
    <dt>Transaction checksum</dt><dd>{checksum(details.submittedChecksum)}</dd>
    <dt>Envelope checksum</dt><dd>{checksum(details.submittedEnvelopeChecksum)}</dd>
    <dt>Receipt status</dt><dd>{details.receipt?.statusCode ?? "Not retained"}</dd>
    <dt>Receipt reference</dt><dd>{details.receipt?.registrationReference ?? details.receipt?.evidenceReference ?? "Not retained"}</dd>
    <dt>Receipt transport</dt><dd>{transport(details.receipt)}</dd>
    <dt>Final status</dt><dd>{details.final?.statusCode ?? "Not retained"}</dd>
    <dt>Final reference</dt><dd>{details.final?.registrationReference ?? details.final?.evidenceReference ?? "Not retained"}</dd>
    <dt>Final validation</dt><dd>{providerValidation(details.final)}</dd>
    <dt>Final transport</dt><dd>{transport(details.final)}</dd>
    <dt>Final void evidence</dt><dd>{voidEvidence(details.final)}</dd>
  </dl></section>;
}

function checksum(value: PitxSubmissionEvidenceDetails["submittedChecksum"]): string {
  return value ? `${value.algorithm}: ${value.value} (${value.basis})` : "Not retained";
}

function transport(value: PitxSubmissionEvidenceDetails["final"]): string {
  if (!value || (value.httpStatus === undefined && value.success === undefined)) return "Not retained";
  return `HTTP ${value.httpStatus ?? "not retained"}; success ${value.success === undefined ? "not retained" : value.success ? "yes" : "no"}`;
}

function providerValidation(value: PitxSubmissionEvidenceDetails["final"]): string {
  if (!value) return "Not retained";
  const facts = [value.ruleVersion && `rule ${value.ruleVersion}`, value.validationStatus && `validation ${value.validationStatus}`, value.jobStatus && `job ${value.jobStatus}`].filter(Boolean);
  return facts.length ? facts.join("; ") : "Not retained";
}

function voidEvidence(value: PitxSubmissionEvidenceDetails["final"]): string {
  if (!value?.isVoidedPresent) return "Not present";
  return value.isVoided === undefined ? "Present but unreadable" : value.isVoided ? "Voided" : "Not voided";
}

function Status({ state }: { state: string }) { return <span className={`dashboardBadge pitxState-${state.toLowerCase()}`}>{label(state)}</span>; }
function ReportState({ title, message, tone = "neutral" }: { title: string; message: string; tone?: "neutral" | "warning" }) { return <section className={`stateMessage ${tone}`} role="status" aria-label={title}><h2>{title}</h2><p>{message}</p></section>; }
function ReportError({ error, onRetry }: { error: ManagementPlatformUiError; onRetry?: () => void }) { const presentation = errorPresentation(error); return <section className="dashboardError" role="alert" aria-label={presentation.title}><h2>{presentation.title}</h2><p>{presentation.message}</p>{error.correlationId && <p>Support reference: <code>{error.correlationId}</code></p>}{onRetry && <button type="button" className="secondaryButton" onClick={onRetry}>Retry report</button>}</section>; }
function errorPresentation(error: ManagementPlatformUiError): { title: string; message: string } {
  if (error.kind === "authentication-required") return { title: "Authentication required", message: "Your session ended. Sign in again to continue." };
  if (error.kind === "permission-denied" || error.kind === "not-found") return { title: "Report unavailable", message: "The selected Site or record is unavailable under your active role and scope assignments." };
  if (error.code === "PITX_SUBMISSION_REPORT_DISABLED") return { title: "Report disabled", message: "PITX submission reporting is not enabled in this environment." };
  if (error.kind === "integration-unavailable" || error.kind === "timeout") return { title: "Report source unavailable", message: "The bounded PITX report source is temporarily unavailable. No control action was performed." };
  if (error.kind === "validation") return { title: "Invalid report request", message: error.message };
  if (error.kind === "malformed-response") return { title: "Report could not be validated", message: "The response did not match the expected read-only PITX report contract." };
  return { title: "Report request failed", message: "The PITX submission report could not be loaded safely." };
}

interface FilterDraft { fromBusinessDate: string; throughBusinessDate: string; invoiceNumber: string; terminalId: string; state: "" | PitxSubmissionFilters["state"]; search: string; }
const emptyDraft: FilterDraft = { fromBusinessDate: "", throughBusinessDate: "", invoiceNumber: "", terminalId: "", state: "", search: "" };
function clean(value: string): string | undefined { return value.trim() || undefined; }
function label(value: string): string { return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function short(value: string): string { return value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value; }
function number(value?: number): string { return value === undefined ? "Not retained" : value.toLocaleString(); }
function formatUtc(value: string): string { return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" }).format(new Date(value)) + " UTC"; }
export function formatPitxSubmissionAmount(value: string, currency: string): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match) return `${currency} ${value}`;
  const integral = match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fractional = (match[3] ?? "").padEnd(2, "0");
  return `${currency} ${match[1]}${integral}.${fractional}`;
}
function formatAmount(value: string, currency: string): string { return formatPitxSubmissionAmount(value, currency); }
function asUiError(value: unknown): ManagementPlatformUiError { return value && typeof value === "object" && "kind" in value ? value as ManagementPlatformUiError : { kind: "unknown", code: "PITX_SUBMISSION_REPORT_UNEXPECTED_FAILURE", message: "The report failed safely.", retryable: false, mutationUncertain: false }; }
