# Auth email templates

Supabase → Authentication → Emails → Templates (needs custom SMTP, see docs/CLOUD.md):

| Template       | Subject                      | Body                  |
| -------------- | ---------------------------- | --------------------- |
| Confirm signup | `Your WordNest code`         | `confirm-signup.html` |
| Magic Link     | `Your WordNest sign-in code` | `magic-link.html`     |

`logo.png` must be online for email apps to show it: upload it next to the privacy policy on
GitHub Pages (`https://ilyasilyasm2024.github.io/wordnest-privacy/logo.png`). Regenerate it from
`assets/images/icon.png` if the logo changes.
