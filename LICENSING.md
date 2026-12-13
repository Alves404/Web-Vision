# Licensing & Distribution Policy

**Web-Vision** is authored and maintained by **Joao Vitor Alves** ([@Alves404](https://github.com/Alves404)), using a **Dual Open-Source Copyleft + Permissive/Commercial Alternative** licensing model designed to encourage broad developer adoption while preventing closed-source SaaS appropriation.

---

## 1. Primary Open-Source License — GNU AGPL-3.0 (`LICENSE`)

By default, all source code, CLI panels, DOM-fusion automation scripts, hardware adaptation modules, and installer tooling in this repository are licensed under the **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)**.

* **Free for developers, students, researchers, and internal QA:** You are free to run, study, fork, and modify Web-Vision on your own workstations, CI runners, and hybrid AI IDE workflows at zero cost.
* **Network / SaaS Reciprocity:** If you modify Web-Vision or embed its core automation engine into a hosted network service or commercial SaaS product offered to third parties, you must publish the corresponding complete source code (including your improvements) under AGPL-3.0.
* Full legal text: [LICENSE](LICENSE).

---

## 2. Apache-2.0 Permissive Scope & Alternative Commercial Licensing (`LICENSE-APACHE`)

To ensure frictionless integration with AI coding IDEs, local inference templates, and enterprise compliance:

1. **Permissive Integration Assets:** All chat prompt templates (`templates/*.jinja`), sample JSON configuration schemas (`config/*.sample.json`), and MCP configuration snippets (`mcp_config.json`) may be freely used, copied, and adapted under the terms of the **Apache License, Version 2.0**.
2. **Alternative Apache-2.0 / Commercial License Grant:** Organizations or commercial teams wishing to embed Web-Vision's core engine inside proprietary, closed-source products or commercial SaaS platforms without AGPL-3.0 copyleft disclosure obligations may request a separate written **Apache-2.0 / Commercial License** directly from the copyright holder ([@Alves404](https://github.com/Alves404)).
3. Full legal text: [LICENSE-APACHE](LICENSE-APACHE).

---

## 3. Third-Party Components & Attributions

Web-Vision downloads and interoperates with independent open-source engines and model weights (never bundled directly inside the Git repository), each governed by its own upstream license:

| Component | Author / Maintainer | Upstream License | Usage in Web-Vision |
| :--- | :--- | :--- | :--- |
| **Moondream 2** (`moondream2-q4_k.gguf` & `moondream2-mmproj-f16.gguf`) | Vikhyat Korrapati ([vikhyat/moondream](https://github.com/vikhyat/moondream), quantization via Hugging Face) | **Apache-2.0** | Pinned default local vision-language weights downloaded on demand into `models/` |
| **llama.cpp / `llama-server`** | Georgi Gerganov & Contributors ([ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp)) | **MIT** | Pre-built hardware-accelerated inference server downloaded on demand into `engine/` |
| **Chrome DevTools MCP** (`chrome-devtools-mcp`) | Google Chrome DevTools Team | **Apache-2.0** | Invoked via `npx` for foreground browser tab control |
