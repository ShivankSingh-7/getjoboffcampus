# Owner Pre-Launch Checklist

Complete these items before deploying to production or publishing live listings:

- [ ] **Rotate credentials:** Rotate any previously exposed MongoDB Atlas or Cloudinary keys.
- [ ] **Final domain:** Set `PUBLIC_SITE_URL`, `FRONTEND_ORIGIN`, and `NEXT_PUBLIC_SITE_URL` to your HTTPS production domain.
- [ ] **Secrets:** Generate distinct 48+ byte random secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
- [ ] **Three admin accounts:** Supply 3 individual team emails & strong passwords (12+ chars) and run `npm run provision:admins`.
- [ ] **Cloudinary PDF delivery:** Enable *Allow delivery of PDF and ZIP files* in Cloudinary Security settings.
- [ ] **Community URLs:** Add verified YouTube and Instagram URLs in Admin → Settings (WhatsApp and Telegram starting URLs are pre-populated; verify before launch).
- [ ] **Contact email:** Set public editorial email in Admin → Settings.
- [ ] **Legal review:** Review and finalize `/privacy`, `/terms`, and `/disclaimer`.
- [ ] **Search Console:** Verify domain ownership and submit `/sitemap.xml`.
- [ ] **Optional integrations:** Leave `EMAIL_ENABLED=false` and `ADSENSE_ENABLED=false` until configured and approved.
- [ ] **Blogger migration:** Supply old Blogger URL inventory to configure 301 redirects.
