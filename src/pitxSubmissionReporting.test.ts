import { describe, expect, it, vi } from "vitest";
import { createCentralPmsApiClient } from "./apiClient";
import {
  createPitxSubmissionReportingClient,
  listPath,
  parsePitxSubmissionReport,
  pitxSubmissionReportApiRoute,
  pitxSubmissionReportContractVersion
} from "./pitxSubmissionReporting";
import { pitxSubmissionDetailFixture, pitxSubmissionReportFixture, reportRequest, reportSite } from "./pitxSubmissionReporting.fixtures";

describe("PITX submission reporting contract", () => {
  it("constructs an encoded explicit-Site GET request with independent report filters", () => {
    expect(listPath(reportRequest)).toBe(`${pitxSubmissionReportApiRoute}?siteReference=2d1dcdf8-f563-537c-8542-0bde7cc9da97&page=1&pageSize=50&fromBusinessDate=2026-12-10&throughBusinessDate=2026-12-14&invoiceNumber=SI-00000000000009&terminalId=8a121e0b-7147-47c9-8af0-e8ebdc95cd20&status=Accepted&search=DEV1019`);
  });

  it("validates disjoint primary totals and separate receipt/finality milestones", () => {
    const report = parsePitxSubmissionReport(pitxSubmissionReportFixture());
    expect(report.summary.primaryStates.Accepted).toBe(1);
    expect(report.summary.recordsWithReceipt).toBe(1);
    expect(report.summary.recordsWithFinalAcceptance).toBe(1);
    expect(report.rows[0].sourcePayable).toMatchObject({ amount: "50.00", amountMinorUnits: 5000 });
    expect(report.rows[0].submittedValues).toEqual([
      { name: "GROSS_AMOUNT", amount: "50.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 5000, mappingVersion: "mapping-v1", sourceTotalId: "20000000-0000-4000-8000-000000000005" },
      { name: "DISCOUNT_AMOUNT", amount: "0.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 0, mappingVersion: "mapping-v1", sourceTotalId: undefined }
    ]);
    expect(() => parsePitxSubmissionReport(pitxSubmissionReportFixture({ summary: { ...(pitxSubmissionReportFixture().summary as object), totalMatchingRecords: 2 } }))).toThrow(/do not reconcile/i);
  });

  it("keeps submitted financial values separate when source payable is unavailable", () => {
    const row = pitxSubmissionReportFixture().rows[0];
    const report = parsePitxSubmissionReport(pitxSubmissionReportFixture({ rows: [{
      ...row,
      sourcePayable: null,
      sourcePayableUnavailableReason: "SOURCE_PAYABLE_UNAVAILABLE"
    }] }));

    expect(report.rows[0].sourcePayable).toBeUndefined();
    expect(report.rows[0].sourcePayableUnavailableReason).toBe("SOURCE_PAYABLE_UNAVAILABLE");
    expect(report.rows[0].submittedValues).toEqual([
      expect.objectContaining({ name: "GROSS_AMOUNT", amount: "50.00" }),
      expect.objectContaining({ name: "DISCOUNT_AMOUNT", amount: "0.00", amountMinorUnits: 0 })
    ]);
  });

  it("preserves an explicitly empty retained submitted-values collection", () => {
    const row = pitxSubmissionReportFixture().rows[0];
    const report = parsePitxSubmissionReport(pitxSubmissionReportFixture({ rows: [{ ...row, submittedValues: [] }] }));

    expect(report.rows[0].submittedValues).toEqual([]);
  });

  it("preserves the canonical decimal string and rejects unsafe minor-unit integers", () => {
    const row = pitxSubmissionReportFixture().rows[0];
    const safe = parsePitxSubmissionReport(pitxSubmissionReportFixture({ rows: [{
      ...row,
      sourcePayable: {
        ...row.sourcePayable,
        amount: "90071992547409.91",
        amountMinorUnits: Number.MAX_SAFE_INTEGER
      }
    }] }));
    expect(safe.rows[0].sourcePayable?.amount).toBe("90071992547409.91");

    expect(() => parsePitxSubmissionReport(pitxSubmissionReportFixture({ rows: [{
      ...row,
      sourcePayable: {
        ...row.sourcePayable,
        amountMinorUnits: Number.MAX_SAFE_INTEGER + 1
      }
    }] }))).toThrow(/amountMinorUnits/i);
  });

  it("lists only backend-authorized Sites and sends no browser authority headers", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("GET");
      const headers = new Headers(init?.headers);
      expect([...headers.keys()].filter((name) => /permission|user-id|site-id|service-identity|pitx-report-key/i.test(name))).toEqual([]);
      return new Response(JSON.stringify({ contractVersion: pitxSubmissionReportContractVersion, sites: [reportSite], correlationId: "30000000-0000-4000-8000-000000000001" }), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const client = createPitxSubmissionReportingClient(createCentralPmsApiClient({ fetchImpl }));
    await expect(client.listSites()).resolves.toEqual([reportSite]);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("parses canonical submitted values from a camelCase raw API response and binds its requested scope", async () => {
    const client = createPitxSubmissionReportingClient(createCentralPmsApiClient({ fetchImpl: vi.fn(async () => new Response(JSON.stringify(pitxSubmissionReportFixture()), { status: 200, headers: { "Content-Type": "application/json" } })) }));
    const report = await client.list(reportRequest);

    expect(report).toMatchObject({ site: reportSite, requestedFilters: { invoiceNumber: reportRequest.invoiceNumber } });
    expect(report.rows[0].sourcePayable).toEqual({ name: "NET_PAYABLE", amount: "50.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 5000, mappingVersion: "v1", sourceTotalId: "20000000-0000-4000-8000-000000000004" });
    expect(report.rows[0].submittedValues).toEqual([
      { name: "GROSS_AMOUNT", amount: "50.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 5000, mappingVersion: "mapping-v1", sourceTotalId: "20000000-0000-4000-8000-000000000005" },
      { name: "DISCOUNT_AMOUNT", amount: "0.00", currency: "PHP", minorUnitScale: 2, amountMinorUnits: 0, mappingVersion: "mapping-v1", sourceTotalId: undefined }
    ]);
    const mismatched = createPitxSubmissionReportingClient(createCentralPmsApiClient({ fetchImpl: vi.fn(async () => new Response(JSON.stringify(pitxSubmissionReportFixture({ requestedFilters: { ...pitxSubmissionReportFixture().requestedFilters, search: "different" } })), { status: 200, headers: { "Content-Type": "application/json" } })) }));
    await expect(mismatched.list(reportRequest)).rejects.toMatchObject({ code: "PITX_SUBMISSION_REPORT_RESPONSE_FILTER_MISMATCH" });
  });

  it("binds detail to the requested Site and stable delivery identity", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toContain(`/20000000-0000-4000-8000-000000000002?siteReference=${reportSite.siteId}`);
      return new Response(JSON.stringify(pitxSubmissionDetailFixture()), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const client = createPitxSubmissionReportingClient(createCentralPmsApiClient({ fetchImpl }));
    await expect(client.detail(reportSite.siteId, "20000000-0000-4000-8000-000000000002")).resolves.toMatchObject({
      history: {
        deliveryId: "20000000-0000-4000-8000-000000000002",
        evidenceDetails: {
          submittedChecksum: { basis: "transaction" },
          submittedEnvelopeChecksum: { basis: "submitted-envelope" },
          final: {
            ruleVersion: "pitx-v1",
            validationStatus: "VALID",
            jobStatus: "COMPLETED",
            isVoidedPresent: true,
            isVoided: false,
            httpStatus: 200,
            success: true
          }
        }
      }
    });
  });

  it("keeps canonical source, persisted issued-SI, and as-submitted facts separate with explicit channel states", () => {
    const report = parsePitxSubmissionReport(pitxSubmissionDetailFixture());
    const row = report.rows[0];

    expect(row.sourceFacts).toMatchObject({
      completionChannel: { value: "ASSISTED_PAYMENT_TERMINAL", state: "Available" },
      requestOrigin: { value: "OPERATOR_CONSOLE", state: "Available" },
      legacyStatutorySourcePaymentChannel: "OPERATOR_CONSOLE",
      supplementState: "Conflict",
      canonicalFinancial: { vatTreatment: "VAT_INCLUSIVE_NO_EXEMPTION" },
      supplement: { issuedInvoice: { invoiceNumber: "SI-00000000000018", businessDate: "2026-11-14" } }
    });
    expect(row.sourceFacts?.canonicalFinancial?.amounts).toContainEqual({ name: "VAT_AMOUNT", amountMinorUnits: 0, currency: "PHP" });
    expect(row.sourceFacts?.supplement?.issuedInvoice?.amounts).toContainEqual({ name: "VAT_AMOUNT", amountMinorUnits: 536, currency: "PHP" });
    expect(row.submittedValues).toContainEqual(expect.objectContaining({ name: "VAT_AMOUNT", amountMinorUnits: 0 }));
    expect(row.financialComparisons).toEqual([expect.objectContaining({
      state: "Conflict",
      leftView: "IssuedInvoice",
      rightView: "AsSubmitted",
      leftMinorUnits: 536,
      rightMinorUnits: 0
    })]);
    expect(report.history?.sourceFacts).toEqual(row.sourceFacts);
    expect(report.history?.financialComparisons).toEqual(row.financialComparisons);
  });

  it("rejects invented source-fact and comparison states", () => {
    const detail = pitxSubmissionDetailFixture();
    expect(() => parsePitxSubmissionReport({ ...detail, rows: [{ ...detail.rows[0], sourceFacts: { ...detail.rows[0].sourceFacts, supplementState: "Invented" } }] })).toThrow(/supplementState/i);
    expect(() => parsePitxSubmissionReport({ ...detail, rows: [{ ...detail.rows[0], financialComparisons: [{ ...detail.rows[0].financialComparisons[0], state: "Invented" }] }] })).toThrow(/financialComparisons/i);
  });

  it("rejects unsupported states, malformed timestamps, and invalid Site authority", () => {
    expect(() => listPath({ ...reportRequest, siteReference: "not-authority" })).toThrow(/authorized Site/i);
    expect(() => parsePitxSubmissionReport(pitxSubmissionReportFixture({ monitoring: { ...(pitxSubmissionReportFixture().monitoring as object), observedAtUtc: "local-time" } }))).toThrow(/observedAtUtc/i);
    expect(() => parsePitxSubmissionReport(pitxSubmissionReportFixture({ rows: [{ ...pitxSubmissionReportFixture().rows[0], state: "Invented" }] }))).toThrow(/unsupported state/i);
  });
});
