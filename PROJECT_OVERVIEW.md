# Project Overview

This repository is a local distribution of the Overleaf Community Edition codebase. It is split into a web/editor frontend and a compile backend, with shared libraries and Docker support around them.

## How the project runs

### Main runtime structure

- `services/web` runs the web application and editor UI.
- `services/clsi` runs the LaTeX compile backend.
- `server-ce` contains Docker build scripts and service runtime configuration for the full Overleaf distribution.
- `develop` contains developer tooling for building and launching services in development mode.

### Startup flow

1. The web service starts in `services/web`.
2. The compile service (`services/clsi`) starts separately and listens for HTTP compile requests.
3. The web service receives user actions and project requests in the browser, then forwards compile operations to CLSI.
4. CLSI writes project files to disk, runs `latexmk` / TeXLive, captures outputs, and returns PDF/log file metadata.
5. The web service proxies compile results back to the editor UI.

## Key root files and directories

- `package.json` and `package-lock.json`
  - Define dependencies and scripts for the whole repository.
- `README.md`
  - The original repository README for Overleaf Community Edition.
- `docker-compose.yml`
  - Container orchestration for local deployments.
- `server-ce/`
  - Dockerfiles and runtime configuration for building Overleaf images.
- `develop/`
  - Development build scripts and local service startup instructions.
- `custom/`
  - Custom CSS and nginx configuration used for branding or deployment-specific overrides.
- `libraries/`
  - Shared packages used across services, such as logging, settings, metrics, and utilities.
- `tools/`
  - Miscellaneous scripts and utilities used by the repo.

## services/web — project editor and compile orchestration

This directory contains the code that handles the web application, editor interactions, and forwarding compile requests to the CLSI backend.

### Important directories and files

- `services/web/app/src/router.mjs`
  - The main HTTP router for the web service.
  - Registers compile endpoints such as `/project/:project_id/compile`, `/project/:project_id/compile/stop`, `/project/:project_id/wordcount`, and compile asset downloads.

- `services/web/app/src/Features/Compile/CompileManager.mjs`
  - Entry point for compile requests inside the web service.
  - Applies rate limits, recent compile cooldowns, and project-specific compile limits.
  - Looks up project metadata and user limits, then delegates to `ClsiManager`.

- `services/web/app/src/Features/Compile/ClsiManager.mjs`
  - Builds the HTTP request payload for CLSI.
  - Chooses the target CLSI backend server.
  - Retries on transient states like `missing-updates`, `conflict`, or `unavailable`.
  - Parses the response and returns compile status, output files, and URLs.

- `services/web/app/src/Features/Compile/CompileController.mjs`
  - Controller layer for compile-related requests.
  - Uses `CompileManager` and may also handle proxying file downloads or PDF fetches.

- `services/web/app/src/Features/Compile/ClsiCache*`
  - Support for cached compile results and reuse of CLSI outputs.

- `services/web/app/src/Features/Compile/ClsiCookieManager.mjs`
  - Handles CLSI server assignment cookies and backend selection.

- `services/web/config/settings.defaults.js`
  - Default configuration for the web service, including CLSI host URL, download hosts, and compile-related settings.

### How the web side works

- When a user clicks "Compile" in the editor, the frontend sends a compile request to `services/web`.
- `router.mjs` routes that request to `CompileController`.
- `CompileController` calls `CompileManager`, which checks project limits and build IDs.
- `CompileManager` calls `ClsiManager` to send the request to the compile backend.
- The compile backend runs the actual LaTeX build and returns status and output URLs.
- Web then renders logs, PDF preview links, or compile errors.

## services/clsi — LaTeX compile backend

This directory contains the actual compile server that writes project sources to disk and executes `latexmk`.

### Important files

- `services/clsi/app.js`
  - Main Express application entrypoint.
  - Registers endpoints for compile, stop, sync, wordcount, and PDF download logic.
  - Sets long request timeouts and initializes persistence/cache managers.

- `services/clsi/app/js/CompileController.js`
  - Receives compile HTTP requests from the web service.
  - Parses request JSON through `RequestParser.js`.
  - Calls `CompileManager.doCompileWithLock(...)`.
  - Returns structured JSON responses including compile status, buildId, output URLs, and logs.

- `services/clsi/app/js/RequestParser.js`
  - Validates and normalizes incoming compile payloads.
  - Ensures compiled options are valid, such as compiler type, timeout, and sync state.
  - Converts resource definitions into a stable request object.

- `services/clsi/app/js/CompileManager.js`
  - Core compile orchestration layer.
  - Ensures exclusive compile locking.
  - Writes resources to disk.
  - Optionally restores cached compile state.
  - Runs LaTeX using `LatexRunner`.
  - Collects output files and saves them through `OutputCacheManager`.

- `services/clsi/app/js/LockManager.js`
  - Prevents multiple concurrent compiles for the same project directory.

- `services/clsi/app/js/ResourceWriter.js`
  - Writes project files to the compile directory.
  - Supports full and incremental sync.
  - Downloads remote resources if necessary.
  - Removes stale generated files between compiles.

- `services/clsi/app/js/HistoryResourceWriter.js`
  - Writes resources using history snapshots or raw change operations.
  - Used for editor incremental sync flows.

- `services/clsi/app/js/DraftModeManager.js`
  - Injects draft-mode package options into the main TeX file when requested.

- `services/clsi/app/js/TikzManager.js`
  - Detects TikZ externalization or pstool usage.
  - Creates `output.tex` when the main file must match the jobname.

- `services/clsi/app/js/LatexRunner.js`
  - Builds the `latexmk` command.
  - Selects compiler engine flags for `pdflatex`, `latex`, `xelatex`, or `lualatex`.
  - Passes `-synctex=1`, `-jobname=output`, and output directories.

- `services/clsi/app/js/CommandRunner.js`
  - Chooses between local command execution and Docker sandboxed execution.
  - In this repo, the default path is `LocalCommandRunner.js` unless Docker sandboxing is enabled.

- `services/clsi/app/js/LocalCommandRunner.js`
  - Executes commands using Node's `child_process.spawn`.
  - Replaces `$COMPILE_DIR` with the compile directory.
  - Captures stdout and handles termination.

- `services/clsi/app/js/OutputFileFinder.js`
  - Scans the compile directory for generated outputs.
  - Filters out files that were part of the incoming resource list.

- `services/clsi/app/js/OutputCacheManager.js`
  - Saves generated outputs into an output cache directory.
  - Creates stable build IDs and copies output files.
  - Optionally stores PDF caching ranges.

- `services/clsi/app/js/ProjectPersistenceManager.js`
  - Tracks compile directories and project access.
  - Monitors disk usage.
  - Cleans up stale compile caches.

- `services/clsi/app/js/SynctexOutputParser.js`
  - Parses `synctex` output for editor source/PDF sync.

- `services/clsi/app/js/ContentCacheManager.js`
  - Used for PDF caching and range generation.

- `services/clsi/app/js/UrlCache.js` and `UrlFetcher.js`
  - Manage temporary downloads for resources that reference external URLs.

### How compile works inside CLSI

1. `CompileController` validates the request with `RequestParser`.
2. `CompileManager` obtains a lock for the compile folder.
3. Resources are written into `services/clsi/compiles/<projectId>`.
4. Optional pre-processing occurs:
   - draft mode injection
   - TikZ main-file adjustment
5. `LatexRunner` builds the command, then `CommandRunner` executes it.
6. `latexmk` runs the TeX engine and produces `output.pdf`, `output.log`, `output.synctex.gz`, etc.
7. `OutputCacheManager` archives results and creates build-specific output directories.
8. The response includes status, output URLs, and logs.

## Build and runtime details

- `services/clsi/config/settings.defaults.cjs`
  - Defines compile directories, output directories, Docker runner settings, cache behavior, and compile limits.

- `services/web/config/settings.defaults.js`
  - Defines the web svc default endpoints and CLSI backend settings.

- `services/clsi/Dockerfile` and `services/clsi/docker-compose.yml`
  - Define how the compile service runs inside containers.

- `services/web/webpack.config.js` and `services/web/webpack.config.dev.js`
  - Build the frontend JavaScript assets.

## Useful file relationships

- `services/web` sends compile requests to `services/clsi`.
- `services/clsi` uses `RequestParser.js` to normalize input.
- `CompileManager.js` uses `ResourceWriter.js` and `LatexRunner.js` to run the build.
- `OutputCacheManager.js` stores generated `output.pdf` and other output files.
- `ProjectPersistenceManager.js` and `LockManager.js` ensure disk state remains consistent.

## Summary of core runtime behavior

- The web service handles UI and project metadata.
- The compile service handles file sync, LaTeX execution, and output management.
- The actual PDF is produced by TeXLive via `latexmk`, not by JavaScript logic.
- SyncTeX support, word counts, and output caching are implemented in CLSI.
- Docker and sandboxing are optional runtime modes configured through CLSI settings.

## Where to start reading

1. `services/web/app/src/router.mjs`
2. `services/web/app/src/Features/Compile/CompileManager.mjs`
3. `services/web/app/src/Features/Compile/ClsiManager.mjs`
4. `services/clsi/app.js`
5. `services/clsi/app/js/CompileController.js`
6. `services/clsi/app/js/CompileManager.js`
7. `services/clsi/app/js/RequestParser.js`
8. `services/clsi/app/js/LatexRunner.js`
9. `services/clsi/app/js/LocalCommandRunner.js`
10. `services/clsi/app/js/OutputCacheManager.js`

This file is intended as a high-level map of how the project runs and what the main files do.
