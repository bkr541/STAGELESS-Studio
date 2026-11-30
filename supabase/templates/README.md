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

`confirmation_code.html` and `recovery.html` are a matched pair: the code in large monospace type, the account it was sent to (`{{ .Email }}`), and a reminder never to share it. **Do not paste `confirmation_code.html` yet:** the app's sign-up screen still tells testers to click a link and has no field for a code. Only one *Confirm sign up* template can be active, so switch from `confirmation.html` to `confirmation_code.html` in the same release as the app's code-entry screen (`supabase.auth.verifyOtp({ type: 'email' })`).

The wordmark is styled text, not an image, so the emails need no hosted assets. Also set the sender name to STAGELESS under Authentication → SMTP Settings.
