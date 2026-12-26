import {
  pitxSubmissionPrimaryStates,
  pitxSubmissionReportContractVersion,
  pitxSubmissionReportId,
  type PitxSubmissionListRequest
} from "./pitxSubmissionReporting";

export const reportSite = {
  siteId: "2d1dcdf8-f563-537c-8542-0bde7cc9da97",
  displayName: "PITX Level 3",
  siteGroupId: "a6dbadf6-68b5-5bed-a7e0-a75faee70841",
  siteGroupDisplayName: "PITX"
};

export const reportRequest: PitxSubmissionListRequest = {
  siteReference: reportSite.siteId,
  fromBusinessDate: "2026-12-10",
  throughBusinessDate: "2026-12-14",
  invoiceNumber: "SI-00000000000009",
  terminalId: "8a121e0b-7147-47c9-8af0-e8ebdc95cd20",
  state: "Accepted",
  search: "DEV1019",
  page: 1,
  pageSize: 50
};

export function pitxSubmissionReportFixture(overrides: Record<string, unknown> = {}) {
  const primaryStates = Object.fromEntries(pitxSubmissionPrimaryStates.map((state) => [state, state === "Accepted" ? 1 : 0]));
  return {
    contractVersion: pitxSubmissionReportContractVersion,
    reportId: pitxSubmissionReportId,
    environment: "DEV",
    site: reportSite,
    requestedFilters: {
      fromBusinessDate: reportRequest.fromBusinessDate,
      throughBusinessDate: reportRequest.throughBusinessDate,
      invoiceNumber: reportRequest.invoiceNumber,
      terminalId: reportRequest.terminalId,
      state: reportRequest.state,
      search: reportRequest.search
    },
    generatedAtUtc: "2026-12-14T04:00:10Z",
    cutoffUtc: "2026-12-14T04:00:00Z",
    monitoring: { availability: "Available", processState: "Running", observedAtUtc: "2026-12-14T03:59:59Z", stale: false, sourceState: "CatchingUp", outboundState: "Disabled" },
    coverage: [{ streamId: "10000000-0000-4000-8000-000000000001", sourceInstanceId: "10000000-0000-4000-8000-000000000002", sitePosServerId: "10000000-0000-4000-8000-000000000003", fiscalIdentityId: "10000000-0000-4000-8000-000000000004", currency: "PHP", acquiredSequence: 18, highWater: 18, completedThrough: 18, observedAtUtc: "2026-12-14T03:59:59Z", state: "Current", stale: false, retainedContiguous: true, currentBoundedCoverage: true, limitation: "Current bounded retained coverage." }],
    summary: { totalMatchingRecords: 1, primaryStates, recordsWithReceipt: 1, recordsWithFinalAcceptance: 1 },
    page: 1,
    pageSize: 50,
    hasMore: false,
    rows: [{
      eventId: "20000000-0000-4000-8000-000000000001",
      deliveryId: "20000000-0000-4000-8000-000000000002",
      streamId: "10000000-0000-4000-8000-000000000001",
      sourceSequence: 18,
      operation: "SALES_INVOICE_ISSUED",
      sourceEventReference: "event-18",
      documentId: "20000000-0000-4000-8000-000000000003",
      invoiceNumber: "SI-00000000000009",
      businessDate: "2026-12-10",
      fiscalNumberAssignedAtUtc: "2026-12-10T10:11:12Z",
      sourceEffectiveAtUtc: "2026-12-10T10:12:13Z",
      invoiceTimestampProvenance: "RETAINED_SOURCE_FACT",
      terminalId: reportRequest.terminalId,
      currency: "PHP",
      sourcePaymentChannel: "WEBPAY",
      sourcePayable: { name: "NET_PAYABLE", amount: "50.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 5000, mappingVersion: "v1", sourceTotalId: "20000000-0000-4000-8000-000000000004" },
      sourcePayableUnavailableReason: null,
      submittedValues: [
        { name: "GROSS_AMOUNT", amount: "50.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 5000, mappingVersion: "mapping-v1", sourceTotalId: "20000000-0000-4000-8000-000000000005" },
        { name: "DISCOUNT_AMOUNT", amount: "0.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 0, mappingVersion: "mapping-v1", sourceTotalId: null }
      ],
      state: "Accepted",
      ledgerState: "FinallyAccepted",
      acquisitionState: "Acquired",
      sourceEligibility: "Eligible",
      hasReceipt: true,
      receiptReference: "receipt-safe-18",
      hasFinalAcceptance: true,
      finalEvidenceReference: "final-safe-18",
      evidenceUnavailableReason: null,
      submissionAttempts: 1,
      observationAttempts: 1,
      lastSubmittedAtUtc: "2026-12-10T10:13:00Z",
      acknowledgedAtUtc: "2026-12-10T10:13:01Z",
      lastObservedAtUtc: "2026-12-10T10:14:00Z",
      acceptedAtUtc: "2026-12-10T10:14:00Z",
      blockers: [],
      exceptions: []
    }],
    history: null,
    limitation: "One retained snapshot; receipt and finality are separate evidence flags.",
    correlationId: "30000000-0000-4000-8000-000000000001",
    ...overrides
  };
}

export function pitxSubmissionDetailFixture() {
  const base = pitxSubmissionReportFixture({ pageSize: 1 });
  return {
    ...base,
    requestedFilters: { fromBusinessDate: null, throughBusinessDate: null, invoiceNumber: null, terminalId: null, state: null, search: null },
    history: {
      eventId: base.rows[0].eventId,
      deliveryId: base.rows[0].deliveryId,
      offset: 0,
      limit: 100,
      hasMoreAttempts: false,
      hasMoreControls: false,
      attempts: [{ attemptId: "attempt-safe-18", deliveryId: base.rows[0].deliveryId, operation: "Submit", ordinal: 1, correlationId: "correlation-safe-18", startedAtUtc: "2026-12-10T10:13:00Z", completedAtUtc: "2026-12-10T10:13:01Z", outcome: "Acknowledged", acknowledgmentReference: "receipt-safe-18", externalStatus: "SUCCESS", safeError: null }],
      controls: [],
      evidenceDetails: { submittedTransactionId: "transaction-safe-18", submittedTimestamp: { value: "2026-12-10T10:13:00Z", basis: "RetainedSubmittedTimestamp", timeZone: "UTC" }, submittedChecksum: { algorithm: "SHA-256", value: "ABCDEF", basis: "transaction" }, submittedEnvelopeChecksum: { algorithm: "SHA-256", value: "123456", basis: "submitted-envelope" }, receipt: { transactionId: "transaction-safe-18", statusCode: "SUCCESS", registrationReference: "receipt-safe-18", businessDate: "2026-12-10", amount: base.rows[0].sourcePayable, observedAtUtc: "2026-12-10T10:13:01Z", evidenceReference: "receipt-evidence-safe-18", ruleVersion: "pitx-v1", validationStatus: "VALID", jobStatus: "RECEIVED", isVoided: null, isVoidedPresent: false, httpStatus: 200, success: true }, final: { transactionId: "transaction-safe-18", statusCode: "ACCEPTED", registrationReference: "final-safe-18", businessDate: "2026-12-10", amount: base.rows[0].sourcePayable, observedAtUtc: "2026-12-10T10:14:00Z", evidenceReference: "final-evidence-safe-18", ruleVersion: "pitx-v1", validationStatus: "VALID", jobStatus: "COMPLETED", isVoided: false, isVoidedPresent: true, httpStatus: 200, success: true } }
    }
  };
}
