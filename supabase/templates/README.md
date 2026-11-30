# STAGELESS auth email templates

Branded HTML for Supabase Auth emails. Paste each file into the Supabase dashboard (Authentication → Emails → Templates). They are not applied automatically, because this repo has no `supabase/config.toml`.

| File | Dashboard template | Subject suggestion | Delivers |
| --- | --- | --- | --- |
| `confirmation.html` | Confirm sign up | Confirm your STAGELESS email | link |
| `confirmation_code.html` | Confirm sign up (instead of `confirmation.html`) | Your STAGELESS sign-up code | 6-digit code (`{{ .Token }}`) |
| `recovery.html` | Reset password | Your STAGELESS password reset code | 6-digit code (`{{ .Token }}`) |
| `magic_link.html` | Magic link | Sign in to STAGELESS | link |
| `invite.html` | Invite user | You're invited to STAGELESS | link |
| `email_change.html` | Change email address | Confirm your new STAGELESS email | link |
| `reauthentication.html` | Reauthentication | Your STAGELESS verification code | code |

`recovery.html` uses a code because the app resets passwords with `supabase.auth.verifyOtp({ type: 'recovery' })` (see `src/components/auth/AuthPage.tsx`).

Every template is built from the app's authentication card, measured from the running login screen: the STAGELESS wordmark image, the heading in the studio header's STAGELESS Modular page-heading style, STAGELESS Sans text, the card's border and HUD corners, and either the code shown as the app's field (label plus underline input: `confirmation_code`, `recovery`, `reauthentication`) or a full-width button in the app's primary style, the same as the login screen's **Log In** (`.auth-submit`), with the link repeated underneath (`confirmation`, `magic_link`, `invite`, `email_change`). Colours are the app's translucent values pre-blended to solid hex, because many mail clients drop `rgba()`. The one deliberate difference: the code is set at 26px (the app's field value is 11px) so it can be read at a glance.

**Hosted assets.** The templates load the wordmark from `https://app.stagelessstudio.com/stageless_wordmark.png` (live) and the fonts from `https://app.stagelessstudio.com/email/fonts/` (`public/email/fonts/`: stable, unhashed copies of STAGELESS Sans Light and Bold and STAGELESS Modular, because the app's own font URLs change with every build). Deploy the web app with `public/email/fonts/` before pasting them. Apple Mail and iOS Mail show the brand fonts; Gmail and Outlook do not load web fonts and show Helvetica Neue / Arial instead, with the same layout and colours. **Do not paste `confirmation_code.html` yet:** the app's sign-up screen still tells testers to click a link and has no field for a code. Only one *Confirm sign up* template can be active, so switch from `confirmation.html` to `confirmation_code.html` in the same release as the app's code-entry screen (`supabase.auth.verifyOtp({ type: 'email' })`). Also set the sender name to STAGELESS under Authentication → SMTP Settings.
