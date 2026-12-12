# Security checklist
- JWT secret must be long, random and stored outside source control.
- Replace demo login with hashed-password database accounts and refresh-token rotation/revocation.
- Enforce tenant, branch, department, warehouse and resource scope in every repository query.
- Keep audit records append-only and avoid storing secrets or unnecessary personal data.
- Validate every request server-side; cap payload size and rate-limit endpoints.
- Configure CORS to exact production origins and use HTTPS.
- Add CSRF protection if moving auth to cookies; use secure, HttpOnly, SameSite cookies.
- Use managed secret storage, encrypted backups, restore drills and dependency scanning.
