import { describe, expect, it, vi } from "vitest";
import { createCentralPmsApiClient } from "./apiClient";
import { createWebPayQrphProviderOrderClient, parseWebPayQrphProviderOrder } from "./webPayQrphProviderOrder";

const authoritativeOrder = {
  scope: "WEBPAY_QRPH" as const,
  channelCode: "WEBPAY" as const,
  paymentMethodCode: "QRPH" as const,
  currencyCode: "PHP" as const,
  primaryProviderCode: "PAYMONGO" as const,
  secondaryProviderCode: "AUB" as const,
  rowVersion: 7,
  updatedAt: "2026-12-02T10:30:00Z",
  updatedBy: "system-administrator"
};

describe("WebPayQrphProviderOrderClient", () => {
  it("reads the exact WebPay QRPh configuration endpoint", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(authoritativeOrder));
    const client = createWebPayQrphProviderOrderClient(createCentralPmsApiClient({ fetchImpl }));

    await expect(client.read()).resolves.toEqual(authoritativeOrder);
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("/v1/management-platform/configuration/webpay-qrph-provider-order");
    expect(init.method).toBe("GET");
  });

  it("saves the complete provider pair and expected row version atomically", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({
      ...authoritativeOrder,
      primaryProviderCode: "AUB",
      secondaryProviderCode: "PAYMONGO",
      rowVersion: 8
    }));
    const client = createWebPayQrphProviderOrderClient(createCentralPmsApiClient({ fetchImpl }));

    await client.update({ primaryProviderCode: "AUB", secondaryProviderCode: "PAYMONGO", expectedRowVersion: 7 });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("/v1/management-platform/configuration/webpay-qrph-provider-order");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({
      primaryProviderCode: "AUB",
      secondaryProviderCode: "PAYMONGO",
      expectedRowVersion: 7
    });
    expect([...new Headers(init.headers).keys()].filter(name => /permission|user-id|site-id|authorization-epoch/i.test(name))).toEqual([]);
  });

  it("rejects unsupported or duplicated provider pairs before dispatch", async () => {
    const fetchImpl = vi.fn();
    const client = createWebPayQrphProviderOrderClient(createCentralPmsApiClient({ fetchImpl }));

    await expect(client.update({ primaryProviderCode: "AUB", secondaryProviderCode: "AUB", expectedRowVersion: 7 })).rejects.toThrow(/distinct primary and secondary/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects malformed scope, fixed dimensions, provider order, and versions", () => {
    for (const value of [
      { ...authoritativeOrder, scope: "ALL_QRPH" },
      { ...authoritativeOrder, channelCode: "APT" },
      { ...authoritativeOrder, paymentMethodCode: "CARD" },
      { ...authoritativeOrder, currencyCode: "USD" },
      { ...authoritativeOrder, secondaryProviderCode: "PAYMONGO" },
      { ...authoritativeOrder, rowVersion: 0 },
      { ...authoritativeOrder, updatedAt: "not-a-date" }
    ]) {
      expect(() => parseWebPayQrphProviderOrder(value)).toThrow(/malformed|distinct primary and secondary/);
    }
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
