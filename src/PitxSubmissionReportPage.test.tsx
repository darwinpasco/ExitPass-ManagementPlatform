import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { formatPitxSubmissionAmount, PitxSubmissionReportPage } from "./PitxSubmissionReportPage";
import type { PitxSubmissionReportingClient } from "./pitxSubmissionReporting";
import { pitxSubmissionDetailFixture, pitxSubmissionReportFixture, reportSite } from "./pitxSubmissionReporting.fixtures";

describe("PITX Submission Report page", () => {
  it("formats canonical large and zero amounts without floating-point coercion", () => {
    expect(formatPitxSubmissionAmount("90071992547409.91", "PHP")).toBe("PHP 90,071,992,547,409.91");
    expect(formatPitxSubmissionAmount("0", "PHP")).toBe("PHP 0.00");
  });

  it("loads backend-authorized Sites and presents cutoff, freshness, disjoint totals, receipt, and finality", async () => {
    const client = createClient();
    render(<PitxSubmissionReportPage client={client} />);

    expect(await screen.findByRole("heading", { name: "PITX Submission Report" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Submission summary" })).toBeInTheDocument();
    expect(screen.getByLabelText("PITX report Site")).toHaveDisplayValue("PITX Level 3 — PITX");
    expect(screen.getByText("Environment: DEV")).toBeInTheDocument();
    expect(screen.getAllByText("Current").length).toBeGreaterThan(0);
    expect(screen.getByText("Records with receipt")).toBeInTheDocument();
    expect(screen.getByText("Records with final acceptance")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "PITX submission report rows" })).toHaveTextContent("SI-00000000000009");
    expect(client.list).toHaveBeenCalledWith(expect.objectContaining({ siteReference: reportSite.siteId, page: 1, pageSize: 50 }), expect.any(AbortSignal));
    expect(screen.queryByRole("button", { name: /submit|observe|retry delivery/i })).not.toBeInTheDocument();
  });

  it("applies independent Site, business-date, invoice, terminal, status, and search filters", async () => {
    const user = userEvent.setup();
    const client = createClient();
    render(<PitxSubmissionReportPage client={client} />);
    await screen.findByRole("heading", { name: "Submission summary" });

    await user.type(screen.getByLabelText("Fiscal business date from"), "2026-12-10");
    await user.type(screen.getByLabelText("Fiscal business date through"), "2026-12-14");
    await user.type(screen.getByLabelText("Invoice number"), "SI-00000000000009");
    await user.type(screen.getByLabelText("Terminal ID"), "8a121e0b-7147-47c9-8af0-e8ebdc95cd20");
    await user.selectOptions(screen.getByLabelText("Primary state"), "Accepted");
    await user.type(screen.getByLabelText("Search identifiers"), "DEV1019");
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() => expect(client.list).toHaveBeenLastCalledWith(expect.objectContaining({
      fromBusinessDate: "2026-12-10",
      throughBusinessDate: "2026-12-14",
      invoiceNumber: "SI-00000000000009",
      terminalId: "8a121e0b-7147-47c9-8af0-e8ebdc95cd20",
      state: "Accepted",
      search: "DEV1019",
      page: 1
    }), expect.any(AbortSignal)));
  });

  it("reads stable delivery detail without presenting a control action", async () => {
    const user = userEvent.setup();
    const client = createClient();
    render(<PitxSubmissionReportPage client={client} />);
    await user.click(await screen.findByRole("button", { name: "View detail" }));

    expect(await screen.findByRole("heading", { name: "SI-00000000000018" })).toBeInTheDocument();
    const businessDateLabel = screen.getAllByText("Fiscal business date").find((element) => element.tagName === "DT");
    expect(businessDateLabel?.nextElementSibling).toHaveTextContent("2026-11-14");
    expect(screen.getByText("Submission delivery reference").nextElementSibling).toHaveTextContent("20000000-0000-4000-8000-000000000002");
    expect(screen.getByText("Source event reference").nextElementSibling).toHaveTextContent("event-18");
    expect(screen.getByText("transaction-safe-18")).toBeInTheDocument();
    expect(screen.getAllByText("receipt-safe-18").length).toBeGreaterThan(0);
    expect(screen.getByText("SHA-256: 123456 (submitted-envelope)")).toBeInTheDocument();
    expect(screen.getByText("rule pitx-v1; validation VALID; job COMPLETED")).toBeInTheDocument();
    expect(screen.getByText("Not voided")).toBeInTheDocument();
    expect(screen.getByText("Submission delivery reference")).toBeInTheDocument();
    expect(screen.getByText("Source event reference")).toBeInTheDocument();
    expect(screen.getAllByText("Fiscal business date").length).toBeGreaterThan(0);
    const sourcePayableLabel = screen.getByText("Canonical source payable");
    expect(sourcePayableLabel.nextElementSibling).toHaveTextContent("PHP 0.00");
    const reconciliation = screen.getByRole("region", { name: "Source and issued-invoice reconciliation" });
    expect(within(reconciliation).getByText(/ASSISTED PAYMENT TERMINAL · Available · reference_context.completion_channel/i)).toBeInTheDocument();
    expect(screen.getByText(/OPERATOR CONSOLE · Available · reference_context.request_origin/i)).toBeInTheDocument();
    const canonical = screen.getByRole("table", { name: "Canonical source financial measures" });
    expect(within(canonical).getByRole("row", { name: "VAT_AMOUNT 0 minor units (PHP)" })).toBeInTheDocument();
    const issued = screen.getByRole("table", { name: "Persisted original issued SI measures" });
    expect(within(issued).getByRole("row", { name: "VAT_AMOUNT 536 minor units (PHP)" })).toBeInTheDocument();
    const comparisons = screen.getByRole("table", { name: "Recorded financial comparisons" });
    expect(within(comparisons).getByRole("row", { name: /ISSUED_INVOICE_VAT_VS_AS_SUBMITTED_VAT Conflict Issued Invoice · 536 minor units \(PHP\) As Submitted · 0 minor units \(PHP\)/i })).toBeInTheDocument();
    const submittedValues = screen.getByRole("table", { name: "As-submitted PITX financial values" });
    expect(within(submittedValues).getByRole("row", { name: "GROSS_AMOUNT PHP 44.64 dev-sixcase-sandbox-v6-20261224 Not retained" })).toBeInTheDocument();
    expect(within(submittedValues).getByRole("row", { name: "VAT_AMOUNT PHP 0.00 dev-sixcase-sandbox-v6-20261224 Not retained" })).toBeInTheDocument();
    expect(screen.getByText(/does not submit, observe, retry, reconcile/i)).toBeInTheDocument();
    expect(client.detail).toHaveBeenCalledWith(reportSite.siteId, "20000000-0000-4000-8000-000000000002", 0, 100, expect.any(AbortSignal));
  });

  it("presents an explicitly empty submitted-values collection without reconstructing values", async () => {
    const user = userEvent.setup();
    const detail = pitxSubmissionDetailFixture();
    const client = createClient();
    vi.mocked(client.detail).mockResolvedValue({ ...detail, rows: [{ ...detail.rows[0], submittedValues: [] }] } as never);
    render(<PitxSubmissionReportPage client={client} />);

    await user.click(await screen.findByRole("button", { name: "View detail" }));

    expect(await screen.findByRole("heading", { name: "As-submitted PITX financial values" })).toBeInTheDocument();
    expect(screen.getByText("No as-submitted PITX financial values are retained.")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "As-submitted PITX financial values" })).not.toBeInTheDocument();
  });

  it("ignores a stale detail response after a Site change without clearing the newer request", async () => {
    const user = userEvent.setup();
    const otherSite = { ...reportSite, siteId: "40000000-0000-4000-8000-000000000001", displayName: "PITX Annex" };
    const first = deferred<ReturnType<typeof pitxSubmissionDetailFixture>>();
    const second = deferred<ReturnType<typeof pitxSubmissionDetailFixture>>();
    const client = createClient();
    vi.mocked(client.listSites).mockResolvedValue([reportSite, otherSite]);
    vi.mocked(client.list).mockImplementation(async (request) => pitxSubmissionReportFixture({
      site: request.siteReference === otherSite.siteId ? otherSite : reportSite
    }) as never);
    vi.mocked(client.detail)
      .mockImplementationOnce(async () => first.promise as never)
      .mockImplementationOnce(async () => second.promise as never);
    render(<PitxSubmissionReportPage client={client} />);

    await user.click(await screen.findByRole("button", { name: "View detail" }));
    await user.selectOptions(screen.getByLabelText("PITX report Site"), otherSite.siteId);
    await waitFor(() => expect(client.list).toHaveBeenLastCalledWith(expect.objectContaining({ siteReference: otherSite.siteId }), expect.any(AbortSignal)));
    await user.click(await screen.findByRole("button", { name: "View detail" }));

    first.resolve(detailWithInvoice("SI-STALE"));
    await waitFor(() => expect(screen.getByText("Reading the selected delivery from the same authorized Site.")).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "SI-STALE" })).not.toBeInTheDocument();

    second.resolve(detailWithInvoice("SI-CURRENT"));
    expect(await screen.findByRole("heading", { name: "SI-CURRENT" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "SI-STALE" })).not.toBeInTheDocument();
  });

  it("marks stale data without hiding its authoritative cutoff", async () => {
    const stale = pitxSubmissionReportFixture({ monitoring: { ...(pitxSubmissionReportFixture().monitoring as object), stale: true } });
    const client = createClient(stale);
    render(<PitxSubmissionReportPage client={client} />);

    expect(await screen.findByText(/The report is stale/i)).toBeInTheDocument();
    expect(screen.getByText("Snapshot cutoff")).toBeInTheDocument();
  });

  it("does not call the report source when no authorized Site is returned", async () => {
    const client = createClient();
    vi.mocked(client.listSites).mockResolvedValue([]);
    render(<PitxSubmissionReportPage client={client} />);

    expect(await screen.findByRole("status", { name: "No authorized Sites" })).toBeInTheDocument();
    expect(client.list).not.toHaveBeenCalled();
  });
});

function createClient(report = pitxSubmissionReportFixture()): PitxSubmissionReportingClient {
  return {
    listSites: vi.fn(async () => [reportSite]),
    list: vi.fn(async () => report as never),
    detail: vi.fn(async () => pitxSubmissionDetailFixture() as never)
  };
}

function detailWithInvoice(invoiceNumber: string): ReturnType<typeof pitxSubmissionDetailFixture> {
  const detail = pitxSubmissionDetailFixture();
  return { ...detail, rows: [{ ...detail.rows[0], invoiceNumber }] };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => { resolve = complete; });
  return { promise, resolve };
}
