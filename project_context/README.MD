# SSI Identity Platform

## Overview

This project implements a Self-Sovereign Identity (SSI) system where users:
- Own their identity
- Authenticate without passwords
- Use verifiable credentials across applications

## Components

- Identity Wallet
- Credential Issuer
- Forum Application (Relying Party)

## Features

- DID-based identity
- Challenge-response authentication
- Verifiable credentials
- Credential revocation support
- SQLite persistence for backend state
- Minimal browser demo UI for full flow testing

## Constraints

- Built using free/open tools only
- No blockchain infrastructure
- Designed for academic demonstration

## Current Implementation Status (2026-04-07)

- Shared contracts/utilities: complete
- Wallet (identity + signing + credential storage): complete
- Issuer service (credential signing API): complete
- App backend (auth/session/credential verify + revoke): complete
- Backend persistence and security modules:
	- SQLite user/session/credential/revocation/audit storage: complete
	- Route rate limiting for auth and credential endpoints: complete
	- Environment validation on startup: complete
- App frontend demo page (auth, issue, verify, revoke, /me): complete

## Remaining Optional Enhancements

- Stronger wallet storage (encrypted at rest)
- Richer admin APIs for audit exploration
- Multi-issuer trust configuration
- Advanced credential presentation/privacy features

## Purpose

To demonstrate a working model of decentralized identity systems using practical web technologies.