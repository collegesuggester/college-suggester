# College Suggester — Client Setup Guides

| | |
|---|---|
| **For** | The client (not technical). Sections 1–5 can be forwarded as they are, one at a time, when that step comes up. Section 6 is for the developer only |
| **Date** | 2026-11-29, collected from the setup notes written on the previous development laptop |
| **Related** | [deploy/README.md](../deploy/README.md) (what the developer does on the server) · [02 §7](02-analysis-and-phase-plan.md#7-recommended-tech-stack--architecture--lean-budget-edition-updated-2026-09-11) (why each service was chosen and what it costs) |

Every account belongs to **the client**: their email, their card, their bills. The developer is added as a member and never needs the client's password. Providers change their screens now and then, so button names may differ slightly; if anything looks unclear, send a screenshot.

**Order:** 1 server → 2 domain → 3 Cloudflare → 4 Razorpay (start early: activation takes days) → 5 Firebase (before student sign-in goes live).

---

## 1. Buy the server — Hostinger VPS KVM 1 (about 15 minutes)

Before you start: keep your business email, mobile number and a payment card or UPI ready.

1. **Open Hostinger.** Go to www.hostinger.in and click **VPS** in the top menu (sometimes under Hosting → VPS Hosting).
2. **Choose the plan named KVM 1** (1 vCPU, 4 GB RAM) and click **Choose plan** / **Add to cart**.
   Don't choose Shared hosting, Web hosting, WordPress or Cloud hosting: those can't run this site. It must say **VPS KVM 1**.
3. **Choose how long.** 12 or 24 months costs less per month. Note the **renewal price**, which is usually higher than the first term. Skip the extras (paid backups, extra IPs and similar); our own nightly backups go to Cloudflare.
4. **Create your account** with your own business email, not ours, and a strong password. After buying, turn on two-factor login (Account → Security).
5. **Pay** with your card, UPI or net banking, and keep the invoice.
6. **Set up the server** on the screen Hostinger shows after payment:
   - **Server location:** India if offered, otherwise Singapore.
   - **Operating system:** **Ubuntu 24.04**, the plain one ("Plain OS" / "Operating system only"). Don't choose anything with a panel or app (CloudPanel, cPanel, WordPress, Docker and so on).
   - **Root password:** a strong one, kept in a password manager. Don't send it to anyone, including us.
   - **SSH key:** if this screen appears, skip it for now.
   - **Malware scanner:** the free one is fine.
   - Click **Finish** and wait 5–10 minutes.
7. **Send us only the IP address.** Open Hostinger → VPS → your server, check the status says **Running**, and send the IP address (it looks like `82.112.xx.xx`). We then send you a short "public key" to paste in VPS → Settings → SSH keys, which gives us secure access without you ever sharing a password.

Please keep **auto-renewal on**, so the website never goes offline. Never send your Hostinger or root password on WhatsApp or email.

## 2. Buy the domain

- Buy it in the same Hostinger account, or at GoDaddy or Namecheap. A `.in` or `.com` name usually costs about ₹700–1,200 a year.
- Keep the account in your name and auto-renewal on.
- Don't change any settings after buying: in step 3 we point it to Cloudflare together.

## 3. Cloudflare — security, speed and spam protection (about 10 minutes, free)

Cloudflare protects the website's forms from spam bots, makes the site load faster across India and adds security. The free plan is enough. Do this after the domain is bought.

1. **Create the account** at dash.cloudflare.com/sign-up with your business email and a strong password, then click the link in Cloudflare's email to verify it. Turn on two-factor login: profile icon (top right) → My Profile → Authentication.
2. **Add us as a member:** Manage Account → Members → **Invite**, enter the email address we send you, choose the role **Administrator**, then Continue → Invite.
3. **Add your website:** on the Cloudflare home page click **Add a domain**, type your domain (e.g. `collegesuggester.in`), choose the **Free** plan, and continue. Cloudflare shows two **nameserver** addresses: send us a screenshot of that screen. Don't change anything else; we'll tell you exactly where to enter those two addresses where you bought the domain (2 minutes, and we can do it together on a call).

That's all from your side. We set up the spam protection (Turnstile), security and backups from ours. The account stays in your name, and you can remove our access at any time.

## 4. Razorpay — online payments (start now: activation takes a few days)

Razorpay collects students' payments (UPI, cards, net banking) on our website and sends the money to your bank account. Signing up is free: no setup fee and no yearly fee. Razorpay takes about 2% + GST of each payment and pays the rest into your bank in about 2 working days (current rates: razorpay.com/pricing).

**Part 1 — Create the account (about 10 minutes)**
1. On your computer, open razorpay.com and click **Sign Up**.
2. Enter your business email and mobile number, then the codes (OTP) sent to both.
3. Choose a password and keep it safe. Never share it, or any OTP, with anyone, including us.
4. Answer Razorpay's questions:
   - **Business type:** what your business is registered as (Proprietorship, Partnership, Private Limited, LLP, or "Not yet registered").
   - **Business category:** Education, then the option closest to educational services or counselling.
   - **Website:** our website address (we'll send it).
5. You can stop when it asks for documents.

**Part 2 — Give us access to test mode (2 minutes)**
In test mode no real money moves; we use it to connect and test payments. In the Razorpay Dashboard open **Settings → Team Members → Invite Member**, enter the email we send you, choose the role **Developer** and click **Send Invite**. We then create the keys we need ourselves, so you never have to send any secret.

**Part 3 — Activate real payments (KYC, when your documents are ready)**
In the Dashboard click **Activate Account** and fill in:
- **PAN:** the business PAN, or your personal PAN for a proprietorship
- **Bank account** for the money: account number, IFSC, and a cancelled cheque or bank statement if asked
- **Business proof:** GST certificate if you have one, otherwise another registration (e.g. Udyam/MSME or Shop & Establishment)
- **Address proof** of the business
- **Aadhaar and PAN** of the owner or director

Razorpay usually reviews this in a few working days and may call or email with questions. **Important:** Razorpay also checks the website. It must show **Terms & Conditions, Privacy Policy, Refund & Cancellation Policy and Contact Us** pages before approval, so please send us that wording early.

**Part 4 — Details for payment receipts.** Please send: the legal business name exactly as registered, the registered business address, your GSTIN (or tell us you have no GST), and the support phone number and email to print on receipts.

| When | What to send us |
|---|---|
| Now | Invite us as Developer in Razorpay |
| Now | Legal business name, address, GSTIN (or "no GST"), receipt phone and email |
| Soon | Wording for Terms, Privacy and Refund policy |
| Later | Tell us when Razorpay says "Account activated" |

## 5. Firebase — SMS codes for student login (about 15 minutes)

When a student logs in, they get a 6-digit code by SMS, sent by Google's Firebase. You pay only for SMS actually sent: Google lists the first 10 a day as free, then about ₹6 each, so nearly nothing at our current numbers. Before you start: keep your business Google (Gmail) login and a payment card ready.

1. **Create the project:** go to console.firebase.google.com, sign in with your business Google account, click **Create a project**, name it **College Suggester**, switch Google Analytics off (optional), and click **Create project**.
2. **Turn on pay-as-you-go:** bottom left, click **Upgrade** → choose **Blaze (pay as you go)** → add your card. There's no monthly fee.
3. **Set a spending alert (important):** open console.cloud.google.com/billing → **Budgets & alerts → Create budget** → ₹500 per month, with email alerts at 50%, 90% and 100%.
4. **Turn on phone login:** in Firebase open **Build → Authentication → Get started → Sign-in method → Phone → Enable → Save**. Then **Settings → SMS region policy → Allow → India only → Save**. This blocks SMS fraud from other countries.
5. **Add us:** gear icon ⚙ → **Users and permissions → Add member**, enter the email we send you, role **Editor**.

Please don't download or send any keys or files; we take what we need directly from the project. The project and billing stay in your name.

---

## 6. Developer notes (not for the client)

**Getting accounts created by a non-technical client**
- **Option A (best): the client creates it while you guide them** on a 15-minute screen-share (Google Meet / WhatsApp video). They enter their own card, so no card details are shared, and they own everything from the start.
- **Option B: you create it, then hand it over** — under a Google account made with the client's email, or under your own account with the client added as **Owner** (Project settings → Users and permissions); they accept, add their card, and you can leave the project.

Message to send for Firebase:
> Hi. For student login by mobile OTP we need a Google Firebase project in your name. Creating it is free. Google lists the first 10 SMS a day as free, then about ₹6 each, so nearly nothing for us at first. You will need to add a card, and we will set a spending alert so it can never surprise you. It takes about 15 minutes. When would you like a quick video call so I can guide you?

**Before sending:** fill in the developer email used for invites (one used for this project only, e.g. the `collegesuggester` account), and check the current India SMS price on Firebase's pricing page.

**Keys and secrets**
- Each service's keys are needed only when we reach that feature: Turnstile and Resend before launch, Razorpay test keys for checkout testing, live keys only after KYC, Firebase before student sign-in goes live.
- Keys go in the local `.env` (development) or the server's environment file (deploy/README §5) — **never** in git, chat or email.
- **Turnstile:** in Cloudflare → Turnstile → **Add widget**: name "College Suggester", hostnames = the domain, the staging subdomain and `localhost`, mode **Managed** → Create → copy the **Site Key** (public: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`) and **Secret Key** (server only: `TURNSTILE_SECRET_KEY`). Until then the site skips the check; rate limiting and validation still apply.
- **Razorpay:** test keys (`rzp_test_…`) are enough to build and test checkout. After the site is live on its domain, register the webhook (Settings → Webhooks → `https://<domain>/api/payments/razorpay/webhook`, events `payment.captured`, `payment.failed`, `order.paid`; see `.env.example`). After KYC approval, swap the test keys for live keys on the server.

**Still waiting on the client (as of 2026-11-29)**
- KVM 1 server and the domain — everything live depends on these
- Contact numbers, WhatsApp, email; the legal texts (Terms, Privacy, Refund, Contact)
- Turnstile and Resend keys
- University data: placement figures and recruiter lists for the Top-20, the real JEE cutoffs, and **BMS University (#19) confirmed**
- A clean **SVG** version of the logo
