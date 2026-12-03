import type { CentralPmsApiClient } from "./types";

export const webPayQrphProviderOrderRoute = "/management-platform/webpay-qrph-provider-order";
export const webPayQrphProviderOrderViewPermission = "platform-config.view";
export const webPayQrphProviderOrderManagePermission = "platform-config.manage";

export type WebPayQrphProviderCode = "PAYMONGO" | "AUB";

export interface WebPayQrphProviderOrder {
  scope: "WEBPAY_QRPH";
  channelCode: "WEBPAY";
  paymentMethodCode: "QRPH";
  currencyCode: "PHP";
  primaryProviderCode: WebPayQrphProviderCode;
  secondaryProviderCode: WebPayQrphProviderCode;
  rowVersion: number;
  updatedAt: string;
  updatedBy?: string | null;
}

export interface UpdateWebPayQrphProviderOrderRequest {
  primaryProviderCode: WebPayQrphProviderCode;
  secondaryProviderCode: WebPayQrphProviderCode;
  expectedRowVersion: number;
}

export type WebPayQrphProviderOrderClient = ReturnType<typeof createWebPayQrphProviderOrderClient>;

const endpoint = "/v1/management-platform/configuration/webpay-qrph-provider-order";

export function createWebPayQrphProviderOrderClient(api: CentralPmsApiClient) {
  return {
    read: async () => parseWebPayQrphProviderOrder(
      await api.request<unknown>(endpoint, { requireJsonContentType: true })
    ),
    update: async (request: UpdateWebPayQrphProviderOrderRequest) => {
      assertProviderPair(request.primaryProviderCode, request.secondaryProviderCode);
      if (!Number.isSafeInteger(request.expectedRowVersion) || request.expectedRowVersion < 1) {
        throw new Error("The provider-order version is invalid. Refresh the authoritative configuration.");
      }

      return parseWebPayQrphProviderOrder(await api.request<unknown>(endpoint, {
        method: "PUT",
        body: request,
        requireJsonContentType: true
      }));
    }
  };
}

export function assertProviderPair(primary: WebPayQrphProviderCode, secondary: WebPayQrphProviderCode): void {
  const supported = (primary === "PAYMONGO" && secondary === "AUB")
    || (primary === "AUB" && secondary === "PAYMONGO");
  if (!supported) {
    throw new Error("WebPay QRPh requires PayMongo and AUB in distinct primary and secondary positions.");
  }
}

export function parseWebPayQrphProviderOrder(value: unknown): WebPayQrphProviderOrder {
  if (!isRecord(value)) {
    throw new Error("The WebPay QRPh provider-order response is malformed.");
  }

  const primary = readProviderCode(value.primaryProviderCode);
  const secondary = readProviderCode(value.secondaryProviderCode);
  assertProviderPair(primary, secondary);

  const rowVersion = value.rowVersion;
  const updatedAt = value.updatedAt;
  if (value.scope !== "WEBPAY_QRPH"
    || value.channelCode !== "WEBPAY"
    || value.paymentMethodCode !== "QRPH"
    || value.currencyCode !== "PHP"
    || !Number.isSafeInteger(rowVersion)
    || (rowVersion as number) < 1
    || typeof updatedAt !== "string"
    || !updatedAt.trim()
    || Number.isNaN(Date.parse(updatedAt))) {
    throw new Error("The WebPay QRPh provider-order response is malformed.");
  }

  const updatedBy = value.updatedBy;
  if (updatedBy !== undefined && updatedBy !== null && typeof updatedBy !== "string") {
    throw new Error("The WebPay QRPh provider-order response is malformed.");
  }

  return {
    scope: "WEBPAY_QRPH",
    channelCode: "WEBPAY",
    paymentMethodCode: "QRPH",
    currencyCode: "PHP",
    primaryProviderCode: primary,
    secondaryProviderCode: secondary,
    rowVersion: rowVersion as number,
    updatedAt,
    updatedBy: updatedBy as string | null | undefined
  };
}

function readProviderCode(value: unknown): WebPayQrphProviderCode {
  if (value === "PAYMONGO" || value === "AUB") {
    return value;
  }
  throw new Error("The WebPay QRPh provider-order response is malformed.");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
