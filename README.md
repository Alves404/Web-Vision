# Web-Vision: Moondream Vision QA & Web Automation Suite

[![Release: v1.1.0](https://img.shields.io/badge/Release-v1.1.0_Adaptive_Hardware-blueviolet.svg)](https://github.com/Alves404/Web-Vision/releases/latest)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Hardware: Dynamic Auto-Tuning](https://img.shields.io/badge/Hardware-Dynamic_Auto--Tuning-success.svg)](#4-hardware-compatibility-matrix)
[![Engine: llama.cpp Vulkan / CUDA / CPU](https://img.shields.io/badge/Engine-llama.cpp_Vulkan_%7C_CUDA_%7C_CPU-success.svg)](https://github.com/ggml-org/llama.cpp)
[![Model: Moondream 2](https://img.shields.io/badge/Model-Moondream_2_(1.8B)-orange.svg)](https://github.com/vikhyat/moondream)
[![Stack: Node.js 18+](https://img.shields.io/badge/Stack-Node.js_18+-informational.svg)](src/)

---

## 💡 O Que é o Web-Vision? (Em Poucas Palavras e Sem Complicação)

Imagine que você tem um **copiloto inteligente de testes** sentado ao seu lado: ele abre o Google Chrome, enxerga a página com olhos próprios, localiza onde estão as perguntas e clica nos botões e alternativas por você — enquanto **você assiste a tudo acontecendo ao vivo na tela do seu computador**.

O **Web-Vision** foi criado para resolver um problema que incomoda todo mundo que tenta usar IA para navegar na web:
* ❌ **A forma antiga e cara:** Ferramentas comuns de IA tiram prints pesados da sua tela e enviam para servidores distantes na nuvem (como GPT-4o ou Claude). Isso custa muito dinheiro, estoura cotas de tokens em poucos minutos, demora para responder e expõe seus dados.
* ✅ **A solução do Web-Vision:** Nós colocamos uma inteligência artificial visual superleve (**Moondream 2**) para rodar **100% dentro do seu próprio computador** (na sua placa de vídeo ou processador). Ela enxerga sua tela de graça, não manda nenhum dado para fora e responde em menos de 1 segundo.
* 🎯 **Economia Real:** Reduz o consumo de tokens de nuvem em **mais de 95%** e permite que o assistente **Google Antigravity IDE** controle o navegador de forma cirúrgica.

---

## 📋 O Que Você Precisa Ter (Pré-requisitos)

Para rodar o Web-Vision sem nenhum problema no seu computador, certifique-se de ter:

1. **Google Antigravity IDE (ou Antigravity CLI)**: O ambiente de desenvolvimento com IA onde você conversa e comanda a automação.
2. **Google Chrome**: O navegador padrão instalado no seu sistema.
3. **Node.js (versão 18 ou superior)**: O ambiente que roda nossos scripts locais e o `npx`.
4. **Hardware Compatível**: Qualquer computador moderno (ele se adapta sozinho para placas NVIDIA, AMD Radeon, gráficos integrados Intel ou processador puro).

---

## 🎬 Como o Processo Ocorre na Prática (O Fluxo ao Vivo no Antigravity IDE)

Veja o ciclo de vida completo de como a ferramenta executa uma tarefa (como um Quiz, formulário ou teste de QA):

```text
  1. VOCÊ LIGA O MOTOR       2. VOCÊ DÁ O COMANDO       3. O CHROME ABRE LIMPO      4. VISÃO LOCAL EM 0.6s     5. CLIQUE AO VIVO NA TELA
 [ npm run start:auto ] ──> [ Antigravity IDE ] ───> [ 2ª Aba no Monitor ] ───> [ Moondream no seu PC ] ──> [ Scroll + Destaque Verde ]
 (Lê seu hardware e          ("Resolva o Quiz da     (Abre sem logins nem        (Acha o botão certo em      (Você assiste à resposta
  ativa a IA local)           página X...")           cookies pessoais)           milissegundos e 0 tokens)   sendo marcada na tela)
```

1. **Início do Servidor Local:** Você executa `npm run start:auto`. O Web-Vision detecta sua placa de vídeo e deixa o Moondream 2 pronto na memória do seu PC.
2. **Pedido no Antigravity:** Você envia a URL da atividade no chat do Antigravity.
3. **Abertura na Segunda Aba (Sem Login):** O Chrome abre automaticamente uma janela dedicada com um perfil limpo e isolado (sem histórico, sem senhas suas e sem conta Google conectada) e foca a **Segunda Aba** na frente dos seus olhos.
4. **Visão Local Sem Custo:** A cada questão, o Moondream lê a imagem localmente e diz exatamente qual elemento deve ser marcado.
5. **Execução Visual:** O assistente rola a página suavemente, acende uma **borda luminosa verde esmeralda** na alternativa correta, exibe um badge flutuante no topo e clica, avançando pergunta por pergunta até a submissão final.

---

## 🛠️ Passo a Passo Completo de Instalação (Do Zero ao Funcionamento)

### Passo 1: Clonar o Repositório
Abra o terminal no diretório onde deseja guardar o projeto:
```bash
git clone https://github.com/Alves404/Web-Vision.git
cd Web-Vision
```

### Passo 2: Configurar o Chrome DevTools MCP no Antigravity IDE
Para que o Antigravity IDE tenha as "mãos" para controlar o Chrome, adicione a ferramenta MCP no seu arquivo `mcp_config.json` (ou nas configurações de MCP do Antigravity):

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": [
        "-y",
        "chrome-devtools-mcp@latest"
      ]
    }
  }
}
```
*(O parâmetro `-y` garante que o `npx` baixe e ative o conector oficial automaticamente sem pedir confirmações manuais no terminal).*

### Passo 3: Baixar o Motor e os Modelos de IA (Instalação em 1 Clique)
Execute o instalador automatizado:
```bash
npm run setup:all
```
*O que esse comando faz sozinho por você:*
* Detecta se o seu computador usa **NVIDIA (CUDA)**, **AMD/Intel (Vulkan)** ou **CPU**.
* Baixa a versão oficial correspondente do `llama.cpp` direto do GitHub e instala na pasta `engine/`.
* Baixa os pesos da inteligência visual Moondream 2 direto do Hugging Face para a pasta `models/`.

### Passo 4: Fazer o Diagnóstico Pré-Voo (Doctor)
Para ter **100% de certeza** de que seu ambiente está perfeito antes de rodar qualquer teste, execute:
```bash
npm run doctor
```
Ele exibirá um checklist verde validando:
* [OK] Node.js 18+ instalado.
* [OK] Google Chrome encontrado no caminho padrão.
* [OK] Binário do motor presente em `engine/`.
* [OK] Modelos de IA presentes em `models/`.
* [OK] Status do servidor Moondream (ativo ou dicas para ligar).

---

## 🚦 Como Iniciar e Usar

### 1. Ligue o Servidor Visual
Em um terminal, execute:
```bash
npm run start:auto
```
*(No Windows, você também pode simplesmente dar dois cliques em `scripts\start-auto.bat`)*.
O servidor adaptativo subirá ouvindo em `http://127.0.0.1:5001`. Deixe essa janela aberta no cantinho da tela.

### 2. Comande o Antigravity IDE (Prompt Oficial de Quiz / QA)
No Antigravity IDE, copie e cole este comando para iniciar a automação:

```text
Atue como um Engenheiro de QA Autônomo executando o protocolo Web-Vision.
Sua missão é responder e completar o quiz disponível na URL: [COLE_A_URL_AQUI]

DIRETIVAS OBRIGATÓRIAS DE EXECUÇÃO:
1. Abra a página na SEGUNDA ABA sem login usando a ferramenta new_page e foque a janela no monitor com select_page.
2. É ESTRITAMENTE PROIBIDO listar as respostas das perguntas no chat em formato de texto. Você é um piloto de automação de QA, NÃO um gabarito de texto.
3. Para cada questão na tela:
   - Capture o estado visual e use src/vision-bridge.js com Moondream 2 local para inferência com zero tokens em nuvem.
   - Clique FISICAMENTE na alternativa diretamente no navegador usando highlightAndSelect de src/qa-task-runner.js para que eu veja a resposta sendo marcada na tela.
   - Clique no botão "Avançar / Próxima" usando advanceWithVisualFeedback.
4. Repita o ciclo questão por questão até finalizar e submeter o teste.
5. No chat, envie apenas logs curtos de progresso (ex: "[OK] Questão 1 marcada com Opção B. Avançando...").
```

---

## 4. Hardware Compatibility Matrix (Adaptação Dinâmica)

O motor do Web-Vision analisa a memória RAM, processador e placa de vídeo da sua máquina, classificando-a automaticamente em um dos 4 níveis de desempenho:

| Performance Tier | Hardware Alvo | Backend Recomendado | Camadas na GPU | Threads Seguras | Contexto | Latência Típica |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Entrada / Integrada** *(Low-VRAM)* | Intel UHD / Iris Xe, AMD Vega iGPU, GPUs com $\le$ 2GB VRAM, ou notebooks de 8GB RAM | Vulkan / CPU Adaptativo | **10 a 18 camadas** *(evita estouro de memória e travamento do Windows)* | $\le$ 3-4 threads | 1024 – 1536 tokens | ~0.9s – 1.4s |
| **Tier 2: Mainstream / Intermediário** *(Full Offload)* | AMD Radeon RX 550 / RX 580 (4GB), NVIDIA GTX 1060 / 1650 (4-6GB), RTX 2050 / 3050, Apple M1/M2 | Vulkan (`ggml-vulkan.dll`) / CUDA (`ggml-cuda.dll`) | **99 camadas** *(offload total)* | `núcleos - 2` (4 a 6 threads) | 2048 tokens | ~0.4s – 0.7s |
| **Tier 3: Pro / Workstation** *(Turbo Máximo)* | NVIDIA RTX 3060 / 4060 / 4070 / 4080 / 4090 (8GB - 24GB), Radeon 6700XT+, Apple M-Pro / Max | CUDA (`ggml-cuda.dll`) / Metal | **99 camadas** *(offload total + Turbo Batch)* | `núcleos - 2` (até 12 threads) | 4096 tokens *(análise profunda de DOM)* | ~0.2s – 0.4s |
| **Tier 4: CPU Pura / VM** *(AVX2)* | Processadores Intel / AMD (sem placa de vídeo dedicada), Docker, GitHub Actions | CPU Multi-Threading | **0 camadas** *(inferência limpa em CPU)* | Orçamento seguro *(deixa núcleos livres para o Windows)* | 1536 tokens | ~1.8s – 3.2s |

> [!TIP]
> Para inspecionar as configurações calculadas para a sua máquina sem iniciar o servidor, execute a qualquer momento:
> ```bash
> npm run detect
> ```

---

## 5. Arquitetura Técnica Detalhada

Para desenvolvedores e engenheiros de QA que desejam entender a sincronização sob o capô:

```mermaid
flowchart TD
    subgraph BrowserEnvironment ["Ambiente de Navegação (Chrome DevTools MCP)"]
        WebPage["Portal Web / Questionário / Formulário"]
        DevTools["Chrome DevTools Protocol (CDP)"]
    end

    subgraph HardwareAdapter ["Camada de Adaptação de Hardware (v1.1.0)"]
        Detector["Profiler de Hardware (src/hardware-detector.js)"]
        Tiers["Classificação Dinâmica de Tiers (Tiers 1 - 4)"]
        Detector --> Tiers
    end

    subgraph LocalMachine ["Máquina Local do Usuário (Custo Zero de Nuvem)"]
        Screenshot["Captura de Viewport Local (.png)"]
        DomExtractor["Scanner de DOM Compacto (dom-extractor.js)"]
        VisionBridge["Ponte de Fusão Visão + DOM (src/vision-bridge.js)"]
        Moondream["Servidor Local Moondream 2 (127.0.0.1:5001)"]
        Tiers -.->|Sintoniza camadas, threads e contexto| Moondream
    end

    subgraph AgentCloud ["Camada de Agente de IA"]
        Antigravity["Google Antigravity IDE / AI Agent"]
    end

    WebPage -->|take_screenshot| Screenshot
    WebPage -->|evaluate_script| DomExtractor
    Screenshot & DomExtractor --> VisionBridge
    VisionBridge <-->|Consulta Visual com Zero Tokens| Moondream
    VisionBridge -->|Payload JSON Compacto (~50 tokens)| Antigravity
    Antigravity -->|Executa Ação Física (click / fill)| DevTools
    DevTools --> WebPage

    style Moondream fill:#1b4332,stroke:#40916c,stroke-width:2px,color:#fff
    style VisionBridge fill:#3d0066,stroke:#7b2cbf,stroke-width:2px,color:#fff
    style Antigravity fill:#0d3b66,stroke:#0077b6,stroke-width:2px,color:#fff
    style HardwareAdapter fill:#2b2d42,stroke:#8d99ae,stroke-width:2px,color:#fff
```

---

## 6. Documentação Complementar

* **Guia Avançado de Integração com o Antigravity IDE:** [`docs/ANTIGRAVITY_INTEGRATION.md`](docs/ANTIGRAVITY_INTEGRATION.md)
* **Playbook de Automação de Questionários & QA:** [`docs/QA_AUTOMATION_PLAYBOOK.md`](docs/QA_AUTOMATION_PLAYBOOK.md)
* **Guia de Otimização e Benchmarks de Hardware:** [`docs/HARDWARE_SETUP.md`](docs/HARDWARE_SETUP.md)
* **Histórico de Versões e Atualizações:** [`CHANGELOG.md`](CHANGELOG.md)

---

## 7. Aviso de Engenharia Assistida por IA

<p align="center">
  <img src="https://img.shields.io/badge/AI--Assisted-Google_Antigravity-4285F4?style=for-the-badge&logo=google" alt="Google Antigravity">
</p>

A arquitetura de redução drástica de tokens, a fusão entre visão computacional local e DOM, a matriz multi-tier adaptativa de hardware e a orquestração do Chrome DevTools MCP foram desenvolvidas em pair programming entre o autor do projeto e o **Google Antigravity**.

---

## 8. Créditos e Autoria

* **Autor & Mantenedor:** Joao Vitor Alves — **Google Student Ambassador 2026** — [github.com/Alves404](https://github.com/Alves404) (`@Alves404`)
* **Repositório do Projeto:** [github.com/Alves404/Web-Vision](https://github.com/Alves404/Web-Vision)
* **Modelo Visual:** [Moondream 2](https://github.com/vikhyat/moondream) por Vikhyat Korrapati (Apache 2.0)
* **Motor de Inferência Local:** [llama.cpp](https://github.com/ggml-org/llama.cpp) por Georgi Gerganov (MIT)
* **Licença:** Apache License 2.0. Consulte [LICENSE](LICENSE) para mais detalhes.
