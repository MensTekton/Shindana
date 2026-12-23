# Shindana web application

The Bluehost build is a PHP 8 and MySQL application for ordinary web requests. The office and remote staff use the same MySQL record store through the web API. The future desktop client must sign in to this API rather than keep separate records.

## Production readiness

The Bluehost Shared build leaves identity-document and other restricted-data submission endpoints disabled in its server configuration.

## Available workflows

- Customer registration, password sign-in, authenticator MFA, profile and multi-asset records.
- Sign-in recovery through a one-use password reset link sent to the account email. Links expire after 30 minutes, are rate-limited, do not reveal whether an account exists, and do not bypass authenticator MFA. The additive `migration-password-reset.sql` must be imported once before enabling this flow. Configure `mail_from` in the private `config.php` to an email sender allowed by the Bluehost account; PHP mail delivery must be confirmed with the mailbox provider.
- Guided auto intake with one saved record per vehicle and driver. It captures vehicle year/make/model, mileage/use/ownership, garaging ZIP only when different from the saved profile, driving experience, defensive-driving/student status, reported tickets/points/loss counts, prior coverage, and requested coverage preferences. Quote requests link the saved assets instead of asking for their details again.
- Personal and commercial quote requests, employee review, manual carrier options, and status updates. Carrier and state applications can require more questions; licensed staff must confirm any carrier-specific additions before relying on an intake as complete.
- Incident reporting and staff escalation status.
- Customer help tickets with encrypted portal messages and five-second page polling.
- Customer-started voice or video calls. Customers approve browser microphone/camera access; staff can answer only with the `support:video` permission. Either participant can end a call. Tracks are stopped when the call closes. Calls expire after 20 minutes.
- Customer-started screen sharing and staff-requested mouse/keyboard assistance within the Shindana browser page. A customer must approve each request and can stop it at any time. Staff need both `support:video` and `support:remote-control`; administrators can grant these permissions. Browser control cannot operate the operating system or other apps.
- Admin staff accounts, permissions, announcements, timeout settings, audit records with actor, email, IP, and timestamp; timestamped notes; cash/financing preference requests and manually recorded receipts.
- Staff receipt and payment-record page with paid/unpaid status, convenience-charge line, customer attachment, print/save-as-PDF view, and generated confirmation number when payment is recorded as paid. A shared database registry enforces uniqueness across Shindana-generated confirmations and provider-supplied references, including references entered before a payment is marked paid. The additive schema repairs any duplicate legacy quote receipt numbers before registering them. The page records staff-entered payments; it does not charge cards or transfer funds.
- English and Spanish customer interface.

Voice/video signaling uses the PHP API and encrypted call descriptions. Calls on a shared office LAN can connect directly. Calls between separate internet networks usually need a TURN relay. Bluehost Shared cannot host that relay. An administrator must choose and configure a separate approved relay provider before relying on home-to-office calls. The private `config.php` supports coturn REST short-lived credentials through `webrtc_turn`; it does not include a provider or credentials.

## Still requires implementation or approval

Carrier rating and binding, payment processing, document malware scanning and secure storage, production retention/deletion jobs, managed backups and recovery drills, background AI assistance, external LLM access, operating-system-wide remote computer control, and independent legal/compliance approval are not provided by this PHP build. The portal does not make coverage recommendations or decisions.

## Bluehost deployment and updates

1. Preserve the live database and private `config.php`. Back up both before each update.
2. Upload application files to the `/public_html/shindana/` document root. Keep `.htaccess` active and never publish `config.php`.
3. For the password reset flow, import `migration-password-reset.sql` into `toddlove_shindana`. For support, payment-record, and confirmation-number features, import the additive `schema.sql`; the new tables use `CREATE TABLE IF NOT EXISTS` and preserve existing customer data.
4. Keep HTTPS enabled. Sign in with an administrator, then grant `Answer voice/video calls` only to staff who should answer help calls.
5. If Shindana provisions a coturn-compatible relay, add its TURN URLs, shared secret, and credential lifetime to the private `config.php`. The API creates short-lived browser credentials; the secret remains server-side.

The local `config.php` contains secrets and is git-ignored. It must never be included in public downloads, chat, screenshots, or source control. This folder does not include its database password.
