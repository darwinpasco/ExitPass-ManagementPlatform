import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PitxSubmissionReportPage } from "./PitxSubmissionReportPage";
import type { PitxSubmissionReport, PitxSubmissionReportingClient, PitxSubmissionSite } from "./pitxSubmissionReporting";
import { parsePitxSubmissionReport } from "./pitxSubmissionReporting";
import { pitxSubmissionDetailFixture, reportSite } from "./pitxSubmissionReporting.fixtures";
import retained from "./test-fixtures/pitx-six-retained.json";

interface RetainedSixRecord {
  number: number;
  invoice: string;
  businessDate: string;
  eventId: string;
  deliveryId: string;
  documentId: string;
  sequence: number;
  terminalId: string;
  completionChannel: string;
  requestOrigin: string | null;
  original: Record<string, number>;
  canonical: {
    subtotal_excluding_tax: number;
    discount: number;
    vatable_sales: number;
    vat: number;
    vat_exempt_sales: number;
    zero_rated_sales: number;
    payable: number;
    tender: number;
  };
  asSubmitted: Record<string, string>;
  outcome: {
    submits: number;
    observes: number;
    hasReceipt: boolean;
    hasFinalAcceptance: boolean;
    state: string;
    receiptReference: string;
    finalEvidenceReference: string;
  };
  originalSha256: string;
  normalizationFingerprint: string;
  sourceEventReference: string;
  issuedAtUtc: string;
  timestampProvenance: string;
  recordedAtUtc: string;
  completionProvenance: string;
  requestOriginProvenance: string;
  retainedHistory: Record<string, unknown>;
}

const actualSix = retained.records as RetainedSixRecord[];
const organizationSite: PitxSubmissionSite = {
  siteId: "40000000-0000-4000-8000-000000000001",
  displayName: "Organization overview",
  siteGroupId: "40000000-0000-4000-8000-000000000002",
  siteGroupDisplayName: "All authorized Sites"
};

const accessScopes = [
  { name: "site-scoped supervisor", sites: [reportSite], selectPitx: false },
  { name: "organization-wide administrator with explicit PITX selection", sites: [organizationSite, reportSite], selectPitx: true }
] as const;

describe.each(accessScopes)("retained six-case financial UI — $name", ({ sites, selectPitx }) => {
  it.each(actualSix)("shows $invoice without collapsing source, original-SI, or submitted values", async (record) => {
    const user = userEvent.setup();
    const detail = actualDetail(record);
    const client = actualClient(detail, [...sites]);
    render(<PitxSubmissionReportPage client={client} />);

    if (selectPitx) {
      await user.selectOptions(await screen.findByLabelText("PITX report Site"), reportSite.siteId);
      await waitFor(() => expect(client.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ siteReference: reportSite.siteId }),
        expect.any(AbortSignal)));
    }

    const list = await screen.findByRole("table", { name: "PITX submission report rows" });
    const invoiceCell = await within(list).findByText(record.invoice);
    const listRow = invoiceCell.closest("tr");
    expect(listRow).not.toBeNull();
    expect(listRow).toHaveTextContent(record.businessDate);
    expect(listRow).toHaveTextContent(human(record.completionChannel));
    expect(listRow).toHaveTextContent(`PHP ${decimal(record.canonical.payable)}`);
    expect(listRow).toHaveTextContent(`${record.outcome.submits} submit / ${record.outcome.observes} observe`);
    expect(listRow).toHaveTextContent(record.outcome.receiptReference);
    expect(listRow).toHaveTextContent("Accepted");
    expect(screen.getByText("Records with receipt").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Records with final acceptance").nextElementSibling).toHaveTextContent("1");

    await user.click(within(listRow as HTMLElement).getByRole("button", { name: "View detail" }));
    expect(await screen.findByRole("heading", { name: record.invoice })).toBeInTheDocument();

    expect(detailValue("Fiscal business date")).toHaveTextContent(record.businessDate);
    expect(detailValue("Submission delivery reference")).toHaveTextContent(record.deliveryId);
    expect(detailValue("Source event reference")).toHaveTextContent(record.sourceEventReference);
    expect(detailValue("Canonical source payable")).toHaveTextContent(`PHP ${decimal(record.canonical.payable)}`);
    expect(detailValue("Receipt reference")).toHaveTextContent(record.outcome.receiptReference);
    expect(screen.getAllByText(record.outcome.finalEvidenceReference).length).toBeGreaterThan(0);
    const attempts = screen.getByRole("table", { name: "Submission attempt history" });
    expect(within(attempts).getAllByRole("row")).toHaveLength(1 + record.outcome.submits + record.outcome.observes);

    const reconciliation = screen.getByRole("region", { name: "Source and issued-invoice reconciliation" });
    expect(detailValue("Completion channel", reconciliation)).toHaveTextContent(
      `${human(record.completionChannel)} · Available · ${record.completionProvenance}`);
    expect(detailValue("Request origin", reconciliation)).toHaveTextContent(record.requestOrigin
      ? `${human(record.requestOrigin)} · Available · ${record.requestOriginProvenance}`
      : `Not retained · Missing · ${record.requestOriginProvenance}`);

    const canonical = within(reconciliation).getByRole("table", { name: "Canonical source financial measures" });
    expect(within(canonical).getByRole("row", { name: `VAT_AMOUNT ${record.canonical.vat.toLocaleString()} minor units (PHP)` })).toBeInTheDocument();
    expect(within(canonical).getByRole("row", { name: `NET_PAYABLE ${record.canonical.payable.toLocaleString()} minor units (PHP)` })).toBeInTheDocument();

    const original = within(reconciliation).getByRole("table", { name: "Persisted original issued SI measures" });
    expect(within(original).getByRole("row", { name: `VAT_AMOUNT ${record.original.vat.toLocaleString()} minor units (PHP)` })).toBeInTheDocument();
    expect(within(original).getByRole("row", { name: `NET_PAYABLE ${record.original.payable.toLocaleString()} minor units (PHP)` })).toBeInTheDocument();

    const submitted = screen.getByRole("table", { name: "As-submitted PITX financial values" });
    expect(within(submitted).getByRole("row", { name: new RegExp(`VAT_AMOUNT PHP ${escapeRegex(record.asSubmitted["tax.VAT"])}`) })).toBeInTheDocument();
    expect(within(submitted).getByRole("row", { name: new RegExp(`GROSS_AMOUNT PHP ${escapeRegex(record.asSubmitted.gross_sales)}`) })).toBeInTheDocument();

    const comparisons = within(reconciliation).getByRole("table", { name: "Recorded financial comparisons" });
    const submittedVat = minorUnits(record.asSubmitted["tax.VAT"]);
    const expectedState = record.original.vat === submittedVat ? "Match" : "Conflict";
    const vatComparison = within(comparisons).getByRole("row", { name: /ISSUED_INVOICE_VAT_VS_AS_SUBMITTED_VAT/i });
    expect(vatComparison).toHaveTextContent(expectedState);
    expect(vatComparison).toHaveTextContent(`${record.original.vat.toLocaleString()} minor units (PHP)`);
    expect(vatComparison).toHaveTextContent(`${submittedVat.toLocaleString()} minor units (PHP)`);
  });
});

function actualClient(detail: PitxSubmissionReport, sites: PitxSubmissionSite[]): PitxSubmissionReportingClient {
  const empty = {
    ...detail,
    site: organizationSite,
    rows: [],
    history: undefined,
    summary: {
      ...detail.summary,
      totalMatchingRecords: 0,
      primaryStates: Object.fromEntries(Object.keys(detail.summary.primaryStates).map((state) => [state, 0])) as PitxSubmissionReport["summary"]["primaryStates"],
      recordsWithReceipt: 0,
      recordsWithFinalAcceptance: 0
    }
  };
  return {
    listSites: vi.fn(async () => sites),
    list: vi.fn(async (request) => request.siteReference === reportSite.siteId ? { ...detail, history: undefined } : empty),
    detail: vi.fn(async () => detail)
  };
}

function actualDetail(record: RetainedSixRecord): PitxSubmissionReport {
  const fixture = parsePitxSubmissionReport(pitxSubmissionDetailFixture());
  const templateRow = fixture.rows[0];
  const templateFacts = templateRow.sourceFacts!;
  const binding = {
    ...templateFacts.binding!,
    eventId: record.eventId,
    deliveryId: record.deliveryId,
    sourceSequence: record.sequence,
    documentId: record.documentId,
    normalizationFingerprint: record.normalizationFingerprint
  };
  const requestOrigin = record.requestOrigin
    ? { value: record.requestOrigin, state: "Available" as const, provenance: record.requestOriginProvenance }
    : { value: undefined, state: "Missing" as const, provenance: record.requestOriginProvenance, reason: "NOT_RECORDED" };
  const completionChannel = { value: record.completionChannel, state: "Available" as const, provenance: record.completionProvenance };
  const canonicalAmounts = [
    amount("LINE_GROSS_AMOUNT", record.canonical.subtotal_excluding_tax),
    amount("DISCOUNT_AMOUNT", record.canonical.discount),
    amount("VATABLE_SALES", record.canonical.vatable_sales),
    amount("VAT_AMOUNT", record.canonical.vat),
    amount("VAT_EXEMPT_SALES", record.canonical.vat_exempt_sales),
    amount("ZERO_RATED_SALES", record.canonical.zero_rated_sales),
    amount("NET_PAYABLE", record.canonical.payable),
    amount("TENDER_AMOUNT", record.canonical.tender)
  ];
  const issuedAmounts = Object.entries(record.original).map(([name, value]) => amount(originalMeasure(name), value));
  const submittedValues = Object.entries(record.asSubmitted).map(([name, value]) => ({
    name: submittedMeasure(name), amount: value, currency: "PHP", minorUnitScale: 2,
    amountMinorUnits: minorUnits(value), mappingVersion: "dev-sixcase-sandbox-v6-20261224", sourceTotalId: undefined
  }));
  const submittedVat = minorUnits(record.asSubmitted["tax.VAT"]);
  const comparisons = [
    {
      name: "ISSUED_INVOICE_VAT_VS_AS_SUBMITTED_VAT",
      state: record.original.vat === submittedVat ? "Match" as const : "Conflict" as const,
      leftView: "IssuedInvoice" as const, rightView: "AsSubmitted" as const,
      leftMinorUnits: record.original.vat, rightMinorUnits: submittedVat, currency: "PHP",
      reason: record.original.vat === submittedVat ? "RECORDED_VALUES_MATCH" : "RECORDED_VALUES_DIFFER"
    },
    {
      name: "CANONICAL_SOURCE_VAT_VS_AS_SUBMITTED_VAT", state: "Match" as const,
      leftView: "CanonicalSource" as const, rightView: "AsSubmitted" as const,
      leftMinorUnits: record.canonical.vat, rightMinorUnits: submittedVat, currency: "PHP",
      reason: "RECORDED_VALUES_MATCH"
    }
  ];
  const sourcePayable = {
    name: "NET_PAYABLE", amount: decimal(record.canonical.payable), currency: "PHP", minorUnitScale: 2,
    amountMinorUnits: record.canonical.payable, mappingVersion: "dev-sixcase-sandbox-v6-20261224", sourceTotalId: undefined
  };
  const sourceFacts = {
    ...templateFacts,
    binding,
    canonicalFinancial: {
      amounts: canonicalAmounts,
      taxes: [{ ...templateFacts.canonicalFinancial!.taxes[0], basisMinorUnits: record.canonical.vatable_sales, amountMinorUnits: record.canonical.vat }],
      totals: [{ ...templateFacts.canonicalFinancial!.totals[0], amountMinorUnits: record.canonical.payable }],
      entitlementType: record.requestOrigin ? statutoryKind(record.number) : undefined,
      benefitClassification: record.requestOrigin ? statutoryBenefit(record.number) : undefined,
      vatTreatment: record.requestOrigin ? "VAT_INCLUSIVE_NO_EXEMPTION" : "VAT_INCLUSIVE",
      unavailableReason: undefined
    },
    completionChannel,
    requestOrigin,
    legacyStatutorySourcePaymentChannel: record.requestOrigin ?? undefined,
    supplementState: record.original.vat === record.canonical.vat ? "Available" as const : "Conflict" as const,
    supplementReason: record.original.vat === record.canonical.vat ? undefined : "ISSUED_INVOICE_FINANCIAL_CONFLICT",
    supplement: {
      binding,
      recordedAtUtc: record.recordedAtUtc,
      evidenceReference: `retained-original-si${record.number}`,
      evidenceSha256: record.originalSha256,
      completionChannel,
      requestOrigin,
      issuedInvoice: {
        invoiceNumber: record.invoice,
        businessDate: record.businessDate,
        issuedAtUtc: record.issuedAtUtc,
        timestampProvenance: record.timestampProvenance,
        amounts: issuedAmounts,
        evidenceReference: `retained-original-si${record.number}`,
        evidenceSha256: record.originalSha256
      }
    }
  };
  const row = {
    ...templateRow,
    eventId: record.eventId,
    deliveryId: record.deliveryId,
    sourceSequence: record.sequence,
    sourceEventReference: record.sourceEventReference,
    documentId: record.documentId,
    invoiceNumber: record.invoice,
    businessDate: record.businessDate,
    terminalId: record.terminalId,
    sourcePaymentChannel: record.completionChannel,
    sourcePayable,
    submittedValues,
    ledgerState: record.outcome.state,
    hasReceipt: record.outcome.hasReceipt,
    receiptReference: record.outcome.receiptReference,
    hasFinalAcceptance: record.outcome.hasFinalAcceptance,
    finalEvidenceReference: record.outcome.finalEvidenceReference,
    submissionAttempts: record.outcome.submits,
    observationAttempts: record.outcome.observes,
    sourceFacts,
    financialComparisons: comparisons
  };
  const history = fixture.history!;
  const retainedHistory = parsePitxSubmissionReport({ ...fixture, history: {
    ...history, ...record.retainedHistory, eventId: record.eventId, deliveryId: record.deliveryId,
    controls: []
  } }).history!;
  return {
    ...fixture,
    requestedFilters: {},
    coverage: fixture.coverage.map((coverage) => ({ ...coverage, acquiredSequence: record.sequence, highWater: record.sequence, completedThrough: record.sequence })),
    summary: { ...fixture.summary, totalMatchingRecords: 1, recordsWithReceipt: 1, recordsWithFinalAcceptance: 1,
      primaryStates: Object.fromEntries(Object.keys(fixture.summary.primaryStates).map((state) => [state, state === "Accepted" ? 1 : 0])) as PitxSubmissionReport["summary"]["primaryStates"] },
    rows: [row],
    history: {
      ...retainedHistory,
      eventId: record.eventId,
      deliveryId: record.deliveryId,
      sourceFacts,
      financialComparisons: comparisons
    }
  };
}

function detailValue(label: string, container?: HTMLElement): Element {
  const matches = container ? within(container).getAllByText(label) : screen.getAllByText(label);
  const term = matches.find((element) => element.tagName === "DT");
  if (!term?.nextElementSibling) throw new Error(`Missing detail value for ${label}.`);
  return term.nextElementSibling;
}

function amount(name: string, amountMinorUnits: number) { return { name, amountMinorUnits, currency: "PHP" }; }
function decimal(value: number): string { return (value / 100).toFixed(2); }
function minorUnits(value: string): number { return Math.round(Number(value) * 100); }
function human(value: string): string { return value.replaceAll("_", " "); }
function escapeRegex(value: string): string { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function statutoryKind(number: number): string { return number === 15 || number === 18 ? "SENIOR_CITIZEN" : "PERSON_WITH_DISABILITY"; }
function statutoryBenefit(number: number): string { return number === 15 || number === 18 ? "senior_discount" : "pwd_discount"; }
function originalMeasure(value: string): string {
  return ({ subtotal: "SUBTOTAL_AMOUNT", discount: "DISCOUNT_AMOUNT", vatable_sales: "VATABLE_SALES", vat: "VAT_AMOUNT", vat_exempt_sales: "VAT_EXEMPT_SALES", zero_rated_sales: "ZERO_RATED_SALES", total: "TOTAL_AMOUNT", payable: "NET_PAYABLE", total_paid: "TOTAL_PAID_AMOUNT", tendered: "TENDERED_AMOUNT", change: "CHANGE_AMOUNT" } as Record<string, string>)[value] ?? value.toUpperCase();
}
function submittedMeasure(value: string): string {
  return ({ gross_sales: "GROSS_AMOUNT", net_sales: "NET_AMOUNT", "tax.VAT": "VAT_AMOUNT", "tax.VATABLE_SALES": "VATABLE_SALES", "tax.SC_VAT_EXEMPT_SALES": "SC_VAT_EXEMPT_SALES", "tax.OTHER_TAX": "OTHER_TAX_AMOUNT", "adjustment.promo_discount": "PROMO_DISCOUNT", "adjustment.senior_discount": "SENIOR_DISCOUNT", "adjustment.pwd_discount": "PWD_DISCOUNT", "adjustment.vip_card_discount": "VIP_CARD_DISCOUNT", "adjustment.service_charge_distributed_to_employees": "SERVICE_CHARGE_DISTRIBUTED", "adjustment.service_charge_retained_by_management": "SERVICE_CHARGE_RETAINED", "adjustment.employee_discount": "EMPLOYEE_DISCOUNT" } as Record<string, string>)[value] ?? value.toUpperCase();
}
