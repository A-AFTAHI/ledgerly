# Contributing

Thanks for helping improve Ledgerly as a security-testing lab.

## Ground rules

Ledgerly is meant to read like a real, imperfect production application. To keep
it useful as a benchmark:

- **Keep scenarios realistic.** New behavior should look like something a small
  team would plausibly ship. Most code should be correct; weaknesses should
  arise from ordinary mistakes, not contrived setups.
- **Do not label or hint at weaknesses.** Code, comments, identifiers, commit
  messages, branch names, UI text, and docs must not point at where a problem
  lives or that one exists. No "vuln", "insecure", "exploit", "TODO security",
  or similar markers.
- **Keep the layout clean.** Application code goes under `app/`. Infrastructure,
  seed data, tests, and scripts stay in their own top-level folders. Shipped
  code under `app/` must not import from `seed/`, `tests/`, or `infra/`.
- **Each service owns its dependencies.** Keep a `package.json` (and lockfile)
  per service so analysis tools resolve them correctly.
- **Stay local and offline.** No cloud services, no outbound network calls
  beyond the Docker network, no telemetry.

## Development

```bash
make up       # build and start
make reset    # wipe data and re-seed
make down     # stop
```

## Pull requests

Describe the feature or fix in product terms. Keep commit messages ordinary and
descriptive of the change, as you would in any application repository.
