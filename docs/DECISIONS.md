# Decisions confirmed by the client

Date: 2026-12-03. These override the defaults in `PROJECT_BRIEF.md` where they differ.

| # | Topic | Decision |
|---|---|---|
| 1 | Report | Keep the company's own move-in PDFs (`assets/pdf-templates/move-in-en.pdf`, `move-in-fr.pdf`), filled in and signed, instead of a newly designed report. |
| 2 | Form content | Keep the current form exactly: tenant details, the same 9 appliances with condition + comment + optional photos/videos, mandatory walkthrough video, tenant signature, landlord countersignature. No room-by-room template for now. |
| 3 | Languages | English and French throughout (form, emails, PDFs, admin). |
| 4 | Media limits | In-form recording up to about 300–400 MB; uploaded files up to 1 GB. |
| 5 | Access | Invite links only (the boss creates a personal link per tenant). No public form. |
| 6 | Google account | `vatsalharkhani3@gmail.com` owns the Google Cloud project, Drive files, Sheet and sends the emails (has Gmail and large storage). |
| 7 | Admin login | The boss signs in with his Google account (b.chandarealtyinc@hotmail.com); notifications go to that address. |
| 8 | Hosting | Free tiers only: Render (backend + admin), Cloudflare Pages (public form), GitHub. |

The working Google Apps Script version is kept in `legacy/apps-script/` as the functional reference and stays in use until the new system passes a real end-to-end test.
