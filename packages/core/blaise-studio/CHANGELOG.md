# Changelog

All notable changes to **blaise-studio** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- Aligned Studio server banner (`bin/studio-server.js`) with build-injected CLI versioning (`BV_BUILD_VERSION`).
- Switched real-time Studio WebSocket telemetry to zero-dependency native Node RFC 6455 transport.

## [0.1.0] - 2026-11-28

### Added
- Real-time BlaiseVue Studio developer cockpit (`BlaiseStudio.pas`) with route inspection, live WebSocket event streaming, and project diagnostics.
