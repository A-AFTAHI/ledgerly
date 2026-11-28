# Security policy

Ledgerly is an **intentionally vulnerable** application, published for
benchmarking and training security tools. The security weaknesses it contains
are deliberate.

## Please do not report vulnerabilities in the application

Because the vulnerabilities are intentional, we do not need reports about them,
and we do not maintain a disclosure process for them. Finding them is the point.

## What we do want to hear about

Report problems with the **lab itself** — cases where running Ledgerly as
documented could harm the host or the operator, for example:

- the stack binds to an interface other than `127.0.0.1` by default,
- a container escapes its intended isolation,
- the setup reaches out to the internet when it should be fully local,
- instructions that could lead someone to expose it unintentionally.

Open an issue describing the problem and how to reproduce it.

## Safe use

Run Ledgerly only on a machine you control, never on a public or shared
network, and never expose it to the internet.
