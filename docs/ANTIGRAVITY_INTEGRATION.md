# AI Agent Integration Protocol: Antigravity IDE + Web-Vision (Moondream 2)

> [!CAUTION]
> ### REGRA DE OURO OBRIGATÓRIA: EXECUÇÃO FÍSICA E VISÍVEL EM PRIMEIRO PLANO (ANTI-GABARITO & ANTI-SEGUNDO PLANO)
> Quando solicitado a resolver, testar ou preencher um **Quiz, Questionário, Prova ou Formulário Web**, **VOCÊ NÃO DEVE** ler as perguntas do site e cuspir uma lista de respostas/gabarito em formato de texto no chat, e **NÃO DEVE** executar a atividade de forma oculta ou em segundo plano!
> 
> **VOCÊ É UM PILOTO DE AUTOMAÇÃO VISUAL AO VIVO, NÃO UM GABARITO DE TEXTO:**
> 1. **Proibição de Modo Oculto / Segundo Plano:** É estritamente proibido rodar em modo *headless*, com `background: true`, ou via scripts de terminal (`curl`/`Invoke-WebRequest`). O navegador Chrome **DEVE** abrir visível e maximizado na tela do usuário.
> 2. **Foco Obrigatório em Primeiro Plano (`bringToFront: true`):** Sempre abra a URL com `new_page({ url: "...", background: false })` e chame **imediatamente** `select_page({ pageId: <id>, bringToFront: true })` para trazer a aba e a janela para a frente do monitor.
> 3. **Proibição de Resposta Textual:** É estritamente proibido listar as respostas prontas no chat em vez de interagir com o navegador.
> 4. **Obrigação de Execução Física:** Você **DEVE** clicar fisicamente em cada alternativa diretamente no navegador usando as ferramentas do **Chrome DevTools MCP** (`evaluate_script` chamando `window.highlightAndSelect`, ou ferramenta `click`).
> 5. **Avanço Autônomo:** Você **DEVE** clicar em "Avançar / Próxima" (`window.advanceWithVisualFeedback`) e avançar questão por questão até a submissão final do teste.
> 6. **Log Resumido no Chat:** No chat da conversa, reporte apenas o status do progresso (ex: `[OK] Questão 1 respondida na tela com Opção B. Avançando para Questão 2...`).
> 7. **Zero Tokens de Visão em Nuvem:** Execute o raciocínio visual localmente via **Moondream 2 local server (`127.0.0.1:5001`)** usando `src/vision-bridge.js`. NUNCA carregue imagens de tela diretamente no contexto de nuvem.

---

## 1. System Architecture & Browser Control

```mermaid
sequenceDiagram
    autonumber
    actor Dev as QA Engineer / Developer
    participant Agent as AI Coding Assistant (Antigravity IDE)
    participant Chrome as Chrome DevTools MCP (Visible Maximized Browser)
    participant Bridge as Local Vision Bridge (src/vision-bridge.js)
    participant Moondream as Moondream 2 Server (127.0.0.1:5001)

    Dev->>Agent: Request: "Run QA tests & complete web questionnaire"
    Agent->>Chrome: new_page({ url: "https://target-portal.com", background: false })
    Agent->>Chrome: select_page({ pageId: 2, bringToFront: true })
    Note over Chrome: Brings browser window & tab to foreground<br/>on user's monitor (Maximized & Visible)
    Agent->>Chrome: resize_page(1280, 720) + take_screenshot()
    Chrome-->>Agent: Saved screenshot to local path
    Agent->>Chrome: evaluate_script(extractCompactDOM)
    Chrome-->>Agent: Compact interactive element list (~25 items)
    Agent->>Bridge: node src/vision-bridge.js screenshot.png "Find Submit" --dom dom.json
    Bridge->>Moondream: Zero-token local inference (POST /v1/chat/completions)
    Moondream-->>Bridge: Target located at (x: 640, y: 520), action: click
    Bridge-->>Agent: Compact JSON action (~50 tokens)
    Agent->>Chrome: evaluate_script(window.highlightAndSelect)
    Chrome-->>Agent: Action highlighted in fluorescent green & clicked live
```

---

## 2. Instalação e Configuração do Chrome DevTools MCP no Antigravity IDE

Para que o **Antigravity IDE** possa controlar o navegador em tela cheia visível, capturar telas e interagir com elementos web via protocolo MCP (Model Context Protocol), o comando `npm run setup:mcp` (ou `npm run setup:all`) configura tudo automaticamente.

### Pré-requisitos
1. **Google Chrome Instalado**: Certifique-se de que o Chrome está instalado no computador (no caminho padrão do sistema operacional).
2. **Node.js (18 ou superior)**: O MCP utiliza `npx` para inicializar o servidor oficial `chrome-devtools-mcp@latest`.

### Configuração Padrão (Modo Visível e Maximizado)
Nos arquivos `mcp_config.json` e `.mcp.json` (e sincronizado com o plugin global do Antigravity), a configuração utiliza os argumentos `--headless=false` e `--chrome-arg=--start-maximized`:

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": [
        "-y",
        "chrome-devtools-mcp@latest",
        "--headless=false",
        "--chrome-arg=--start-maximized"
      ]
    }
  }
}
```

> [!TIP]
> Os argumentos `--headless=false` e `--chrome-arg=--start-maximized` garantem que o Chrome nunca abra escondido em segundo plano ou minimizado.

---

## 3. Orquestração de Janela e Foco em Primeiro Plano

Quando o Chrome DevTools MCP é iniciado, ele abre por padrão uma primeira aba neutra (`about:blank`). Para abrir e controlar a atividade de testes e mantê-la **100% visível na frente do monitor**:

1. **Abrir a Aba em Primeiro Plano (`background: false`)**:
   O Antigravity chama `new_page({ url: "https://portal-de-provas.com/exame", background: false })`.
2. **Focar e Elevar a Janela no Monitor (`bringToFront: true`)**:
   Imediatamente após criar a aba, o agente **DEVE** chamar `select_page({ pageId: <id>, bringToFront: true })` com o ID da nova aba. O parâmetro `bringToFront: true` é essencial — sem ele, o navegador muda apenas o ponteiro interno em segundo plano sem mostrar a aba na tela do usuário!
3. **Injetar os Utilitários Visuais na Aba**:
   O agente injeta `src/qa-task-runner.js` e `src/dom-extractor.js` na página usando `evaluate_script` com `sourcePath` e `format: "script"`, disponibilizando `window.highlightAndSelect`, `window.advanceWithVisualFeedback` e `window.extractCompactDOM`.

---

## 3.1 Execução Visual ao Vivo (Live User-Visible Feedback)

Para que o usuário possa **assistir na tela à atividade sendo respondida em tempo real**:

* **Rolagem Suave (`scrollIntoView`)**: Antes de qualquer clique, o elemento-alvo (pergunta ou opção de resposta) é centralizado suavemente na tela.
* **Realce Fluorescente Luminoso**: A opção identificada pelo Moondream 2 recebe um contorno brilhante verde (`outline: 3px solid #10b981; box-shadow: 0 0 14px #10b981`), sem injetar banners ou textos flutuantes na página (evitando mutações extras no DOM e mantendo os screenshots 100% limpos para a inferência do Moondream 2).
* **Ritmo Natural e Visível (Pacing)**: Aplica-se um realce leve e direto no elemento clicado, permitindo que o usuário veja nitidamente a seleção da resposta e a marcação do botão de rádio na tela sem atrasar a resposta do modelo.

---

## 4. Dicionário de Ferramentas Web do Chrome DevTools MCP

O Antigravity IDE dispõe das seguintes ferramentas para controle web via MCP:

| Ferramenta MCP | Finalidade | Parâmetros Principais |
| :--- | :--- | :--- |
| `new_page` | Abre uma nova aba visível em primeiro plano | `url: string, background: false` |
| `select_page` | Coloca o foco visual na aba e traz a janela para a frente | `pageId: number, bringToFront: true` |
| `navigate_page` | Redireciona a página ativa para outra URL | `pageId: number, url: string` |
| `list_pages` | Lista todas as abas e janelas abertas e seus respectivos `pageId` | *(nenhum)* |
| `resize_page` | Padroniza a resolução do viewport (ex: `1280x720`) para coordenadas fixas | `pageId: number, width: number, height: number` |
| `take_screenshot` | Captura print da tela e salva localmente (sem enviar pixels para a nuvem) | `pageId: number, filePath: string` |
| `evaluate_script` | Executa JavaScript no contexto da página (`function` ou `sourcePath`) | `pageId: number, function?: string, sourcePath?: string, format?: "function" \| "script"` |
| `click` | Clica em um elemento pelo `uid` retornado no snapshot | `pageId: number, uid: string` |
| `fill` | Preenche campos de texto ou formulário | `pageId: number, uid: string, value: string` |
| `press_key` | Pressiona teclas como `Enter`, `Tab`, `ArrowDown` | `pageId: number, key: string` |
| `handle_dialog` | Aceita ou recusa alertas, prompts ou confirms nativos | `accept: boolean, promptText?: string` |
| `close_page` | Fecha a aba após a conclusão da bateria de testes | `pageId: number` |

---

## 5. O Fluxo Autônomo Completo (Passo a Passo)

### Passo 0: Abrir a Página Visível e Focar no Monitor
Inicie a navegação abrindo a aba com `background: false` e focando a visualização com `bringToFront: true` para acompanhar ao vivo na tela:
```json
// 1. Abre a aba visível em primeiro plano
{
  "tool": "new_page",
  "url": "https://meu-portal-de-testes.com/questionario",
  "background": false
}

// 2. Força a aba e a janela do Chrome para o primeiro plano da tela
{
  "tool": "select_page",
  "pageId": 2,
  "bringToFront": true
}
```

### Passo 1: Padronizar o Viewport e Injetar Utilitários Visuais
Padronize a resolução para `1280x720` e injete os scripts visuais na página:
```json
{
  "tool": "resize_page",
  "pageId": 2,
  "width": 1280,
  "height": 720
}
```
```json
{
  "tool": "evaluate_script",
  "pageId": 2,
  "sourcePath": "./src/qa-task-runner.js",
  "format": "script"
}
```
```json
{
  "tool": "evaluate_script",
  "pageId": 2,
  "sourcePath": "./src/dom-extractor.js",
  "format": "script"
}
```

### Passo 2: Capturar Print Local e Extrair DOM Compacto
1. Salve o screenshot localmente sem carregar no contexto da LLM:
   ```json
   {
     "tool": "take_screenshot",
     "pageId": 2,
     "filePath": "./captura_atual.png"
   }
   ```
2. Execute o extrator compacto via `evaluate_script`:
   ```json
   {
     "tool": "evaluate_script",
     "pageId": 2,
     "function": "() => window.extractCompactDOM(30)",
     "filePath": "./dom_atual.json"
   }
   ```

### Passo 3: Consultar Moondream 2 Localmente (Zero Gasto de Tokens)
Execute o `vision-bridge.js` através de `run_command`:
```powershell
node src/vision-bridge.js "./captura_atual.png" "Encontre o botão de Avançar ou Submeter Questionário" --dom "./dom_atual.json"
```

### Passo 4: Executar Ação com Feedback Visual ao Vivo na Tela
Com os dados retornados, chame `window.highlightAndSelect` e `window.advanceWithVisualFeedback` via `evaluate_script` para rolar a tela suavemente e acender a borda luminosa fluorescente diretamente no elemento clicado (sem HUD flutuante):

```json
{
  "tool": "evaluate_script",
  "pageId": 2,
  "function": "() => window.highlightAndSelect('btn-proximo-passo', 860, 640, { visualDelayMs: 250, highlightColor: '#10b981' })"
}
```

Para avançar etapas ou confirmar modais de envio:
```json
{
  "tool": "evaluate_script",
  "pageId": 2,
  "function": "() => window.advanceWithVisualFeedback({ visualDelayMs: 200 })"
}
```

---

## 6. Prompt Template Oficial para Quizzes e Formulários

Copie e cole o prompt abaixo no **Antigravity IDE** quando for iniciar um teste de Quiz ou Questionário. Ele foi projetado para eliminar qualquer ambiguidade, impedindo que a IA rode em segundo plano ou cuspa respostas no chat:

```text
Atue como Piloto de Automação Visual executando o protocolo Web-Vision.
Complete o questionário na URL: [INSERIR_URL_AQUI]

DIRETIVAS OBRIGATÓRIAS DE VISIBILIDADE EM PRIMEIRO PLANO:
1. É PROIBIDO rodar em modo oculto, headless ou em segundo plano.
2. Abra a página usando `new_page({ url: "...", background: false })` e, IMEDIATAMENTE em seguida, execute `select_page({ pageId, bringToFront: true })` para trazer a aba e a janela do Chrome para a frente da minha tela.
3. NÃO escreva as respostas ou gabarito no chat.
4. Injete `src/qa-task-runner.js` e `src/dom-extractor.js` na aba ativa e, para cada questão:
   - Consulte o Moondream 2 local via `node src/vision-bridge.js`.
   - Clique fisicamente na alternativa na tela usando `window.highlightAndSelect` (com contorno verde fluorescente) para que eu assista à marcação ao vivo no monitor.
   - Avance usando `window.advanceWithVisualFeedback`.
5. Envie apenas logs curtos de 1 linha no chat por questão respondida.
```
