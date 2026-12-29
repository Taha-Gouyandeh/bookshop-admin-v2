# Mahdi Bookshop v2 working agreement

- Work in bookshop-admin-v2. Keep ../bookshop_admin read-only, including dependencies, generated output and Git state. Use it to understand behavior. Design v2 independently.
- Read docs/PROGRESS.md, docs/MIGRATION_PLAN.md and docs/API_CONTRACTS.md before changes. This baseline is documentation only. Begin implementation when requested.
- Write documentation, comments, commits and responses in English. Provide Persian and English UI strings and test both directions.
- Build a fully client-side React SPA. Ship only static files for Nginx. Exclude Next.js, server rendering, BFFs, custom application servers and production Node.js.
- Preserve the existing NestJS contract. Trace each call to evidence. Record discrepancies and verify uncertain behavior before changing serialization or enabling writes. Never substitute sample data for missing production functionality.
- Keep secrets, live credentials, personal records and unredacted response captures out of source, logs and fixtures. Follow docs/SECURITY.md.
- For future changes, test affected flows, errors, authorization, localization and deep links. Update both migration checklists and progress with evidence and outstanding risks. Report tests actually run.
