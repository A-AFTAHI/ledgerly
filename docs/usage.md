# Usage

Once the stack is running at http://localhost:8080:

- Sign in with one of the seeded accounts (see the README for test accounts).
- Create customers and invoices, export or share them.
- Submit expenses and run them through the approval workflow.
- Manage your team, roles, and organization settings.

Outgoing email (invoices, password resets, invitations) is captured by Mailpit
at http://localhost:8025 — nothing leaves your machine.

## API

- REST: `http://localhost:8080/api/v1`
- GraphQL: `http://localhost:8080/graphql`

API keys are managed from organization settings.
