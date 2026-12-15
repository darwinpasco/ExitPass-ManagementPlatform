import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App, FeatureUnavailable, MutationUncertainMessage, PageError } from "./App";
import { ManagementPlatformTestHarness } from "./test/ManagementPlatformTestHarness";
import { fiscalExceptionReportingPermission, identityAdministrationPresentationPermissions, managementDashboardPermission, managementPlatformIdentityRbacInventoryReadPermission, managementPlatformOverviewPermission, managementReportCatalogPermission, paymentReconciliationPermission, pitxSubmissionReportPermission, futureSalesInvoiceProfilePermissions, hasAllPermissions, hasAnyPermission, hasPermission, statutoryBenefitReviewPermissions, statutoryEvidenceGovernanceReadPermission } from "./permissions";
import { paymentReconciliationFixture, type PaymentReconciliationReportingClient } from "./paymentReconciliationReporting";
import { fiscalExceptionFixture, type FiscalExceptionReportingClient } from "./fiscalExceptionReporting";
import type { ManagementPlatformAuthState } from "./types";
import { deviceAdministrationPermissions, type DeviceAdministrationClient } from "./deviceAdministration";
import { webPayQrphProviderOrderManagePermission, webPayQrphProviderOrderViewPermission, type WebPayQrphProviderOrderClient } from "./webPayQrphProviderOrder";
import type { PitxSubmissionReportingClient } from "./pitxSubmissionReporting";
import { pitxSubmissionReportFixture, reportSite } from "./pitxSubmissionReporting.fixtures";

const siteA = {
  siteId: "77000000-0000-0000-0000-000000000002",
  sitePosServerId: "88000000-0000-0000-0000-000000000002",
  displayName: "Terminal Parking / North Exit"
};

const siteB = {
  siteId: "77000000-0000-0000-0000-000000000003",
  sitePosServerId: "88000000-0000-0000-0000-000000000003",
  displayName: "City Center Parking"
};

function authState(permissions = [managementDashboardPermission, managementReportCatalogPermission], sites = [siteA, siteB], siteGroupReferences: string[] = []): ManagementPlatformAuthState {
  return {
    status: "authenticated",
    principal: {
      authenticated: true,
      subjectRef: "user-123",
      displayName: "Admin User",
      permissions,
      authorizedSites: sites,
      authorizedSiteGroupReferences: siteGroupReferences
    }
  };
}

describe("ManagementPlatformUi foundation shell", () => {
  it("routes platform configuration viewers to the dedicated WebPay QRPh provider-order page", async () => {
    render(<App
      authState={authState([webPayQrphProviderOrderViewPermission], [])}
      initialPath="/management-platform/webpay-qrph-provider-order"
      webPayQrphProviderOrderClient={providerOrderClient()}
    />);

    expect(await screen.findByRole("heading", { name: "WebPay QRPh provider order" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /WebPay QRPh Routing/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save provider order" })).not.toBeInTheDocument();
  });

  it("exposes provider-order mutation only with platform configuration manage permission", async () => {
    render(<App
      authState={authState([webPayQrphProviderOrderViewPermission, webPayQrphProviderOrderManagePermission], [])}
      initialPath="/management-platform/webpay-qrph-provider-order"
      webPayQrphProviderOrderClient={providerOrderClient()}
    />);

    expect(await screen.findByRole("button", { name: "Save provider order" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /AUB primary/ })).toBeEnabled();
  });

  it("denies the direct provider-order route without platform configuration view permission", () => {
    render(<App authState={authState([managementDashboardPermission])} initialPath="/management-platform/webpay-qrph-provider-order" />);

    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "WebPay QRPh provider order" })).not.toBeInTheDocument();
  });

  it("uses the provider-order route as an authorized root landing when it is the only module", async () => {
    render(<App
      authState={authState([webPayQrphProviderOrderViewPermission], [])}
      initialPath="/management-platform"
      webPayQrphProviderOrderClient={providerOrderClient()}
    />);

    expect(await screen.findByRole("heading", { name: "WebPay QRPh provider order" })).toBeInTheDocument();
  });

  it("renders the Management Platform root and Dashboard without Operator Console or WebPay branding", () => {
    render(<App authState={authState()} initialPath="/management-platform" />);

    expect(screen.getByRole("heading", { name: "ExitPass Management Platform" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Management Platform routes" })).toBeInTheDocument();
    expect(screen.queryByText(/Operator Console/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/WebPay/i)).not.toBeInTheDocument();
  });

  it("resolves the compatible overview route as Dashboard and updates the browser title", async () => {
    render(<App authState={authState()} initialPath="/management-platform/overview" />);

    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Dashboard - ExitPass Management Platform"));
  });

  it("shows a scoped not-found state for unknown Management Platform routes", () => {
    render(<App authState={authState()} initialPath="/management-platform/unknown" />);

    expect(screen.getByRole("status", { name: "Management Platform route not found" })).toBeInTheDocument();
  });

  it("retires Annex E-2 and E-3 report generation and its legacy deep link", () => {
    render(<App authState={authState([managementDashboardPermission, "fiscal-reporting.z.read"])} initialPath="/management-platform/fiscal-reporting/statutory-sales-books" />);

    expect(screen.getByRole("status", { name: "Management Platform route not found" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Annex E-2 \/ E-3/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Statutory sales books/i)).not.toBeInTheDocument();
  });

  it("does not display protected content while authentication is loading", () => {
    render(<App authState={{ status: "loading" }} initialPath="/management-platform" />);

    expect(screen.getByRole("status", { name: "Loading" })).toHaveTextContent("Loading Management Platform access");
    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("blocks unauthenticated users distinctly from permission denial", () => {
    render(<App authState={{ status: "unauthenticated" }} initialPath="/management-platform" />);

    expect(screen.getByRole("status", { name: "Authentication required" })).toBeInTheDocument();
    expect(screen.queryByText(/Permission denied/i)).not.toBeInTheDocument();
  });

  it("shows an explicit no-authorized-modules state when no module permission is available", () => {
    render(<App authState={authState(["unrelated.permission"])} initialPath="/management-platform" />);

    expect(screen.getByRole("status", { name: "No authorized modules" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("opens User Administration from the root when it is the first authorized module", async () => {
    render(<App authState={authState(["user.view"], [])} initialPath="/management-platform" />);

    expect(await screen.findByRole("heading", { name: "User Administration" })).toBeInTheDocument();
    expect(screen.queryByRole("alert", { name: "Permission denied" })).not.toBeInTheDocument();
  });

  it("retains direct Dashboard authorization instead of broadening it from another module", () => {
    render(<App authState={authState(["user.view"], [])} initialPath="/management-platform/overview" />);

    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "User Administration" })).not.toBeInTheDocument();
  });

  it("does not treat the legacy overview permission as dashboard endpoint authority", () => {
    render(<App authState={authState([managementPlatformOverviewPermission])} initialPath="/management-platform/overview" />);
    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("renders safe principal and Site context without raw claims or tokens", () => {
    render(<App authState={authState()} initialPath="/management-platform" />);

    expect(screen.getByText("Admin User")).toBeInTheDocument();
    expect(screen.getByLabelText("Reporting scope")).toHaveDisplayValue("Site: Terminal Parking / North Exit");
    expect(screen.queryByText(/access_token/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/raw claims/i)).not.toBeInTheDocument();
  });

  it("renders authorized Sites and switches current Site without accepting free-form Site authority", async () => {
    render(<App authState={authState()} initialPath="/management-platform" />);

    const selector = screen.getByLabelText("Current Site");
    expect(selector).toHaveDisplayValue("Terminal Parking / North Exit");
    expect(screen.queryByText("Unauthorized Site")).not.toBeInTheDocument();

    await userEvent.selectOptions(selector, siteB.siteId);

    expect(selector).toHaveDisplayValue("City Center Parking");
    expect(screen.getByLabelText("Current Site")).toHaveDisplayValue("City Center Parking");
  });

  it("renders a no-authorized-Site posture safely", () => {
    render(<App authState={authState([managementDashboardPermission], [])} initialPath="/management-platform" />);

    expect(screen.getByRole("status", { name: "No authorized Sites" })).toBeInTheDocument();
    expect(screen.getByText(/No Sites are currently available/i)).toBeInTheDocument();
  });

  it("distinguishes indirect Site Group access from zero authorized scope", () => {
    render(<App authState={authState([managementDashboardPermission], [], ["77000000-0000-0000-0000-000000000200"])} initialPath="/management-platform/overview" />);

    expect(screen.getByRole("status", { name: "No directly assigned Sites" })).toHaveTextContent("Access is available through 1 authorized Site Group");
    expect(screen.queryByText("No Sites are currently available for your Management Platform permissions.")).not.toBeInTheDocument();
  });

  it("shows Sales Invoice profile navigation only when read permission is present", () => {
    const { rerender } = render(<App authState={authState()} initialPath="/management-platform" />);
    expect(screen.queryByRole("button", { name: /Sales Invoice Profiles/i })).not.toBeInTheDocument();

    rerender(<App authState={authState([managementDashboardPermission, futureSalesInvoiceProfilePermissions.read])} initialPath="/management-platform" />);
    expect(screen.getByRole("button", { name: /Sales Invoice Configuration Sales Invoice Setups/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Create/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve/i })).not.toBeInTheDocument();
  });

  it("shows Access Control navigation only when inventory-read permission is present", () => {
    const { rerender } = render(<App authState={authState()} initialPath="/management-platform" />);
    expect(screen.queryByRole("button", { name: /Access Control/i })).not.toBeInTheDocument();

    rerender(<App authState={authState([managementDashboardPermission, managementPlatformIdentityRbacInventoryReadPermission])} initialPath="/management-platform" />);
    expect(screen.getByRole("button", { name: /Access Control RBAC Inventory/i })).toBeInTheDocument();
  });

  it("shows User Administration navigation from current-session presentation permissions", () => {
    const { rerender } = render(<App authState={authState()} initialPath="/management-platform" />);
    expect(screen.queryByRole("button", { name: /User Administration/ })).not.toBeInTheDocument();

    rerender(<App authState={authState([managementDashboardPermission, "user.view"])} initialPath="/management-platform" />);
    expect(screen.getByRole("button", { name: /User Administration/ })).toBeInTheDocument();
  });

  it("shows and guards Device Administration only with device.view", async () => {
    const client: DeviceAdministrationClient = {
      list: vi.fn(async () => []), listScopes: vi.fn(async () => []), get: vi.fn(), register: vi.fn(),
      provision: vi.fn(), cancelProvisioning: vi.fn(), suspend: vi.fn(), reactivate: vi.fn(), revoke: vi.fn(), rotate: vi.fn(), replace: vi.fn()
    };
    const { rerender } = render(<App authState={authState([managementDashboardPermission])} initialPath="/management-platform/device-administration" deviceAdministrationClient={client} />);
    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(client.list).not.toHaveBeenCalled();

    rerender(<App authState={authState([deviceAdministrationPermissions.view])} initialPath="/management-platform/device-administration" deviceAdministrationClient={client} />);
    expect(await screen.findByRole("heading", { name: "Device Administration" })).toBeInTheDocument();
    expect(screen.getByText(/read-only device access/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Register device" })).not.toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Device Administration - ExitPass Management Platform"));
  });

  it("shows Payment and Reconciliation navigation only with reconciliation.view", () => {
    const { rerender } = render(<App authState={authState()} initialPath="/management-platform/overview" />);
    expect(screen.queryByRole("button", { name: /Payment and Reconciliation/ })).not.toBeInTheDocument();
    rerender(<App authState={authState([managementDashboardPermission, paymentReconciliationPermission])} initialPath="/management-platform/overview" />);
    expect(screen.getByRole("button", { name: /Payment and Reconciliation Internal reporting/ })).toBeInTheDocument();
  });

  it("guards direct Payment and Reconciliation navigation with the dedicated permission", async () => {
    const reportClient: PaymentReconciliationReportingClient = { getSummary: vi.fn(async (scope, period) => paymentReconciliationFixture(scope, period)) };
    const { rerender } = render(<App authState={authState([managementDashboardPermission])} initialPath="/management-platform/reports/payment-reconciliation" paymentReconciliationReportingClient={reportClient} />);
    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(reportClient.getSummary).not.toHaveBeenCalled();
    rerender(<App authState={authState([paymentReconciliationPermission])} initialPath="/management-platform/reports/payment-reconciliation" paymentReconciliationReportingClient={reportClient} />);
    expect(await screen.findByRole("heading", { name: "Payment and Reconciliation" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Payment and Reconciliation - ExitPass Management Platform"));
  });

  it("guards the direct PITX submission-report route before any report or Site call", async () => {
    const client = pitxReportClient();
    render(<App authState={authState([managementDashboardPermission])} initialPath="/management-platform/reports/pitx-submissions" pitxSubmissionReportingClient={client} />);

    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(client.listSites).not.toHaveBeenCalled();
    expect(client.list).not.toHaveBeenCalled();
  });

  it("opens PITX submission reporting with the dedicated permission and backend-authorized Site list", async () => {
    const client = pitxReportClient();
    render(<App authState={authState([pitxSubmissionReportPermission], [])} initialPath="/management-platform/reports/pitx-submissions" pitxSubmissionReportingClient={client} />);

    expect(await screen.findByRole("heading", { name: "PITX Submission Report" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /PITX Submissions Receipt and finality evidence/ })).toBeInTheDocument();
    expect(screen.getByLabelText("PITX report Site")).toHaveDisplayValue("PITX Level 3 — PITX");
    await waitFor(() => expect(document.title).toBe("PITX Submission Report - ExitPass Management Platform"));
  });

  it("uses PITX submission reporting as an authorized root landing without dashboard authority", async () => {
    render(<App authState={authState([pitxSubmissionReportPermission], [])} initialPath="/management-platform" pitxSubmissionReportingClient={pitxReportClient()} />);
    expect(await screen.findByRole("heading", { name: "PITX Submission Report" })).toBeInTheDocument();
  });

  it("removes loaded Payment and Reconciliation data when the session is lost", async () => {
    const reportClient: PaymentReconciliationReportingClient = { getSummary: vi.fn(async (scope, period) => paymentReconciliationFixture(scope, period)) };
    const { rerender } = render(<App authState={authState([paymentReconciliationPermission])} initialPath="/management-platform/reports/payment-reconciliation" paymentReconciliationReportingClient={reportClient} />);

    expect(await screen.findByRole("heading", { name: "Payment activity summary" })).toBeInTheDocument();

    rerender(<App authState={{ status: "unauthenticated" }} initialPath="/management-platform/reports/payment-reconciliation" paymentReconciliationReportingClient={reportClient} />);

    expect(screen.getByRole("status", { name: "Authentication required" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Payment activity summary" })).not.toBeInTheDocument();
    expect(screen.queryByText("12,500.75 PHP")).not.toBeInTheDocument();
  });

  it("shows Sales Invoice Exceptions navigation only with sales-invoice-report.view", () => {
    const { rerender } = render(<App authState={authState()} initialPath="/management-platform/overview" />);
    expect(screen.queryByRole("button", { name: /Sales Invoice Exceptions/ })).not.toBeInTheDocument();
    rerender(<App authState={authState([managementDashboardPermission, fiscalExceptionReportingPermission])} initialPath="/management-platform/overview" />);
    expect(screen.getByRole("button", { name: /Sales Invoice Exceptions Fiscal exception reporting/ })).toBeInTheDocument();
  });

  it("shows and guards Statutory Benefit Requests only with the explicit queue permission", () => {
    const { unmount } = render(<App authState={authState([managementDashboardPermission])} initialPath="/management-platform/overview" />);
    expect(screen.queryByRole("button", { name: /Statutory Benefit Requests/ })).not.toBeInTheDocument();
    unmount();
    render(<App authState={authState([statutoryBenefitReviewPermissions.list])} initialPath="/management-platform/statutory-benefit-requests" />);
    expect(screen.getByRole("heading", { name: "Statutory Benefit Requests" })).toBeInTheDocument();
  });

  it("guards direct Sales Invoice Exceptions navigation with the dedicated permission", async () => {
    const reportClient: FiscalExceptionReportingClient = { getSummary: vi.fn(async (scope, period) => fiscalExceptionFixture(scope, period)) };
    const { rerender } = render(<App authState={authState([managementDashboardPermission])} initialPath="/management-platform/reports/fiscal-exceptions" fiscalExceptionReportingClient={reportClient} />);
    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(reportClient.getSummary).not.toHaveBeenCalled();
    rerender(<App authState={authState([fiscalExceptionReportingPermission])} initialPath="/management-platform/reports/fiscal-exceptions" fiscalExceptionReportingClient={reportClient} />);
    expect(await screen.findByRole("heading", { name: "Sales Invoice Exceptions" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Sales Invoice Exceptions - ExitPass Management Platform"));
  });

  it("removes loaded fiscal report data when the session is lost", async () => {
    const reportClient: FiscalExceptionReportingClient = { getSummary: vi.fn(async (scope, period) => fiscalExceptionFixture(scope, period)) };
    const { rerender } = render(<App authState={authState([fiscalExceptionReportingPermission])} initialPath="/management-platform/reports/fiscal-exceptions" fiscalExceptionReportingClient={reportClient} />);
    expect(await screen.findByRole("heading", { name: "Expected issuance amounts" })).toBeInTheDocument();
    rerender(<App authState={{ status: "unauthenticated" }} initialPath="/management-platform/reports/fiscal-exceptions" fiscalExceptionReportingClient={reportClient} />);
    expect(screen.getByRole("status", { name: "Authentication required" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Expected issuance amounts" })).not.toBeInTheDocument();
    expect(screen.queryByText("12,500.75 PHP")).not.toBeInTheDocument();
  });

  it("denies direct identity-administration navigation without presentation permission", () => {
    render(<App authState={authState([managementPlatformOverviewPermission])} initialPath="/management-platform/identity-administration" />);
    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
  });

  it("blocks direct Access Control route access without inventory-read permission", () => {
    render(<App authState={authState([managementPlatformOverviewPermission])} initialPath="/management-platform/access-control" />);

    expect(screen.getByRole("alert", { name: "Permission denied" })).toHaveTextContent("does not have permission");
    expect(screen.queryByRole("heading", { name: "RBAC Inventory" })).not.toBeInTheDocument();
  });

  it("shows Evidence Governance navigation only with the dedicated permission", () => {
    const { rerender } = render(<App authState={authState()} initialPath="/management-platform" />);
    expect(screen.queryByRole("button", { name: /Evidence Governance/i })).not.toBeInTheDocument();

    rerender(<App authState={authState([managementDashboardPermission, statutoryEvidenceGovernanceReadPermission])} initialPath="/management-platform" />);
    expect(screen.getByRole("button", { name: /Evidence Governance Read-only readiness/i })).toBeInTheDocument();
  });

  it("blocks direct Evidence Governance route access without the dedicated permission", () => {
    render(<App authState={authState([managementPlatformOverviewPermission])} initialPath="/management-platform/statutory-evidence-governance" />);
    expect(screen.getByRole("alert", { name: "Permission denied" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Statutory Evidence Governance" })).not.toBeInTheDocument();
  });

  it("exposes accessible error, feature-unavailable, and mutation-uncertain components", () => {
    const { rerender } = render(<FeatureUnavailable />);
    expect(screen.getByRole("status", { name: "Feature unavailable" })).toHaveTextContent("not enabled");

    rerender(<MutationUncertainMessage correlationId="corr-123" />);
    expect(screen.getByRole("status", { name: "Result uncertain" })).toHaveTextContent("Refresh and verify");
    expect(screen.getByText(/corr-123/)).toBeInTheDocument();

    rerender(<PageError error={{ kind: "conflict", code: "CONFLICT", message: "Safe message", correlationId: "corr-456", retryable: false, mutationUncertain: false }} />);
    expect(screen.getByRole("alert", { name: "Management Platform error" })).toHaveTextContent("corr-456");
  });

  it("has semantic landmarks, labeled Site selector, keyboard-reachable navigation, and non-color status text", async () => {
    render(<App authState={authState()} initialPath="/management-platform" />);

    expect(screen.getByRole("main", { name: "ExitPass Management Platform" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Management Platform routes" })).toBeInTheDocument();
    expect(screen.getByLabelText("Current Site")).toBeInTheDocument();

    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Dashboard" }));
    expect(screen.getByLabelText("Reporting scope")).toBeInTheDocument();
  });
});

function pitxReportClient(): PitxSubmissionReportingClient {
  return {
    listSites: vi.fn(async () => [reportSite]),
    list: vi.fn(async () => pitxSubmissionReportFixture() as never),
    detail: vi.fn(async () => pitxSubmissionReportFixture() as never)
  };
}

function providerOrderClient(): WebPayQrphProviderOrderClient {
  return {
    read: vi.fn().mockResolvedValue({
      scope: "WEBPAY_QRPH",
      channelCode: "WEBPAY",
      paymentMethodCode: "QRPH",
      currencyCode: "PHP",
      primaryProviderCode: "PAYMONGO",
      secondaryProviderCode: "AUB",
      rowVersion: 1,
      updatedAt: "2026-12-02T10:30:00Z",
      updatedBy: "system-administrator"
    }),
    update: vi.fn()
  };
}

describe("ManagementPlatformUi permission helpers", () => {
  it("evaluates single, any-of, and all-of permission checks without inheritance", () => {
    const permissions = [managementPlatformOverviewPermission, futureSalesInvoiceProfilePermissions.read, futureSalesInvoiceProfilePermissions.manage];

    expect(hasPermission(permissions, futureSalesInvoiceProfilePermissions.read)).toBe(true);
    expect(hasAnyPermission(permissions, ["unrelated.permission", futureSalesInvoiceProfilePermissions.manage])).toBe(true);
    expect(hasAllPermissions(permissions, [futureSalesInvoiceProfilePermissions.read, futureSalesInvoiceProfilePermissions.manage])).toBe(true);
    expect(hasPermission(permissions, futureSalesInvoiceProfilePermissions.approve)).toBe(false);
    expect(hasAllPermissions(permissions, [futureSalesInvoiceProfilePermissions.manage, futureSalesInvoiceProfilePermissions.approve])).toBe(false);
  });
});

describe("ManagementPlatformUi development manual validation scenarios", () => {
  it("authenticated scenario keeps Dashboard accessible with one authorized Site", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=authenticated");

    render(<ManagementPlatformTestHarness />);

    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("authenticated");
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByLabelText("Current Site")).toHaveDisplayValue("Development Site Alpha");
    expect(screen.queryByText("Development Site Beta")).not.toBeInTheDocument();
  });

  it("unauthenticated scenario shows authentication-required posture without protected Dashboard", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=unauthenticated");

    render(<ManagementPlatformTestHarness />);

    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("unauthenticated");
    expect(screen.getByRole("status", { name: "Authentication required" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("permission-denied scenario remains authenticated and shows no authorized modules", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=permission-denied");

    render(<ManagementPlatformTestHarness />);

    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("permission-denied");
    expect(screen.getByText("Development Permission Denied User")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "No authorized modules" })).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Authentication required" })).not.toBeInTheDocument();
  });

  it("multi-site scenario exposes non-production Sites and updates current Site context", async () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=multi-site");

    render(<ManagementPlatformTestHarness />);

    const selector = screen.getByLabelText("Current Site");
    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("multi-site");
    expect(selector).toHaveDisplayValue("Development Site Alpha");
    expect(screen.getByText("Development Site Beta")).toBeInTheDocument();

    await userEvent.selectOptions(selector, "71000000-0000-0000-0000-000000000102");

    expect(selector).toHaveDisplayValue("Development Site Beta");
    expect(selector).toHaveDisplayValue("Development Site Beta");
  });

  it("no-sites scenario renders safe no-authorized-Site posture", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=no-sites");

    render(<ManagementPlatformTestHarness />);

    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("no-sites");
    expect(screen.getByRole("status", { name: "No authorized Sites" })).toBeInTheDocument();
    expect(screen.getByText(/No Sites are currently available/i)).toBeInTheDocument();
  });

  it("unavailable scenario renders safe error with test correlation and no sensitive material", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=unavailable");

    render(<ManagementPlatformTestHarness />);

    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("unavailable");
    expect(screen.getByRole("alert", { name: "Management Platform error" })).toHaveTextContent("dev-scenario-correlation-0001");
    expect(document.body).not.toHaveTextContent("stack trace");
    expect(document.body).not.toHaveTextContent("X-PosServer-Admin-Key");
    expect(document.body).not.toHaveTextContent("https://");
    expect(document.body).not.toHaveTextContent("token");
  });

  it("not-found scenario renders scoped Management Platform not-found posture", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=not-found");

    render(<ManagementPlatformTestHarness />);

    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("not-found");
    expect(screen.getByRole("status", { name: "Management Platform route not found" })).toBeInTheDocument();
  });

  it("unknown scenario falls back safely to authenticated", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=unknown-value");

    render(<ManagementPlatformTestHarness />);

    expect(screen.getByRole("status", { name: "Development scenario" })).toHaveTextContent("authenticated");
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("production mode ignores mpScenario and never falls back to a development principal", () => {
    window.history.pushState({}, "", "/management-platform?mpScenario=unauthenticated");

    render(<App developmentScenariosEnabled={false} />);

    expect(screen.queryByRole("status", { name: "Development scenario" })).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Authentication required" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("development RBAC scenario exposes Access Control without production authority", async () => {
    window.history.pushState({}, "", "/management-platform/access-control?mpScenario=authenticated&mpRbacScenario=populated");

    render(<ManagementPlatformTestHarness />);

    await waitFor(() => expect(screen.getByRole("heading", { name: "RBAC Inventory" })).toBeInTheDocument());
    expect(screen.getByRole("status", { name: "Development RBAC inventory scenario" })).toHaveTextContent("non-authoritative");
    expect(screen.getByText("Operations Supervisor")).toBeInTheDocument();
  });

  it("development identity scenario remains synthetic and non-production", async () => {
    window.history.pushState({}, "", "/management-platform/identity-administration?mpScenario=authenticated&mpIdentityScenario=populated");
    render(<ManagementPlatformTestHarness />);
    expect(await screen.findByRole("heading", { name: "User Administration" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Synthetic Administration User/ })).toBeInTheDocument();
    expect(identityAdministrationPresentationPermissions.length).toBeGreaterThan(0);
  });
});
