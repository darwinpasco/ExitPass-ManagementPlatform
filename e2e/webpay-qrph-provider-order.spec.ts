import { expect, test, type Page, type Request } from "@playwright/test";

const featurePath = "/management-platform/webpay-qrph-provider-order";
const apiPath = "/v1/management-platform/configuration/webpay-qrph-provider-order";

test.describe("Management Platform WebPay QRPh provider order", () => {
  test("read-only access displays the fixed scope without mutation controls", async ({ page }) => {
    await serveOrder(page, order());
    await page.goto(`${featurePath}?mpScenario=authenticated&mpProviderOrderScenario=read-only`);

    await expect(page.getByRole("heading", { name: "WebPay QRPh provider order" })).toBeVisible();
    await expect(page.getByText("WebPay / QRPh / PHP")).toBeVisible();
    await expect(page.getByTestId("current-provider-order")).toHaveText("PayMongo primary / AUB secondary");
    await expect(page.getByRole("button", { name: "Save provider order" })).toHaveCount(0);
    await expect(page.getByRole("note")).toContainText("read-only access");
  });

  test("administrator reverses the complete pair in one browser-safe mutation", async ({ page }) => {
    const requests: Request[] = [];
    await page.route(`**${apiPath}`, async route => {
      const request = route.request();
      requests.push(request);
      if (request.method() === "PUT") {
        expect(request.postDataJSON()).toEqual({
          primaryProviderCode: "AUB",
          secondaryProviderCode: "PAYMONGO",
          expectedRowVersion: 7
        });
        await route.fulfill({ status: 200, contentType: "application/json", json: order("AUB", 8) });
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", json: order() });
    });

    await page.goto(`${featurePath}?mpScenario=authenticated&mpProviderOrderScenario=manage`);
    await page.getByRole("radio", { name: /AUB primary/ }).check();
    await page.getByRole("button", { name: "Save provider order" }).click();

    await expect(page.getByText(/provider order saved/)).toBeVisible();
    await expect(page.getByTestId("current-provider-order")).toHaveText("AUB primary / PayMongo secondary");
    const mutation = requests.find(request => request.method() === "PUT");
    expect(mutation).toBeTruthy();
    const headerNames = Object.keys(mutation!.headers()).map(name => name.toLowerCase());
    expect(headerNames).not.toContain("authorization");
    expect(headerNames).not.toContain("x-exitpass-permissions");
    expect(headerNames).not.toContain("x-management-platform-permissions");
    expect(headerNames).not.toContain("x-exitpass-user-id");
  });

  test("stale update refreshes authoritative state without retrying", async ({ page }) => {
    let readsBeforeWrite = 0;
    let readsAfterWrite = 0;
    let writes = 0;
    let conflictObserved = false;
    await page.route(`**${apiPath}`, async route => {
      if (route.request().method() === "PUT") {
        writes += 1;
        conflictObserved = true;
        await route.fulfill({ status: 409, contentType: "application/json", json: { errorCode: "PROVIDER_ORDER_VERSION_CONFLICT", message: "The authoritative configuration changed." } });
        return;
      }
      if (conflictObserved) {
        readsAfterWrite += 1;
      } else {
        readsBeforeWrite += 1;
      }
      await route.fulfill({ status: 200, contentType: "application/json", json: conflictObserved ? order("AUB", 9) : order() });
    });

    await page.goto(`${featurePath}?mpScenario=authenticated&mpProviderOrderScenario=manage`);
    await page.getByRole("radio", { name: /AUB primary/ }).check();
    await page.getByRole("button", { name: "Save provider order" }).click();

    await expect(page.getByRole("alert")).toContainText("authoritative value was refreshed");
    await expect(page.getByTestId("current-provider-order")).toHaveText("AUB primary / PayMongo secondary");
    expect(readsBeforeWrite).toBeGreaterThanOrEqual(1);
    expect(readsAfterWrite).toBe(1);
    expect(writes).toBe(1);
  });
});

async function serveOrder(page: Page, value: ReturnType<typeof order>) {
  await page.route(`**${apiPath}`, route => route.fulfill({ status: 200, contentType: "application/json", json: value }));
}

function order(primary: "PAYMONGO" | "AUB" = "PAYMONGO", rowVersion = 7) {
  return {
    scope: "WEBPAY_QRPH",
    channelCode: "WEBPAY",
    paymentMethodCode: "QRPH",
    currencyCode: "PHP",
    primaryProviderCode: primary,
    secondaryProviderCode: primary === "PAYMONGO" ? "AUB" : "PAYMONGO",
    rowVersion,
    updatedAt: "2026-12-02T10:30:00Z",
    updatedBy: "system-administrator"
  };
}
