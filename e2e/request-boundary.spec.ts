import { expect, test } from "@playwright/test";
import { findProhibitedServiceRequests, type CapturedBrowserRequest } from "./request-boundary";

const managementUrl = "http://127.0.0.1:5179/management-platform/reports/fiscal-exceptions";

test("allows Management static modules but retains prohibited service-call detection", () => {
  const requests: CapturedBrowserRequest[] = [
    {
      method: "GET",
      resourceType: "script",
      url: "http://127.0.0.1:5179/management-platform/src/WebPayQrphProviderOrderPage.tsx"
    },
    {
      method: "GET",
      resourceType: "fetch",
      url: "http://127.0.0.1:5179/v1/webpay/payment-intents/current"
    },
    {
      method: "POST",
      resourceType: "xhr",
      url: "https://operator-console.example.test/v1/reconciliation"
    }
  ];

  expect(findProhibitedServiceRequests(
    requests,
    managementUrl,
    ["webpay", "operator-console"]
  )).toEqual(requests.slice(1));
});

test("does not hide same-origin non-static service calls behind an asset-like name", () => {
  const request: CapturedBrowserRequest = {
    method: "POST",
    resourceType: "fetch",
    url: "http://127.0.0.1:5179/management-platform/src/webpay-proxy"
  };

  expect(findProhibitedServiceRequests([request], managementUrl, ["webpay"])).toEqual([request]);
});
