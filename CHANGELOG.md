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

### Fixed

- A Hatch server that never answers no longer blocks the integration for up to five minutes: every request now gives up after 15 seconds.

## [1.1.0] - 2026-12-01

### Added

- Hatch Rest 2nd gen and Rest+ 2nd gen devices, found from the Hatch account (email and password in the configuration) and followed in real time through the Hatch cloud (AWS IoT): light, brightness, color, sound, volume, battery and charging.
- Scene triggers `battery_low` and `connection_changed`, scene actions `play_sound`, `set_light` and `turn_off`, and the `rest_status` dashboard widget.
- Configuration action to reconnect and refresh the devices.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- Gladys SDK `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- The demonstration devices, weather provider and example scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-hatch-rest/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-hatch-rest/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-hatch-rest/releases/tag/v1.1.0
