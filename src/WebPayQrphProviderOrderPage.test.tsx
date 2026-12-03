import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WebPayQrphProviderOrderPage } from "./WebPayQrphProviderOrderPage";
import type { WebPayQrphProviderOrder, WebPayQrphProviderOrderClient } from "./webPayQrphProviderOrder";

const currentOrder: WebPayQrphProviderOrder = {
  scope: "WEBPAY_QRPH",
  channelCode: "WEBPAY",
  paymentMethodCode: "QRPH",
  currencyCode: "PHP",
  primaryProviderCode: "PAYMONGO",
  secondaryProviderCode: "AUB",
  rowVersion: 7,
  updatedAt: "2026-12-02T10:30:00Z",
  updatedBy: "system-administrator"
};

describe("WebPayQrphProviderOrderPage", () => {
  it("shows authoritative scope and order without mutation controls to read-only users", async () => {
    render(<WebPayQrphProviderOrderPage client={client()} canManage={false} />);

    expect(await screen.findByText("WebPay / QRPh / PHP")).toBeInTheDocument();
    expect(screen.getByTestId("current-provider-order")).toHaveTextContent("PayMongo primary / AUB secondary");
    expect(screen.getByRole("radio", { name: /PayMongo primary/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save provider order" })).not.toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/read-only access/);
  });

  it("saves the complete reversed pair with the authoritative version", async () => {
    const api = client({
      update: vi.fn().mockResolvedValue({ ...currentOrder, primaryProviderCode: "AUB", secondaryProviderCode: "PAYMONGO", rowVersion: 8 })
    });
    const user = userEvent.setup();
    render(<WebPayQrphProviderOrderPage client={api} canManage />);
    await screen.findByText("WebPay / QRPh / PHP");

    await user.click(screen.getByRole("radio", { name: /AUB primary/ }));
    await user.click(screen.getByRole("button", { name: "Save provider order" }));

    await waitFor(() => expect(api.update).toHaveBeenCalledWith({
      primaryProviderCode: "AUB",
      secondaryProviderCode: "PAYMONGO",
      expectedRowVersion: 7
    }));
    expect(await screen.findByText(/provider order saved/)).toBeInTheDocument();
    expect(screen.getByTestId("current-provider-order")).toHaveTextContent("AUB primary / PayMongo secondary");
  });

  it("prevents duplicate submissions while a save is pending", async () => {
    let resolve!: (value: WebPayQrphProviderOrder) => void;
    const pending = new Promise<WebPayQrphProviderOrder>(resolver => { resolve = resolver; });
    const api = client({ update: vi.fn().mockReturnValue(pending) });
    const user = userEvent.setup();
    render(<WebPayQrphProviderOrderPage client={api} canManage />);
    await screen.findByText("WebPay / QRPh / PHP");
    await user.click(screen.getByRole("radio", { name: /AUB primary/ }));
    const save = screen.getByRole("button", { name: "Save provider order" });

    fireEvent.click(save);
    fireEvent.click(save);
    expect(api.update).toHaveBeenCalledOnce();
    resolve({ ...currentOrder, primaryProviderCode: "AUB", secondaryProviderCode: "PAYMONGO", rowVersion: 8 });
    await screen.findByText(/provider order saved/);
  });

  it("refreshes authoritative state after an optimistic-concurrency conflict without retrying", async () => {
    const refreshed = { ...currentOrder, primaryProviderCode: "AUB" as const, secondaryProviderCode: "PAYMONGO" as const, rowVersion: 9 };
    const read = vi.fn().mockResolvedValueOnce(currentOrder).mockResolvedValueOnce(refreshed);
    const update = vi.fn().mockRejectedValue(uiError("conflict", false));
    const user = userEvent.setup();
    render(<WebPayQrphProviderOrderPage client={client({ read, update })} canManage />);
    await screen.findByText("WebPay / QRPh / PHP");
    await user.click(screen.getByRole("radio", { name: /AUB primary/ }));
    await user.click(screen.getByRole("button", { name: "Save provider order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/authoritative value was refreshed/);
    expect(read).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledOnce();
    expect(screen.getByTestId("current-provider-order")).toHaveTextContent("AUB primary / PayMongo secondary");
  });

  it("blocks another save after an uncertain mutation until authoritative refresh succeeds", async () => {
    const updated = { ...currentOrder, primaryProviderCode: "AUB" as const, secondaryProviderCode: "PAYMONGO" as const, rowVersion: 8 };
    const read = vi.fn().mockResolvedValue(currentOrder);
    const update = vi.fn().mockRejectedValueOnce(uiError("timeout", true)).mockResolvedValueOnce(updated);
    const user = userEvent.setup();
    render(<WebPayQrphProviderOrderPage client={client({ read, update })} canManage />);
    await screen.findByText("WebPay / QRPh / PHP");
    await user.click(screen.getByRole("radio", { name: /AUB primary/ }));
    const save = screen.getByRole("button", { name: "Save provider order" });
    await user.click(save);

    expect(await screen.findByRole("alert")).toHaveTextContent(/Result uncertain/);
    expect(save).toBeDisabled();
    expect(screen.getByRole("note")).toHaveTextContent(/Saving is blocked/);
    fireEvent.click(save);
    expect(read).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    const aubPrimary = screen.getByRole("radio", { name: /AUB primary/ });
    await waitFor(() => expect(aubPrimary).toBeEnabled());
    await user.click(aubPrimary);
    const refreshedSave = screen.getByRole("button", { name: "Save provider order" });
    expect(refreshedSave).toBeEnabled();
    await user.click(refreshedSave);
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  });

  it("blocks another save when conflict readback fails until a later refresh succeeds", async () => {
    const updated = { ...currentOrder, primaryProviderCode: "AUB" as const, secondaryProviderCode: "PAYMONGO" as const, rowVersion: 9 };
    const read = vi.fn()
      .mockResolvedValueOnce(currentOrder)
      .mockRejectedValueOnce(new Error("Authoritative readback unavailable."))
      .mockResolvedValueOnce(currentOrder);
    const update = vi.fn().mockRejectedValueOnce(uiError("conflict", false)).mockResolvedValueOnce(updated);
    const user = userEvent.setup();
    render(<WebPayQrphProviderOrderPage client={client({ read, update })} canManage />);
    await screen.findByText("WebPay / QRPh / PHP");
    await user.click(screen.getByRole("radio", { name: /AUB primary/ }));
    const save = screen.getByRole("button", { name: "Save provider order" });
    await user.click(save);

    expect(await screen.findByRole("alert")).toHaveTextContent(/authoritative readback failed/);
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(update).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
    const aubPrimary = screen.getByRole("radio", { name: /AUB primary/ });
    await waitFor(() => expect(aubPrimary).toBeEnabled());
    await user.click(aubPrimary);
    const refreshedSave = screen.getByRole("button", { name: "Save provider order" });
    expect(refreshedSave).toBeEnabled();
    await user.click(refreshedSave);
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  });
});

function client(overrides: Partial<WebPayQrphProviderOrderClient> = {}): WebPayQrphProviderOrderClient {
  return {
    read: vi.fn().mockResolvedValue(currentOrder),
    update: vi.fn().mockResolvedValue(currentOrder),
    ...overrides
  };
}

function uiError(kind: "conflict" | "timeout", mutationUncertain: boolean) {
  return { kind, code: "TEST", message: "Request failed safely.", retryable: false, mutationUncertain };
}
