import { createUiError } from "./apiClient";
import type { CentralPmsApiClient, ManagementPlatformUiError } from "./types";

export const pitxSubmissionReportRoute = "/management-platform/reports/pitx-submissions";
export const pitxSubmissionReportApiRoute = "/v1/management-platform/reports/pitx-submissions";
export const pitxSubmissionReportContractVersion = "management-platform-pitx-submission-report:v1";
export const pitxSubmissionReportId = "pitx-submissions";

export const pitxSubmissionPrimaryStates = [
  "Pending", "Ready", "Submitting", "Acknowledged", "AwaitingFinalStatus", "RetryPending",
  "Accepted", "Rejected", "Unknown", "Held", "Excluded"
] as const;

export type PitxSubmissionPrimaryState = typeof pitxSubmissionPrimaryStates[number];

export interface PitxSubmissionSite {
  siteId: string;
  displayName: string;
  siteGroupId: string;
  siteGroupDisplayName: string;
}

export interface PitxSubmissionFilters {
  fromBusinessDate?: string;
  throughBusinessDate?: string;
  invoiceNumber?: string;
  terminalId?: string;
  state?: PitxSubmissionPrimaryState;
  search?: string;
}

export interface PitxSubmissionListRequest extends PitxSubmissionFilters {
  siteReference: string;
  page: number;
  pageSize: number;
}

export interface PitxSubmissionMonitoring {
  availability: string;
  processState?: string;
  observedAtUtc?: string;
  stale: boolean;
  sourceState?: string;
  outboundState?: string;
}

export interface PitxSubmissionCoverage {
  streamId: string;
  sourceInstanceId: string;
  sitePosServerId: string;
  fiscalIdentityId: string;
  currency: string;
  acquiredSequence?: number;
  highWater?: number;
  completedThrough?: number;
  observedAtUtc?: string;
  state: string;
  stale: boolean;
  retainedContiguous: boolean;
  currentBoundedCoverage: boolean;
  limitation: string;
}

export interface PitxSubmissionAmount {
  name: string;
  amount: string;
  currency: string;
  minorUnitScale: number;
  amountMinorUnits: number;
  mappingVersion?: string;
  sourceTotalId?: string;
}

export type PitxSubmissionFactState = "Available" | "Missing" | "Conflict";
export type PitxSubmissionComparisonState = "Match" | "Missing" | "Conflict" | "NotComparable";
export type PitxSubmissionFinancialView = "CanonicalSource" | "IssuedInvoice" | "AsSubmitted";

export interface PitxSubmissionSourceAmount {
  name: string;
  amountMinorUnits: number;
  currency: string;
}

export interface PitxSubmissionChannelFact {
  value?: string;
  state: PitxSubmissionFactState;
  provenance: string;
  reason?: string;
}

export interface PitxSubmissionSourceScope {
  sourceInstanceId: string;
  sitePosServerId: string;
  fiscalIdentityId: string;
  currencyCode: string;
}

export interface PitxSubmissionSourceBinding {
  storeId: string;
  eventId: string;
  deliveryId?: string;
  streamId: string;
  sourceSequence: number;
  documentId: string;
  source: PitxSubmissionSourceScope;
  normalizationFingerprint: string;
}

export interface PitxSubmissionTaxFact {
  typeId: string;
  classificationId: string;
  classification?: string;
  rate?: number;
  basisMinorUnits: number;
  amountMinorUnits: number;
  currency: string;
}

export interface PitxSubmissionTotalFact {
  typeId: string;
  typeKey?: string;
  amountMinorUnits: number;
  currency: string;
}

export interface PitxSubmissionCanonicalFinancial {
  amounts: PitxSubmissionSourceAmount[];
  taxes: PitxSubmissionTaxFact[];
  totals: PitxSubmissionTotalFact[];
  entitlementType?: string;
  benefitClassification?: string;
  vatTreatment?: string;
  unavailableReason?: string;
}

export interface PitxSubmissionIssuedInvoice {
  invoiceNumber: string;
  businessDate?: string;
  issuedAtUtc?: string;
  timestampProvenance: string;
  amounts: PitxSubmissionSourceAmount[];
  evidenceReference: string;
  evidenceSha256: string;
}

export interface PitxSubmissionSourceEvidence {
  binding: PitxSubmissionSourceBinding;
  recordedAtUtc: string;
  evidenceReference: string;
  evidenceSha256: string;
  completionChannel?: PitxSubmissionChannelFact;
  requestOrigin?: PitxSubmissionChannelFact;
  issuedInvoice?: PitxSubmissionIssuedInvoice;
}

export interface PitxSubmissionSourceFacts {
  binding?: PitxSubmissionSourceBinding;
  canonicalFinancial?: PitxSubmissionCanonicalFinancial;
  completionChannel: PitxSubmissionChannelFact;
  requestOrigin: PitxSubmissionChannelFact;
  legacyStatutorySourcePaymentChannel?: string;
  supplementState: PitxSubmissionFactState;
  supplementReason?: string;
  supplement?: PitxSubmissionSourceEvidence;
}

export interface PitxSubmissionFinancialComparison {
  name: string;
  state: PitxSubmissionComparisonState;
  leftView: PitxSubmissionFinancialView;
  rightView: PitxSubmissionFinancialView;
  leftMinorUnits?: number;
  rightMinorUnits?: number;
  currency?: string;
  reason?: string;
}

export interface PitxSubmissionRow {
  eventId: string;
  deliveryId?: string;
  streamId: string;
  sourceSequence: number;
  operation: string;
  sourceEventReference?: string;
  documentId?: string;
  invoiceNumber?: string;
  businessDate?: string;
  fiscalNumberAssignedAtUtc?: string;
  sourceEffectiveAtUtc?: string;
  invoiceTimestampProvenance: string;
  terminalId?: string;
  currency: string;
  sourcePaymentChannel?: string;
  sourcePayable?: PitxSubmissionAmount;
  sourcePayableUnavailableReason?: string;
  submittedValues: PitxSubmissionAmount[];
  state: PitxSubmissionPrimaryState;
  ledgerState?: string;
  acquisitionState: string;
  sourceEligibility: string;
  hasReceipt: boolean;
  receiptReference?: string;
  hasFinalAcceptance: boolean;
  finalEvidenceReference?: string;
  evidenceUnavailableReason?: string;
  submissionAttempts: number;
  observationAttempts: number;
  lastSubmittedAtUtc?: string;
  acknowledgedAtUtc?: string;
  lastObservedAtUtc?: string;
  acceptedAtUtc?: string;
  blockers: string[];
  exceptions: string[];
  sourceFacts?: PitxSubmissionSourceFacts;
  financialComparisons: PitxSubmissionFinancialComparison[];
}

export interface PitxSubmissionAttempt {
  attemptId: string;
  deliveryId: string;
  operation: string;
  ordinal: number;
  correlationId: string;
  startedAtUtc: string;
  completedAtUtc?: string;
  outcome: string;
  acknowledgmentReference?: string;
  externalStatus?: string;
  safeError?: string;
}

export interface PitxSubmissionControl {
  changeId: string;
  kind: string;
  configurationRevision: string;
  atUtc: string;
  reason: string;
  approvalReference: string;
  applicability: string;
  priorState?: string;
  proposedState?: string;
  evidenceReference?: string;
}

export interface PitxSubmissionProviderFacts {
  transactionId?: string;
  statusCode?: string;
  registrationReference?: string;
  businessDate?: string;
  amount?: PitxSubmissionAmount;
  observedAtUtc?: string;
  evidenceReference: string;
  ruleVersion?: string;
  validationStatus?: string;
  jobStatus?: string;
  isVoided?: boolean;
  isVoidedPresent: boolean;
  httpStatus?: number;
  success?: boolean;
}

export interface PitxSubmissionChecksum {
  algorithm: string;
  value: string;
  basis: string;
}

export interface PitxSubmissionEvidenceDetails {
  submittedTransactionId?: string;
  submittedTimestamp?: { value: string; basis: string; timeZone?: string };
  submittedChecksum?: PitxSubmissionChecksum;
  receipt?: PitxSubmissionProviderFacts;
  final?: PitxSubmissionProviderFacts;
  submittedEnvelopeChecksum?: PitxSubmissionChecksum;
}

export interface PitxSubmissionHistory {
  eventId: string;
  deliveryId?: string;
  offset: number;
  limit: number;
  hasMoreAttempts: boolean;
  hasMoreControls: boolean;
  attempts: PitxSubmissionAttempt[];
  controls: PitxSubmissionControl[];
  evidenceDetails?: PitxSubmissionEvidenceDetails;
  sourceFacts?: PitxSubmissionSourceFacts;
  financialComparisons: PitxSubmissionFinancialComparison[];
}

export interface PitxSubmissionReport {
  contractVersion: typeof pitxSubmissionReportContractVersion;
  reportId: typeof pitxSubmissionReportId;
  environment: string;
  site: PitxSubmissionSite;
  requestedFilters: PitxSubmissionFilters;
  generatedAtUtc: string;
  cutoffUtc: string;
  monitoring: PitxSubmissionMonitoring;
  coverage: PitxSubmissionCoverage[];
  summary: {
    totalMatchingRecords: number;
    primaryStates: Record<PitxSubmissionPrimaryState, number>;
    recordsWithReceipt: number;
    recordsWithFinalAcceptance: number;
  };
  page: number;
  pageSize: number;
  hasMore: boolean;
  rows: PitxSubmissionRow[];
  history?: PitxSubmissionHistory;
  limitation: string;
  correlationId: string;
}

export interface PitxSubmissionReportingClient {
  listSites(signal?: AbortSignal): Promise<PitxSubmissionSite[]>;
  list(request: PitxSubmissionListRequest, signal?: AbortSignal): Promise<PitxSubmissionReport>;
  detail(siteReference: string, deliveryId: string, historyOffset?: number, historyLimit?: number, signal?: AbortSignal): Promise<PitxSubmissionReport>;
}

export function createPitxSubmissionReportingClient(apiClient: CentralPmsApiClient): PitxSubmissionReportingClient {
  return {
    listSites: async (signal) => {
      const value = await apiClient.request<unknown>(`${pitxSubmissionReportApiRoute}/sites`, { method: "GET", signal, requireJsonContentType: true });
      const record = object(value, "sites response");
      if (record.contractVersion !== pitxSubmissionReportContractVersion) throw malformed("PITX_SUBMISSION_REPORT_CONTRACT_VERSION_UNSUPPORTED", "The PITX report contract version is not supported.");
      uuid(record.correlationId, "correlationId");
      const sites = array(record.sites, "sites").map(parseSite);
      if (new Set(sites.map((site) => site.siteId.toLowerCase())).size !== sites.length) throw malformed("PITX_SUBMISSION_REPORT_DUPLICATE_SITE", "The PITX report returned duplicate Sites.");
      return sites;
    },
    list: async (request, signal) => {
      const normalized = validateListRequest(request);
      const value = await apiClient.request<unknown>(listPath(normalized), { method: "GET", signal, requireJsonContentType: true });
      const report = parsePitxSubmissionReport(value);
      assertListBinding(report, normalized);
      return report;
    },
    detail: async (siteReference, deliveryId, historyOffset = 0, historyLimit = 100, signal) => {
      if (!isUuid(siteReference) || !isUuid(deliveryId)) throw validation("PITX_SUBMISSION_REPORT_DETAIL_REFERENCE_INVALID", "An authorized Site and valid delivery reference are required.");
      if (!isIntegerInRange(historyOffset, 0, 1000000) || !isIntegerInRange(historyLimit, 1, 200)) throw validation("PITX_SUBMISSION_REPORT_HISTORY_RANGE_INVALID", "The requested history range is invalid.");
      const query = new URLSearchParams({ siteReference, historyOffset: String(historyOffset), historyLimit: String(historyLimit) });
      const value = await apiClient.request<unknown>(`${pitxSubmissionReportApiRoute}/${encodeURIComponent(deliveryId)}?${query.toString()}`, { method: "GET", signal, requireJsonContentType: true });
      const report = parsePitxSubmissionReport(value);
      if (report.site.siteId.toLowerCase() !== siteReference.toLowerCase() || report.history?.deliveryId?.toLowerCase() !== deliveryId.toLowerCase() || report.rows.length !== 1 || report.rows[0].deliveryId?.toLowerCase() !== deliveryId.toLowerCase()) {
        throw malformed("PITX_SUBMISSION_REPORT_DETAIL_RESPONSE_MISMATCH", "The PITX report detail does not match the requested Site and delivery.");
      }
      return report;
    }
  };
}

export function listPath(request: PitxSubmissionListRequest): string {
  const normalized = validateListRequest(request);
  const query = new URLSearchParams({ siteReference: normalized.siteReference, page: String(normalized.page), pageSize: String(normalized.pageSize) });
  add(query, "fromBusinessDate", normalized.fromBusinessDate);
  add(query, "throughBusinessDate", normalized.throughBusinessDate);
  add(query, "invoiceNumber", normalized.invoiceNumber);
  add(query, "terminalId", normalized.terminalId);
  add(query, "status", normalized.state);
  add(query, "search", normalized.search);
  return `${pitxSubmissionReportApiRoute}?${query.toString()}`;
}

export function parsePitxSubmissionReport(value: unknown): PitxSubmissionReport {
  const record = object(value, "report");
  if (record.contractVersion !== pitxSubmissionReportContractVersion) throw malformed("PITX_SUBMISSION_REPORT_CONTRACT_VERSION_UNSUPPORTED", "The PITX report contract version is not supported.");
  if (record.reportId !== pitxSubmissionReportId) throw malformed("PITX_SUBMISSION_REPORT_ID_UNSUPPORTED", "The PITX report identifier is not supported.");
  const requested = object(record.requestedFilters, "requestedFilters");
  const monitoring = object(record.monitoring, "monitoring");
  const summary = object(record.summary, "summary");
  const primary = object(summary.primaryStates, "summary.primaryStates");
  const primaryStates = Object.fromEntries(pitxSubmissionPrimaryStates.map((state) => [state, count(primary[state], `primaryStates.${state}`)])) as Record<PitxSubmissionPrimaryState, number>;
  if (Object.values(primaryStates).reduce((sum, value) => sum + value, 0) !== count(summary.totalMatchingRecords, "summary.totalMatchingRecords")) {
    throw malformed("PITX_SUBMISSION_REPORT_PRIMARY_TOTAL_MISMATCH", "The PITX primary-state totals do not reconcile.");
  }
  const report: PitxSubmissionReport = {
    contractVersion: pitxSubmissionReportContractVersion,
    reportId: pitxSubmissionReportId,
    environment: text(record.environment, "environment"),
    site: parseSite(record.site),
    requestedFilters: {
      fromBusinessDate: optionalDate(requested.fromBusinessDate, "requestedFilters.fromBusinessDate"),
      throughBusinessDate: optionalDate(requested.throughBusinessDate, "requestedFilters.throughBusinessDate"),
      invoiceNumber: optionalText(requested.invoiceNumber, "requestedFilters.invoiceNumber"),
      terminalId: optionalUuid(requested.terminalId, "requestedFilters.terminalId"),
      state: optionalState(requested.state),
      search: optionalText(requested.search, "requestedFilters.search")
    },
    generatedAtUtc: timestamp(record.generatedAtUtc, "generatedAtUtc"),
    cutoffUtc: timestamp(record.cutoffUtc, "cutoffUtc"),
    monitoring: {
      availability: text(monitoring.availability, "monitoring.availability"),
      processState: optionalText(monitoring.processState, "monitoring.processState"),
      observedAtUtc: optionalTimestamp(monitoring.observedAtUtc, "monitoring.observedAtUtc"),
      stale: boolean(monitoring.stale, "monitoring.stale"),
      sourceState: optionalText(monitoring.sourceState, "monitoring.sourceState"),
      outboundState: optionalText(monitoring.outboundState, "monitoring.outboundState")
    },
    coverage: array(record.coverage, "coverage").map(parseCoverage),
    summary: {
      totalMatchingRecords: count(summary.totalMatchingRecords, "summary.totalMatchingRecords"),
      primaryStates,
      recordsWithReceipt: count(summary.recordsWithReceipt, "summary.recordsWithReceipt"),
      recordsWithFinalAcceptance: count(summary.recordsWithFinalAcceptance, "summary.recordsWithFinalAcceptance")
    },
    page: countAtLeastOne(record.page, "page"),
    pageSize: countAtLeastOne(record.pageSize, "pageSize"),
    hasMore: boolean(record.hasMore, "hasMore"),
    rows: array(record.rows, "rows").map(parseRow),
    history: record.history === null || record.history === undefined ? undefined : parseHistory(record.history),
    limitation: text(record.limitation, "limitation"),
    correlationId: uuid(record.correlationId, "correlationId")
  };
  if (report.rows.length > report.pageSize) throw malformed("PITX_SUBMISSION_REPORT_PAGE_SIZE_EXCEEDED", "The PITX report returned more rows than requested.");
  if (report.summary.recordsWithReceipt > report.summary.totalMatchingRecords || report.summary.recordsWithFinalAcceptance > report.summary.totalMatchingRecords) throw malformed("PITX_SUBMISSION_REPORT_MILESTONE_TOTAL_INVALID", "The PITX report milestone totals are invalid.");
  return report;
}

function validateListRequest(request: PitxSubmissionListRequest): PitxSubmissionListRequest {
  if (!isUuid(request.siteReference)) throw validation("PITX_SUBMISSION_REPORT_SITE_REQUIRED", "Select an authorized Site.");
  if (!isIntegerInRange(request.page, 1, 1000000) || !isIntegerInRange(request.pageSize, 1, 100)) throw validation("PITX_SUBMISSION_REPORT_PAGE_INVALID", "The requested report page is invalid.");
  if (request.fromBusinessDate && !isDate(request.fromBusinessDate)) throw validation("PITX_SUBMISSION_REPORT_FROM_DATE_INVALID", "Enter a valid starting business date.");
  if (request.throughBusinessDate && !isDate(request.throughBusinessDate)) throw validation("PITX_SUBMISSION_REPORT_THROUGH_DATE_INVALID", "Enter a valid ending business date.");
  if (request.fromBusinessDate && request.throughBusinessDate && request.fromBusinessDate > request.throughBusinessDate) throw validation("PITX_SUBMISSION_REPORT_DATE_RANGE_INVALID", "The ending business date cannot precede the starting date.");
  if (request.invoiceNumber && (request.invoiceNumber.length > 200 || !request.invoiceNumber.trim())) throw validation("PITX_SUBMISSION_REPORT_INVOICE_INVALID", "The invoice filter is invalid.");
  if (request.terminalId && !isUuid(request.terminalId)) throw validation("PITX_SUBMISSION_REPORT_TERMINAL_INVALID", "The terminal reference is invalid.");
  if (request.state && !pitxSubmissionPrimaryStates.includes(request.state)) throw validation("PITX_SUBMISSION_REPORT_STATE_INVALID", "The submission state is invalid.");
  if (request.search && (request.search.length > 80 || !request.search.trim())) throw validation("PITX_SUBMISSION_REPORT_SEARCH_INVALID", "The search value must contain 1 to 80 characters.");
  return { ...request, invoiceNumber: request.invoiceNumber?.trim(), search: request.search?.trim() };
}

function assertListBinding(report: PitxSubmissionReport, request: PitxSubmissionListRequest): void {
  if (report.site.siteId.toLowerCase() !== request.siteReference.toLowerCase() || report.page !== request.page || report.pageSize !== request.pageSize) {
    throw malformed("PITX_SUBMISSION_REPORT_RESPONSE_SCOPE_MISMATCH", "The PITX report does not match the requested Site or page.");
  }
  const expected: PitxSubmissionFilters = { fromBusinessDate: request.fromBusinessDate, throughBusinessDate: request.throughBusinessDate, invoiceNumber: request.invoiceNumber, terminalId: request.terminalId, state: request.state, search: request.search };
  for (const key of Object.keys(expected) as Array<keyof PitxSubmissionFilters>) {
    if ((report.requestedFilters[key] ?? undefined)?.toLowerCase() !== (expected[key] ?? undefined)?.toLowerCase()) throw malformed("PITX_SUBMISSION_REPORT_RESPONSE_FILTER_MISMATCH", "The PITX report does not match the requested filters.");
  }
}

function parseSite(value: unknown, index?: number): PitxSubmissionSite {
  const site = object(value, index === undefined ? "site" : `sites[${index}]`);
  return { siteId: uuid(site.siteId, "siteId"), displayName: text(site.displayName, "displayName"), siteGroupId: uuid(site.siteGroupId, "siteGroupId"), siteGroupDisplayName: text(site.siteGroupDisplayName, "siteGroupDisplayName") };
}

function parseCoverage(value: unknown, index: number): PitxSubmissionCoverage {
  const row = object(value, `coverage[${index}]`);
  return {
    streamId: uuid(row.streamId, "coverage.streamId"), sourceInstanceId: uuid(row.sourceInstanceId, "coverage.sourceInstanceId"), sitePosServerId: uuid(row.sitePosServerId, "coverage.sitePosServerId"), fiscalIdentityId: uuid(row.fiscalIdentityId, "coverage.fiscalIdentityId"),
    currency: currency(row.currency), acquiredSequence: optionalCount(row.acquiredSequence, "coverage.acquiredSequence"), highWater: optionalCount(row.highWater, "coverage.highWater"), completedThrough: optionalCount(row.completedThrough, "coverage.completedThrough"), observedAtUtc: optionalTimestamp(row.observedAtUtc, "coverage.observedAtUtc"),
    state: text(row.state, "coverage.state"), stale: boolean(row.stale, "coverage.stale"), retainedContiguous: boolean(row.retainedContiguous, "coverage.retainedContiguous"), currentBoundedCoverage: boolean(row.currentBoundedCoverage, "coverage.currentBoundedCoverage"), limitation: text(row.limitation, "coverage.limitation")
  };
}

function parseRow(value: unknown, index: number): PitxSubmissionRow {
  const row = object(value, `rows[${index}]`);
  return {
    eventId: uuid(row.eventId, "row.eventId"), deliveryId: optionalUuid(row.deliveryId, "row.deliveryId"), streamId: uuid(row.streamId, "row.streamId"), sourceSequence: count(row.sourceSequence, "row.sourceSequence"), operation: text(row.operation, "row.operation"), sourceEventReference: optionalText(row.sourceEventReference, "row.sourceEventReference"), documentId: optionalUuid(row.documentId, "row.documentId"), invoiceNumber: optionalText(row.invoiceNumber, "row.invoiceNumber"), businessDate: optionalDate(row.businessDate, "row.businessDate"), fiscalNumberAssignedAtUtc: optionalTimestamp(row.fiscalNumberAssignedAtUtc, "row.fiscalNumberAssignedAtUtc"), sourceEffectiveAtUtc: optionalTimestamp(row.sourceEffectiveAtUtc, "row.sourceEffectiveAtUtc"), invoiceTimestampProvenance: text(row.invoiceTimestampProvenance, "row.invoiceTimestampProvenance"), terminalId: optionalUuid(row.terminalId, "row.terminalId"), currency: currency(row.currency), sourcePaymentChannel: optionalText(row.sourcePaymentChannel, "row.sourcePaymentChannel"), sourcePayable: row.sourcePayable === null || row.sourcePayable === undefined ? undefined : parseAmount(row.sourcePayable), sourcePayableUnavailableReason: optionalText(row.sourcePayableUnavailableReason, "row.sourcePayableUnavailableReason"), submittedValues: array(row.submittedValues, "row.submittedValues").map(parseAmount), state: state(row.state), ledgerState: optionalText(row.ledgerState, "row.ledgerState"), acquisitionState: text(row.acquisitionState, "row.acquisitionState"), sourceEligibility: text(row.sourceEligibility, "row.sourceEligibility"), hasReceipt: boolean(row.hasReceipt, "row.hasReceipt"), receiptReference: optionalText(row.receiptReference, "row.receiptReference"), hasFinalAcceptance: boolean(row.hasFinalAcceptance, "row.hasFinalAcceptance"), finalEvidenceReference: optionalText(row.finalEvidenceReference, "row.finalEvidenceReference"), evidenceUnavailableReason: optionalText(row.evidenceUnavailableReason, "row.evidenceUnavailableReason"), submissionAttempts: count(row.submissionAttempts, "row.submissionAttempts"), observationAttempts: count(row.observationAttempts, "row.observationAttempts"), lastSubmittedAtUtc: optionalTimestamp(row.lastSubmittedAtUtc, "row.lastSubmittedAtUtc"), acknowledgedAtUtc: optionalTimestamp(row.acknowledgedAtUtc, "row.acknowledgedAtUtc"), lastObservedAtUtc: optionalTimestamp(row.lastObservedAtUtc, "row.lastObservedAtUtc"), acceptedAtUtc: optionalTimestamp(row.acceptedAtUtc, "row.acceptedAtUtc"), blockers: stringArray(row.blockers, "row.blockers"), exceptions: stringArray(row.exceptions, "row.exceptions"), sourceFacts: optionalSourceFacts(row.sourceFacts, "row.sourceFacts"), financialComparisons: parseFinancialComparisons(row.financialComparisons, "row.financialComparisons")
  };
}

function parseHistory(value: unknown): PitxSubmissionHistory {
  const row = object(value, "history");
  return {
    eventId: uuid(row.eventId, "history.eventId"), deliveryId: optionalUuid(row.deliveryId, "history.deliveryId"), offset: count(row.offset, "history.offset"), limit: countAtLeastOne(row.limit, "history.limit"), hasMoreAttempts: boolean(row.hasMoreAttempts, "history.hasMoreAttempts"), hasMoreControls: boolean(row.hasMoreControls, "history.hasMoreControls"),
    attempts: array(row.attempts, "history.attempts").map((value, index) => { const item = object(value, `attempts[${index}]`); return { attemptId: text(item.attemptId, "attemptId"), deliveryId: text(item.deliveryId, "deliveryId"), operation: text(item.operation, "operation"), ordinal: count(item.ordinal, "ordinal"), correlationId: text(item.correlationId, "correlationId"), startedAtUtc: timestamp(item.startedAtUtc, "startedAtUtc"), completedAtUtc: optionalTimestamp(item.completedAtUtc, "completedAtUtc"), outcome: text(item.outcome, "outcome"), acknowledgmentReference: optionalText(item.acknowledgmentReference, "acknowledgmentReference"), externalStatus: optionalText(item.externalStatus, "externalStatus"), safeError: optionalText(item.safeError, "safeError") }; }),
    controls: array(row.controls, "history.controls").map((value, index) => { const item = object(value, `controls[${index}]`); return { changeId: text(item.changeId, "changeId"), kind: text(item.kind, "kind"), configurationRevision: text(item.configurationRevision, "configurationRevision"), atUtc: timestamp(item.atUtc, "atUtc"), reason: text(item.reason, "reason"), approvalReference: text(item.approvalReference, "approvalReference"), applicability: text(item.applicability, "applicability"), priorState: optionalText(item.priorState, "priorState"), proposedState: optionalText(item.proposedState, "proposedState"), evidenceReference: optionalText(item.evidenceReference, "evidenceReference") }; }),
    evidenceDetails: row.evidenceDetails === null || row.evidenceDetails === undefined ? undefined : parseEvidence(row.evidenceDetails),
    sourceFacts: optionalSourceFacts(row.sourceFacts, "history.sourceFacts"),
    financialComparisons: parseFinancialComparisons(row.financialComparisons, "history.financialComparisons")
  };
}

function optionalSourceFacts(value: unknown, field: string): PitxSubmissionSourceFacts | undefined {
  if (value === null || value === undefined) return undefined;
  const row = object(value, field);
  return {
    binding: row.binding === null || row.binding === undefined ? undefined : parseSourceBinding(row.binding, `${field}.binding`),
    canonicalFinancial: row.canonicalFinancial === null || row.canonicalFinancial === undefined ? undefined : parseCanonicalFinancial(row.canonicalFinancial, `${field}.canonicalFinancial`),
    completionChannel: parseChannelFact(row.completionChannel, `${field}.completionChannel`),
    requestOrigin: parseChannelFact(row.requestOrigin, `${field}.requestOrigin`),
    legacyStatutorySourcePaymentChannel: optionalText(row.legacyStatutorySourcePaymentChannel, `${field}.legacyStatutorySourcePaymentChannel`),
    supplementState: factState(row.supplementState, `${field}.supplementState`),
    supplementReason: optionalText(row.supplementReason, `${field}.supplementReason`),
    supplement: row.supplement === null || row.supplement === undefined ? undefined : parseSourceEvidence(row.supplement, `${field}.supplement`)
  };
}

function parseChannelFact(value: unknown, field: string): PitxSubmissionChannelFact {
  const row = object(value, field);
  return { value: optionalText(row.value, `${field}.value`), state: factState(row.state, `${field}.state`), provenance: text(row.provenance, `${field}.provenance`), reason: optionalText(row.reason, `${field}.reason`) };
}

function parseSourceBinding(value: unknown, field: string): PitxSubmissionSourceBinding {
  const row = object(value, field);
  const source = object(row.source, `${field}.source`);
  return {
    storeId: text(row.storeId, `${field}.storeId`), eventId: uuid(row.eventId, `${field}.eventId`), deliveryId: optionalUuid(row.deliveryId, `${field}.deliveryId`), streamId: uuid(row.streamId, `${field}.streamId`), sourceSequence: count(row.sourceSequence, `${field}.sourceSequence`), documentId: uuid(row.documentId, `${field}.documentId`), normalizationFingerprint: text(row.normalizationFingerprint, `${field}.normalizationFingerprint`),
    source: { sourceInstanceId: uuid(source.sourceInstanceId, `${field}.source.sourceInstanceId`), sitePosServerId: uuid(source.sitePosServerId, `${field}.source.sitePosServerId`), fiscalIdentityId: uuid(source.fiscalIdentityId, `${field}.source.fiscalIdentityId`), currencyCode: currency(source.currencyCode) }
  };
}

function parseSourceAmount(value: unknown, field: string): PitxSubmissionSourceAmount {
  const row = object(value, field);
  return { name: text(row.name, `${field}.name`), amountMinorUnits: integer(row.amountMinorUnits, `${field}.amountMinorUnits`), currency: currency(row.currency) };
}

function parseCanonicalFinancial(value: unknown, field: string): PitxSubmissionCanonicalFinancial {
  const row = object(value, field);
  return {
    amounts: array(row.amounts, `${field}.amounts`).map((item, index) => parseSourceAmount(item, `${field}.amounts[${index}]`)),
    taxes: array(row.taxes, `${field}.taxes`).map((item, index) => { const tax = object(item, `${field}.taxes[${index}]`); return { typeId: uuid(tax.typeId, `${field}.taxes.typeId`), classificationId: uuid(tax.classificationId, `${field}.taxes.classificationId`), classification: optionalText(tax.classification, `${field}.taxes.classification`), rate: optionalNumber(tax.rate, `${field}.taxes.rate`), basisMinorUnits: integer(tax.basisMinorUnits, `${field}.taxes.basisMinorUnits`), amountMinorUnits: integer(tax.amountMinorUnits, `${field}.taxes.amountMinorUnits`), currency: currency(tax.currency) }; }),
    totals: array(row.totals, `${field}.totals`).map((item, index) => { const total = object(item, `${field}.totals[${index}]`); return { typeId: uuid(total.typeId, `${field}.totals.typeId`), typeKey: optionalText(total.typeKey, `${field}.totals.typeKey`), amountMinorUnits: integer(total.amountMinorUnits, `${field}.totals.amountMinorUnits`), currency: currency(total.currency) }; }),
    entitlementType: optionalText(row.entitlementType, `${field}.entitlementType`), benefitClassification: optionalText(row.benefitClassification, `${field}.benefitClassification`), vatTreatment: optionalText(row.vatTreatment, `${field}.vatTreatment`), unavailableReason: optionalText(row.unavailableReason, `${field}.unavailableReason`)
  };
}

function parseSourceEvidence(value: unknown, field: string): PitxSubmissionSourceEvidence {
  const row = object(value, field);
  const invoice = row.issuedInvoice === null || row.issuedInvoice === undefined ? undefined : object(row.issuedInvoice, `${field}.issuedInvoice`);
  return {
    binding: parseSourceBinding(row.binding, `${field}.binding`), recordedAtUtc: timestamp(row.recordedAtUtc, `${field}.recordedAtUtc`), evidenceReference: text(row.evidenceReference, `${field}.evidenceReference`), evidenceSha256: text(row.evidenceSha256, `${field}.evidenceSha256`),
    completionChannel: row.completionChannel === null || row.completionChannel === undefined ? undefined : parseChannelFact(row.completionChannel, `${field}.completionChannel`), requestOrigin: row.requestOrigin === null || row.requestOrigin === undefined ? undefined : parseChannelFact(row.requestOrigin, `${field}.requestOrigin`),
    issuedInvoice: invoice ? { invoiceNumber: text(invoice.invoiceNumber, `${field}.issuedInvoice.invoiceNumber`), businessDate: optionalDate(invoice.businessDate, `${field}.issuedInvoice.businessDate`), issuedAtUtc: optionalTimestamp(invoice.issuedAtUtc, `${field}.issuedInvoice.issuedAtUtc`), timestampProvenance: text(invoice.timestampProvenance, `${field}.issuedInvoice.timestampProvenance`), amounts: array(invoice.amounts, `${field}.issuedInvoice.amounts`).map((item, index) => parseSourceAmount(item, `${field}.issuedInvoice.amounts[${index}]`)), evidenceReference: text(invoice.evidenceReference, `${field}.issuedInvoice.evidenceReference`), evidenceSha256: text(invoice.evidenceSha256, `${field}.issuedInvoice.evidenceSha256`) } : undefined
  };
}

function parseFinancialComparisons(value: unknown, field: string): PitxSubmissionFinancialComparison[] {
  if (value === null || value === undefined) return [];
  return array(value, field).map((item, index) => { const row = object(item, `${field}[${index}]`); return { name: text(row.name, `${field}.name`), state: comparisonState(row.state, `${field}.state`), leftView: financialView(row.leftView, `${field}.leftView`), rightView: financialView(row.rightView, `${field}.rightView`), leftMinorUnits: optionalInteger(row.leftMinorUnits, `${field}.leftMinorUnits`), rightMinorUnits: optionalInteger(row.rightMinorUnits, `${field}.rightMinorUnits`), currency: row.currency === null || row.currency === undefined ? undefined : currency(row.currency), reason: optionalText(row.reason, `${field}.reason`) }; });
}

function parseEvidence(value: unknown): PitxSubmissionEvidenceDetails {
  const row = object(value, "evidenceDetails");
  const parseProvider = (value: unknown, name: string): PitxSubmissionProviderFacts | undefined => {
    if (value === null || value === undefined) return undefined;
    const item = object(value, name);
    return { transactionId: optionalText(item.transactionId, `${name}.transactionId`), statusCode: optionalText(item.statusCode, `${name}.statusCode`), registrationReference: optionalText(item.registrationReference, `${name}.registrationReference`), businessDate: optionalDate(item.businessDate, `${name}.businessDate`), amount: item.amount === null || item.amount === undefined ? undefined : parseAmount(item.amount), observedAtUtc: optionalTimestamp(item.observedAtUtc, `${name}.observedAtUtc`), evidenceReference: text(item.evidenceReference, `${name}.evidenceReference`), ruleVersion: optionalText(item.ruleVersion, `${name}.ruleVersion`), validationStatus: optionalText(item.validationStatus, `${name}.validationStatus`), jobStatus: optionalText(item.jobStatus, `${name}.jobStatus`), isVoided: optionalBoolean(item.isVoided, `${name}.isVoided`), isVoidedPresent: boolean(item.isVoidedPresent, `${name}.isVoidedPresent`), httpStatus: optionalCount(item.httpStatus, `${name}.httpStatus`), success: optionalBoolean(item.success, `${name}.success`) };
  };
  const submittedTimestamp = row.submittedTimestamp === null || row.submittedTimestamp === undefined ? undefined : object(row.submittedTimestamp, "submittedTimestamp");
  const submittedChecksum = row.submittedChecksum === null || row.submittedChecksum === undefined ? undefined : object(row.submittedChecksum, "submittedChecksum");
  const submittedEnvelopeChecksum = row.submittedEnvelopeChecksum === null || row.submittedEnvelopeChecksum === undefined ? undefined : object(row.submittedEnvelopeChecksum, "submittedEnvelopeChecksum");
  return {
    submittedTransactionId: optionalText(row.submittedTransactionId, "submittedTransactionId"),
    submittedTimestamp: submittedTimestamp ? { value: text(submittedTimestamp.value, "submittedTimestamp.value"), basis: text(submittedTimestamp.basis, "submittedTimestamp.basis"), timeZone: optionalText(submittedTimestamp.timeZone, "submittedTimestamp.timeZone") } : undefined,
    submittedChecksum: submittedChecksum ? { algorithm: text(submittedChecksum.algorithm, "submittedChecksum.algorithm"), value: text(submittedChecksum.value, "submittedChecksum.value"), basis: text(submittedChecksum.basis, "submittedChecksum.basis") } : undefined,
    receipt: parseProvider(row.receipt, "receipt"), final: parseProvider(row.final, "final"),
    submittedEnvelopeChecksum: submittedEnvelopeChecksum ? { algorithm: text(submittedEnvelopeChecksum.algorithm, "submittedEnvelopeChecksum.algorithm"), value: text(submittedEnvelopeChecksum.value, "submittedEnvelopeChecksum.value"), basis: text(submittedEnvelopeChecksum.basis, "submittedEnvelopeChecksum.basis") } : undefined
  };
}

function parseAmount(value: unknown): PitxSubmissionAmount {
  const row = object(value, "amount");
  return { name: text(row.name, "amount.name"), amount: decimal(row.amount), currency: currency(row.currency), minorUnitScale: count(row.minorUnitScale, "amount.minorUnitScale"), amountMinorUnits: integer(row.amountMinorUnits, "amount.amountMinorUnits"), mappingVersion: optionalText(row.mappingVersion, "amount.mappingVersion"), sourceTotalId: optionalUuid(row.sourceTotalId, "amount.sourceTotalId") };
}

function object(value: unknown, field: string): Record<string, unknown> { if (typeof value !== "object" || value === null || Array.isArray(value)) throw malformed("PITX_SUBMISSION_REPORT_RESPONSE_MALFORMED", `The PITX report ${field} is malformed.`); return value as Record<string, unknown>; }
function array(value: unknown, field: string): unknown[] { if (!Array.isArray(value)) throw malformed("PITX_SUBMISSION_REPORT_RESPONSE_MALFORMED", `The PITX report ${field} is malformed.`); return value; }
function text(value: unknown, field: string): string { if (typeof value !== "string" || !value.trim()) throw malformed("PITX_SUBMISSION_REPORT_RESPONSE_MALFORMED", `The PITX report ${field} is malformed.`); return value; }
function optionalText(value: unknown, field: string): string | undefined { return value === null || value === undefined ? undefined : text(value, field); }
function boolean(value: unknown, field: string): boolean { if (typeof value !== "boolean") throw malformed("PITX_SUBMISSION_REPORT_RESPONSE_MALFORMED", `The PITX report ${field} is malformed.`); return value; }
function optionalBoolean(value: unknown, field: string): boolean | undefined { return value === null || value === undefined ? undefined : boolean(value, field); }
function optionalNumber(value: unknown, field: string): number | undefined { if (value === null || value === undefined) return undefined; if (typeof value !== "number" || !Number.isFinite(value)) throw malformed("PITX_SUBMISSION_REPORT_NUMBER_INVALID", `The PITX report ${field} is invalid.`); return value; }
function count(value: unknown, field: string): number { if (!isIntegerInRange(value, 0, Number.MAX_SAFE_INTEGER)) throw malformed("PITX_SUBMISSION_REPORT_COUNT_INVALID", `The PITX report ${field} is invalid.`); return value; }
function countAtLeastOne(value: unknown, field: string): number { if (!isIntegerInRange(value, 1, Number.MAX_SAFE_INTEGER)) throw malformed("PITX_SUBMISSION_REPORT_COUNT_INVALID", `The PITX report ${field} is invalid.`); return value; }
function optionalCount(value: unknown, field: string): number | undefined { return value === null || value === undefined ? undefined : count(value, field); }
function integer(value: unknown, field: string): number { if (typeof value !== "number" || !Number.isSafeInteger(value)) throw malformed("PITX_SUBMISSION_REPORT_AMOUNT_INVALID", `The PITX report ${field} is invalid.`); return value; }
function optionalInteger(value: unknown, field: string): number | undefined { return value === null || value === undefined ? undefined : integer(value, field); }
function decimal(value: unknown): string { const result = text(value, "amount"); if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(result)) throw malformed("PITX_SUBMISSION_REPORT_AMOUNT_INVALID", "The PITX report amount is invalid."); return result; }
function currency(value: unknown): string { const result = text(value, "currency").toUpperCase(); if (!/^[A-Z]{3}$/.test(result)) throw malformed("PITX_SUBMISSION_REPORT_CURRENCY_INVALID", "The PITX report currency is invalid."); return result; }
function uuid(value: unknown, field: string): string { const result = text(value, field); if (!isUuid(result)) throw malformed("PITX_SUBMISSION_REPORT_REFERENCE_INVALID", `The PITX report ${field} is invalid.`); return result; }
function optionalUuid(value: unknown, field: string): string | undefined { return value === null || value === undefined ? undefined : uuid(value, field); }
function timestamp(value: unknown, field: string): string { const result = text(value, field); if (!/(Z|[+-]00:00)$/i.test(result) || !Number.isFinite(Date.parse(result))) throw malformed("PITX_SUBMISSION_REPORT_TIMESTAMP_INVALID", `The PITX report ${field} is invalid.`); return result; }
function optionalTimestamp(value: unknown, field: string): string | undefined { return value === null || value === undefined ? undefined : timestamp(value, field); }
function optionalDate(value: unknown, field: string): string | undefined { if (value === null || value === undefined) return undefined; const result = text(value, field); if (!isDate(result)) throw malformed("PITX_SUBMISSION_REPORT_DATE_INVALID", `The PITX report ${field} is invalid.`); return result; }
function state(value: unknown): PitxSubmissionPrimaryState { const result = text(value, "state") as PitxSubmissionPrimaryState; if (!pitxSubmissionPrimaryStates.includes(result)) throw malformed("PITX_SUBMISSION_REPORT_STATE_INVALID", "The PITX report contains an unsupported state."); return result; }
function optionalState(value: unknown): PitxSubmissionPrimaryState | undefined { return value === null || value === undefined ? undefined : state(value); }
function factState(value: unknown, field: string): PitxSubmissionFactState { const result = text(value, field) as PitxSubmissionFactState; if (!["Available", "Missing", "Conflict"].includes(result)) throw malformed("PITX_SUBMISSION_REPORT_FACT_STATE_INVALID", `The PITX report ${field} is invalid.`); return result; }
function comparisonState(value: unknown, field: string): PitxSubmissionComparisonState { const result = text(value, field) as PitxSubmissionComparisonState; if (!["Match", "Missing", "Conflict", "NotComparable"].includes(result)) throw malformed("PITX_SUBMISSION_REPORT_COMPARISON_STATE_INVALID", `The PITX report ${field} is invalid.`); return result; }
function financialView(value: unknown, field: string): PitxSubmissionFinancialView { const result = text(value, field) as PitxSubmissionFinancialView; if (!["CanonicalSource", "IssuedInvoice", "AsSubmitted"].includes(result)) throw malformed("PITX_SUBMISSION_REPORT_FINANCIAL_VIEW_INVALID", `The PITX report ${field} is invalid.`); return result; }
function stringArray(value: unknown, field: string): string[] { return array(value, field).map((entry) => text(entry, field)); }
function isUuid(value: string): boolean { return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value); }
function isDate(value: string): boolean { return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)); }
function isIntegerInRange(value: unknown, minimum: number, maximum: number): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum; }
function add(query: URLSearchParams, key: string, value?: string): void { if (value !== undefined && value !== "") query.set(key, value); }
function validation(code: string, message: string): ManagementPlatformUiError { return createUiError("validation", code, message, undefined, undefined, false, false); }
function malformed(code: string, message: string): ManagementPlatformUiError { return createUiError("malformed-response", code, message, undefined, undefined, false, false); }
