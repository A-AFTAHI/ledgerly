# Changelog

All notable changes to this project are documented here.

## [Unreleased]

### Added
- Initial project scaffold: Docker Compose stack with nginx, web (React/Vite),
  API (Express + Apollo GraphQL), background worker (BullMQ), internal PDF
  renderer, PostgreSQL, MongoDB, Redis, and Mailpit.
- Health endpoint and basic service wiring.
- Developer tooling: Makefile, reset and SAST-export scripts, CI build/smoke
  workflow.
