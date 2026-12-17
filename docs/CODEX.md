# Web-Vision with OpenAI Codex

Open the Web-Vision repository root in Codex. Review the project before trusting it. Codex loads [project MCP settings](https://developers.openai.com/codex/mcp/) from `.codex/config.toml` in trusted projects. The repository includes this table.

```toml
[mcp_servers.chrome-devtools]
command = "npx"
args = ["-y", "chrome-devtools-mcp@latest", "--headless=false", "--chrome-arg=--start-maximized"]
startup_timeout_sec = 60
```

1. Use `npm run setup:codex` to check or create the project file. Existing files are preserved. If the table is missing, merge the block above once. This command leaves user settings and Antigravity files alone.
2. For a full installation, run `npm start`, select `/setup`, Hybrid, then **[6] OpenAI Codex**. This saves the pairing for `/mcp` and `npm run doctor`. Antigravity remains the default. The external Chrome DevTools MCP runs through npx and may require a newer Node version than the bridge.
3. Reopen Codex and check `/mcp` for Chrome DevTools. Use `npm run doctor` to check engine readiness and `npm run start:auto` to start local inference. The first npx launch may download the MCP package.
4. Ask Codex to use `$web-vision` for a foreground browser test. Follow [the repository skill](../.agents/skills/web-vision/SKILL.md). Keep screenshots local. Use absolute paths rooted at this checkout for both MCP and the bridge.

## Capture and validate

Use the visible 1280 × 720 browser viewport. Inject both helpers again after document navigation. Write the result of `() => window.extractDOMSnapshot(30)` through the `filePath` option of `evaluate_script` to `current_dom.json`. This preserves the question during JSON serialization. Legacy arrays from `extractCompactDOM` are still accepted.

For a navigation probe use `node src/vision-bridge.js - "Next" --dom current_dom.json --compact`. Only a unique matching button qualifies. If the reason is `capture_required`, capture the viewport to `current_capture.png` and run the standard bridge.

```sh
node src/vision-bridge.js current_capture.png "Select the requested control" --dom current_dom.json --compact
```

For regional vision, use an existing Chrome DevTools UID for a fully visible container holding the prompt and controls. Use these MCP calls on the same active page without scrolling or resizing between them.

```js
evaluate_script({
  pageId, args: [{ uid }], function: "(root) => window.extractDOMSnapshot(30, root)",
  filePath: domPath
})
take_screenshot({ pageId, uid, format: "png", filePath: imagePath })
```

The snapshot uses CSS coordinates relative to that container. The bridge adds its origin once to return viewport coordinates. If the UID is unavailable, layout changes or the container is clipped, recapture **both** files in viewport mode. Never capture the desktop.

## Decision contract

- Check `ok` first. On `abstain`, stop and inspect a fresh snapshot. Never click the first item or raw model coordinates as a fallback.
- `confidence` describes matching evidence. `exact` means a unique navigation match, `single` one matching field, `corroborated` multiple agreeing fields and `none` no usable decision. These labels do not estimate answer accuracy.
- Await `highlightAndSelect` with `verify: true` and the expected label. Native checkboxes and radios are checked after the DOM settles. For other controls inspect the resulting state. Use `advanceWithVisualFeedback` for navigation. It defaults to `next`. Use `submit`, `finish` or `confirm` only for an explicitly requested action. On an unverified transition, inspect the current page before any further action.
- Omit `--compact` to inspect local timing, model token usage when provided, capture mode and cache status. For repeated calls in a single Node process, pass `{ cache: true }` to `analyzeImageAndDom`. A single corroborated response can be reused for ten seconds with identical image bytes, DOM, goal, endpoint and model configuration. Each hit is revalidated. `forceVision: true` bypasses both shortcuts. Separate CLI processes share no cache.
- Local inference avoids cloud image processing. Codex orchestration and tool output can still use tokens. Run `npm test` for offline regression tests and `npm run benchmark -- --skip-live` for synthetic estimates.
