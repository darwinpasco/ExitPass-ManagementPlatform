import { useEffect, useRef, useState } from "react";
import type { ManagementPlatformUiError } from "./types";
import type {
  WebPayQrphProviderCode,
  WebPayQrphProviderOrder,
  WebPayQrphProviderOrderClient
} from "./webPayQrphProviderOrder";

export function WebPayQrphProviderOrderPage({ client, canManage }: { client: WebPayQrphProviderOrderClient; canManage: boolean }) {
  const [current, setCurrent] = useState<WebPayQrphProviderOrder>();
  const [selectedPrimary, setSelectedPrimary] = useState<WebPayQrphProviderCode>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authoritativeReadbackRequired, setAuthoritativeReadbackRequired] = useState(false);
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const mutationInFlight = useRef(false);

  async function readAuthoritativeState() {
    setLoading(true);
    setError(undefined);
    setMessage(undefined);
    try {
      const value = await client.read();
      setCurrent(value);
      setSelectedPrimary(value.primaryProviderCode);
      setAuthoritativeReadbackRequired(false);
    } catch (reason) {
      setError(readErrorMessage(reason, "The provider order could not be loaded."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void readAuthoritativeState(); }, []);

  async function save() {
    if (!canManage || !current || !selectedPrimary || authoritativeReadbackRequired || mutationInFlight.current) return;
    mutationInFlight.current = true;
    setSaving(true);
    setError(undefined);
    setMessage(undefined);
    const secondaryProviderCode: WebPayQrphProviderCode = selectedPrimary === "PAYMONGO" ? "AUB" : "PAYMONGO";

    try {
      const updated = await client.update({
        primaryProviderCode: selectedPrimary,
        secondaryProviderCode,
        expectedRowVersion: current.rowVersion
      });
      setCurrent(updated);
      setSelectedPrimary(updated.primaryProviderCode);
      setAuthoritativeReadbackRequired(false);
      setMessage("WebPay QRPh provider order saved. New attempts will use the updated order.");
    } catch (reason) {
      if (isUiError(reason) && reason.kind === "conflict") {
        try {
          const refreshed = await client.read();
          setCurrent(refreshed);
          setSelectedPrimary(refreshed.primaryProviderCode);
          setAuthoritativeReadbackRequired(false);
          setError("The provider order changed before this save. The authoritative value was refreshed; review it before saving again.");
        } catch (readReason) {
          setAuthoritativeReadbackRequired(true);
          setError(`The provider order changed before this save, and authoritative readback failed. ${readErrorMessage(readReason, "Refresh before retrying.")}`);
        }
      } else if (isUiError(reason) && reason.mutationUncertain) {
        setAuthoritativeReadbackRequired(true);
        setError("Result uncertain. Refresh the authoritative provider order before trying another save.");
      } else {
        setError(readErrorMessage(reason, "The provider order could not be saved."));
      }
    } finally {
      mutationInFlight.current = false;
      setSaving(false);
    }
  }

  const unchanged = current?.primaryProviderCode === selectedPrimary;
  return <section className="contentPanel" aria-labelledby="webpay-qrph-provider-order-heading">
    <div className="panelHeader"><div><p className="eyebrow">Payment configuration</p><h2 id="webpay-qrph-provider-order-heading">WebPay QRPh provider order</h2><p>Choose the primary and secondary provider used for new WebPay QRPh payment attempts.</p></div><button className="secondaryButton" type="button" disabled={loading || saving} onClick={() => void readAuthoritativeState()}>Refresh</button></div>
    {loading && <p role="status">Loading the authoritative WebPay QRPh provider order...</p>}
    {error && <p role="alert" className="errorText">{error}</p>}
    {message && <p role="status" className="successText">{message}</p>}
    {!loading && current && <>
      <dl className="detailList">
        <div><dt>Scope</dt><dd>WebPay / QRPh / PHP</dd></div>
        <div><dt>Current order</dt><dd data-testid="current-provider-order">{providerLabel(current.primaryProviderCode)} primary / {providerLabel(current.secondaryProviderCode)} secondary</dd></div>
        <div><dt>Configuration version</dt><dd>{current.rowVersion}</dd></div>
        <div><dt>Updated</dt><dd>{formatTimestamp(current.updatedAt)}{current.updatedBy ? ` by ${current.updatedBy}` : ""}</dd></div>
      </dl>
      <fieldset disabled={!canManage || saving || authoritativeReadbackRequired}><legend>Provider order for new attempts</legend>
        <label><input type="radio" name="webpay-qrph-provider-order" value="PAYMONGO" checked={selectedPrimary === "PAYMONGO"} onChange={() => setSelectedPrimary("PAYMONGO")} /> PayMongo primary / AUB secondary</label>
        <label><input type="radio" name="webpay-qrph-provider-order" value="AUB" checked={selectedPrimary === "AUB"} onChange={() => setSelectedPrimary("AUB")} /> AUB primary / PayMongo secondary</label>
      </fieldset>
      <p>Changes apply only to new WebPay QRPh attempts. Existing provider orders retain their original provider and merchant binding.</p>
      {!canManage && <p role="note">You have read-only access. A system administrator must save provider-order changes.</p>}
      {canManage && authoritativeReadbackRequired && <p role="note">Saving is blocked until Refresh completes an authoritative readback.</p>}
      {canManage && <button className="primaryButton" type="button" disabled={saving || unchanged || authoritativeReadbackRequired} onClick={() => void save()}>{saving ? "Saving provider order..." : "Save provider order"}</button>}
    </>}
  </section>;
}

function providerLabel(provider: WebPayQrphProviderCode): string { return provider === "PAYMONGO" ? "PayMongo" : "AUB"; }
function formatTimestamp(value: string): string { return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }
function isUiError(value: unknown): value is ManagementPlatformUiError { return typeof value === "object" && value !== null && "kind" in value && "mutationUncertain" in value; }
function readErrorMessage(reason: unknown, fallback: string): string {
  if (reason instanceof Error && reason.message.trim()) return reason.message;
  if (isUiError(reason) && typeof reason.message === "string" && reason.message.trim()) return reason.message;
  return fallback;
}
