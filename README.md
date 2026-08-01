# SkyNet — API (Phase 2)

NestJS + PostgreSQL/Prisma backend for SkyNet. This is **Phase 2** — the API
that [[skynet-web-phase1]] calls via `NEXT_PUBLIC_API_URL`. Phase 3 (admin
dashboard) is next.

## What's real

- **Auth**: register, login, JWT (7-day bearer tokens), transaction PIN
  (bcrypt-hashed, separate from login password), Google OAuth strategy.
  Every auth event — including failed logins and failed registrations — is
  audit-logged with IP address.
- **Wallet ledger**: `credit()` and `debit()` in `wallet.service.ts` are
  written to be safe under concurrency — `debit()` uses a conditional
  `updateMany` (`balance >= amount`) inside a transaction, so two
  simultaneous debits against a thin balance can't both succeed and
  overdraw the wallet. Every credit/debit produces a `Transaction` row with
  `balanceBefore`/`balanceAfter` for a full audit trail.
- **Payments**: real Paystack, Flutterwave and Monnify integration code —
  actual transaction-initialization calls to each provider's API, and real
  webhook signature verification per each provider's documented scheme
  (Paystack: HMAC-SHA512 over the raw body; Flutterwave: static
  `verif-hash` header compared in constant time; Monnify: HMAC-SHA512 over
  the raw body). Webhook processing is idempotent — a duplicate webhook for
  a reference that's already been credited is a no-op, not a double credit.
- **VTU purchase flow**: for all 11 categories (airtime, data, electricity,
  cable TV, education, internet, betting, government, gift cards, bulk SMS,
  recharge card printing) — verifies the transaction PIN, debits the
  wallet, attempts fulfillment, and **automatically reverses the debit**
  with an audited compensating transaction if fulfillment fails, rather
  than either losing the user's money or pretending the purchase succeeded.
- **Reseller / affiliate**: apply/approve flow, wholesale pricing field,
  referral tracking via `referredById`, commission payout that credits the
  wallet and audit-logs the withdrawal.
- Global helmet, CORS allowlist, rate limiting (120 req/min/IP via
  `@nestjs/throttler`), class-validator on every DTO, role-based guards.

## What's intentionally stubbed, not silently faked

- **VTU fulfillment itself** (`src/services-vtu/providers/vtu-aggregator.client.ts`):
  no real aggregator (VTpass, ClubKonnect, Reloadly, or a direct telco/DisCo
  deal) was contracted for this build. `fulfill()` throws a clear error
  rather than returning a fake success — and the wallet-debit/refund flow
  around it is real, so the money-safety logic is fully testable once you
  plug in a real aggregator. The integration point and an example request
  shape are documented in that file.
- **KYC (BVN/NIN verification)**: not implemented. This needs a licensed
  verification provider and regulatory sign-off — it shouldn't be mocked in
  a fintech context. `kycTier` exists on the `User` model as a placeholder
  for when that's wired up.
- **Email/SMS delivery** (verification emails, OTPs, webhook failure
  alerts): call sites are commented (`// In production: send a
  verification email here`) rather than wired to a real provider.

## Sandbox limitation (documented, not hidden)

`prisma generate` cannot run in this sandbox — `binaries.prisma.sh` is
blocked by network egress rules here (confirmed with
`PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1` too; the engine binary fetch
itself is blocked, not just the checksum). This means `@prisma/client`'s
generated types (enums like `Role`, `TransactionType`, and the `Prisma`
namespace) don't exist in this sandbox. Running `npx tsc --noEmit` here
produces exactly 16 errors, and **every one** traces to that — `Module
"@prisma/client" has no exported member 'Role'/'TransactionType'/etc` — none
trace to application logic. Run `npx prisma generate` on your own machine
or CI (where `binaries.prisma.sh` isn't blocked) and these resolve
immediately.

## Getting started

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run seed        # baseline pricing for a few networks/billers
npm run start:dev
```

## Deployment

Deploys to Render, Railway, or Google Cloud Run as a standard Node/NestJS
service. Run `npx prisma migrate deploy` as part of your deploy step, set
`DATABASE_URL` to a managed Postgres instance, and set the provider/
aggregator env vars listed in `.env.example` for whichever services you've
actually contracted.

## API reference

All routes are prefixed `/v1` except `/health`. See the frontend's
`app/developers/page.tsx` for a matching high-level endpoint list.

## Suggested next phase

**Admin dashboard** (Phase 3) — separate Next.js app for managing users,
wallets, service pricing (writes to `ServicePricing`), reseller/affiliate
approvals, support tickets, and the audit log — matching the web → api →
admin pattern used on prior builds.
