# Integration Hub

Principle (V4 §09): implement now, connect later. Every integration gets a card, setup wizard, masked credential field, save/test, sandbox (mock) mode, health, usage, logs and a disable control. Mock results are labelled as mock and never shown as live success. Provider hosts and config schemas are allowlisted; no arbitrary URLs or scripts.

Lifecycle: `disabled → setup_required → test_mode → ready → enabled → degraded/disabled`. "Enabled" (desired state) is stored separately from provider readiness and operational health.

| Connector | Default | Built in Phase 6 | Live later requires | Fallback |
|---|---|---|---|---|
| SMS receipt (not OTP) | OFF | SmsAdapter + mock, outbox, BDT budget/segments, consent, test send, logs | provider contract, sender ID approval, credits, real test | QR / print; sale never fails |
| Barcode | OFF | code→product/unit mapping, keyboard-wedge listener, camera adapter, scan test | tested scanners/cameras | manual search |
| Thermal printer / drawer | OFF | 58/80 mm receipt CSS, preview, PrintAdapter mock, bridge contract | driver or trusted local bridge | browser print |
| Card terminal / gateway | OFF | payment attempts, PaymentAdapter mock, webhook contract | merchant account, certified API, signed webhooks | manual payment (unverified) |
| Customer display | OFF | scoped short-lived pairing token | real device test | none needed |
| OCR | OFF | upload + mock draft + review form | provider + privacy review | manual entry |
| AI assistant / voice | OFF | read-only query registry, adapters, budgets, mock | approved provider | typed search |
| IoT temperature | LATER | contract + mock readings | validated sensors | manual log |

Contracts (from V4, to be implemented in `src/integrations/contracts/`):

```ts
type Result = { state: "accepted" | "confirmed" | "failed" | "unknown"; externalId?: string; code?: string };
interface SmsAdapter { testConnection(): Promise<Result>; send(i: { to: string; body: string; requestId: string }): Promise<Result>; status?(id: string): Promise<Result>; balance?(): Promise<{ credits: number }> }
interface PrintAdapter { capabilities(): Promise<{ widths: number[]; statusFeedback: boolean }>; print(i: { jobId: string; receiptId: string; format: "58mm" | "80mm" | "A4" }): Promise<Result> }
interface PaymentAdapter { initiate(i: { attemptId: string; amount: string; currency: "BDT" }): Promise<Result>; reconcile(externalId: string): Promise<Result> }
interface BarcodeAdapter { start(onCode: (code: string) => void): Promise<void>; stop(): Promise<void> }
```

No subscription, credit purchase or paid API request will be made without the owner's explicit approval.
