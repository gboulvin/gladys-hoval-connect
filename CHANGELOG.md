# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-03

### Added

- Hoval Connect integration: heating, hot water, boiler/heat pump, buffer tank and HomeVent circuits discovered from the Hoval cloud, with their temperatures, humidity and an operation (running/standby) switch.
- Scene triggers `plant_error` and `operation_changed`; scene actions to run/stop a circuit, set or cancel a temporary temperature and refresh the data; a `hoval_status` dashboard widget.
- `test_connection` configuration action; documentation in English, French, German and Spanish.

### Fixed

- Manifest: the e-mail configuration field now uses the `string` type (the store rejected `text`).

### Removed

- The demo devices, weather provider and demo scene/widget entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-hoval-connect/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-hoval-connect/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-hoval-connect/releases/tag/v1.1.0
