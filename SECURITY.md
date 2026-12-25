# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `2.x` | Yes |
| `< 2.0` | No |

## Reporting a Vulnerability

Please **do not** open a public issue to report a security vulnerability.

Report vulnerabilities privately through GitHub Security Advisories:

- [Open a private security advisory](https://github.com/maatthieu/oracle/security/advisories/new)

When reporting, please include:

- A clear description of the vulnerability and its potential impact.
- Steps to reproduce the issue (or a minimal proof of concept).
- Affected component (`backend/` or `frontend/`), version, and environment.

The maintainer will acknowledge receipt as soon as possible and coordinate a fix
and disclosure timeline with you.

## Security Architecture Notes

- The backend proxy strictly validates all incoming query parameters (dates,
  zoom levels, tile coordinates, station modes, accumulation ids, and viewport
  bounds) before constructing upstream requests.
- Upstream destinations are hardcoded to allowlisted Meteociel endpoints only
  (`modeles14.meteociel.fr`, `modeles7.meteociel.fr`, and `www.meteociel.fr`),
  preventing arbitrary SSRF.
- All outbound upstream requests enforce explicit `AbortSignal.timeout(...)`
  deadlines.
- The application stores no user accounts, credentials, API keys, or secrets,
  and binds to `127.0.0.1` by default.
