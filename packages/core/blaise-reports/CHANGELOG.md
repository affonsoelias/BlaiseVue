# Changelog

All notable changes to **blaise-reports** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- Decoupled report export helpers (`ExportPDF`, `ExportExcel`, `ExportCSV`) from `BVPascalDX` into `BlaiseReports.pas` to enable zero-overhead runtime tree-shaking for non-reporting apps.

## [0.1.0] - 2026-11-28

### Added
- Pure Object Pascal reporting engine (`BlaiseReports.pas`, `BlaiseReportsFonts.pas`) supporting Vector PDF, Excel (`.xlsx`), CSV, and A4/Thermal print layouts.
- Reactive preview component (`BVReportViewer.bv`) and stylesheet (`blaise-reports.css`) integrated with `TBVDataSet`.
