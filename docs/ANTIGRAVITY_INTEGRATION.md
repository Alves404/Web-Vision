# AI Agent Integration Protocol: Antigravity IDE + Web-Vision (Moondream 2)

> [!CAUTION]
> ### REGRA DE OURO OBRIGATÓRIA: EXECUÇÃO FÍSICA NO NAVEGADOR (ANTI-GABARITO DE CHAT)
> Quando solicitado a resolver, testar ou preencher um **Quiz, Questionário, Prova ou Formulário Web**, **VOCÊ NÃO DEVE** ler as perguntas do site e cuspir uma lista de respostas/gabarito em formato de texto no chat!
> 
> **VOCÊ É UM PILOTO DE AUTOMAÇÃO DE QA, NÃO UM GABARITO DE TEXTO:**
> 1. **Proibição de Resposta Textual:** É estritamente proibido listar as respostas prontas no chat em vez de interagir com o navegador.
> 2. **Obrigação de Execução Física:** Você **DEVE** clicar fisicamente em cada alternativa diretamente no navegador usando as ferramentas do **Chrome DevTools MCP** (`evaluate_script` chamando `highlightAndSelect`, ou ferramenta `click`).
> 3. **Avanço Autônomo:** Você **DEVE** clicar em "Avançar / Próxima" e avançar questão por questão até a submissão final do teste.
> 4. **Log Resumido no Chat:** No chat da conversa, reporte apenas o status do progresso (ex: `[OK] Questão 1 respondida com Opção B. Avançando para Questão 2...`).
> 5. **Zero Tokens de Visão em Nuvem:** Execute o raciocínio visual localmente via **Moondream 2 local server (`127.0.0.1:5001`)** usando `src/vision-bridge.js`. NUNCA carregue imagens de tela diretamente no contexto de nuvem.

---

## 1. System Architecture & Browser Control

```mermaid
sequenceDiagram
    autonumber
    actor Dev as QA Engineer / Developer
    participant Agent as AI Coding Assistant (Antigravity IDE)
    participant Chrome as Chrome DevTools MCP (Clean Browser)
    participant Bridge as Local Vision Bridge (src/vision-bridge.js)
    participant Moondream as Moondream 2 Server (127.0.0.1:5001)

    Dev->>Agent: Request: "Run QA tests & complete web questionnaire"
    Agent->>Chrome: new_page(url="https://target-portal.com")
    Note over Chrome: Launches isolated browser instance<br/>(Clean profile, no login, zero pollution)
    Agent->>Chrome: resize_page(1280, 720) + take_screenshot()
    Chrome-->>Agent: Saved screenshot to local path
    Agent->>Chrome: evaluate_script(extractCompactDOM)
    Chrome-->>Agent: Compact interactive element list (~25 items)
    Agent->>Bridge: node src/vision-bridge.js screenshot.png "Find Submit" --dom dom.json
    Bridge->>Moondream: Zero-token local inference (POST /v1/chat/completions)
    Moondream-->>Bridge: Target located at (x: 640, y: 520), action: click
    Bridge-->>Agent: Compact JSON action (~50 tokens)
    Agent->>Chrome: click(x: 640, y: 520) / evaluate_script(click)
    Chrome-->>Agent: Action executed successfully
```

---

## 2. Instalação e Configuração do Chrome DevTools MCP no Antigravity IDE

Para que o **Antigravity IDE** possa controlar o navegador, capturar telas e interagir com elementos web via protocolo MCP (Model Context Protocol), siga as orientações abaixo:

### Pré-requisitos
1. **Google Chrome Instalado**: Certifique-se de que o Chrome está instalado no computador (no caminho padrão do sistema operacional).
2. **Node.js (18 ou superior)**: O MCP utiliza `npx` para inicializar o servidor oficial `@ChromeDevTools/chrome-devtools-mcp`.

### Método 1: Configuração Direta do MCP (Recomendado)
No seu arquivo de configuração de servidores MCP do Antigravity (ou no arquivo de configuração do seu workspace/usuário, como `mcp_config.json` ou configurações de plugins), adicione:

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

> [!TIP]
> O argumento `-y` garante que o `npx` baixe e execute o pacote automaticamente sem solicitar confirmação interativa no terminal.

### Método 2: Instalação via Plugin do Antigravity
Se você utiliza a arquitetura de plugins do Antigravity (`~/.gemini/config/plugins/`), o plugin `chrome-devtools-plugin` pode ser instalado ou colocado no diretório de plugins, contendo:
* `plugin.json` (com o manifesto oficial do Chrome DevTools Team).
* `mcp_config.json` (apontando para `npx -y chrome-devtools-mcp@latest`).

### Como Testar se a Instalação Funcionou
1. Reinicie ou recarregue as ferramentas MCP no Antigravity IDE.
2. No chat com o assistente, peça:
   > *"Abra uma página de teste usando Chrome DevTools MCP."*
3. O Antigravity chamará a ferramenta `new_page(url="https://example.com")` e uma janela limpa e dedicada do navegador será iniciada automaticamente.

---

## 3. Controle do Navegador no Antigravity IDE: Sessão Limpa vs. Sessão com Login

O **Chrome DevTools MCP** integrado ao Antigravity IDE suporta dois modos operacionais para controle de ferramentas e páginas web:

### Modo A: Sessão Limpa / Sem Login (Padrão para QA & Automação)
Ideal para testes de formulários, cadastros, questionários e provas online em um ambiente 100% isolado:
* **Comportamento:** Ao chamar a ferramenta MCP `new_page(url="...")`, o Antigravity IDE inicia automaticamente uma instância dedicada do Chromium com perfil temporário isolado (`--no-first-run`, `--no-default-browser-check`).
* **Vantagens:** Não carrega histórico, não compartilha cookies da sua navegação pessoal e não exige login em contas Google/pessoais. É uma página virgem para testes reproduzíveis.

### Modo B: Sessão com Login / Depuração Ativa (Para páginas com 2FA / SSO)
Caso a automação precise rodar em um sistema corporativo protegido por autenticação de dois fatores (2FA), Captcha humano ou login prévio:
1. Inicie o Google Chrome localmente com a porta de depuração remota habilitada:
   ```cmd
   chrome.exe --remote-debugging-port=9222 --user-data-dir="C:\chrome-debug-profile"
   ```
2. Realize o login manualmente na página desejada.
3. No Antigravity IDE, o Chrome DevTools MCP se conecta automaticamente à sessão existente (`--browserUrl=http://127.0.0.1:9222`), permitindo ao agente inspecionar e controlar abas onde o usuário já está autenticado.

---

## 3.1 Orquestração na Segunda Aba (Aba 1 vs. Aba 2)

Quando o Chrome DevTools MCP é iniciado, ele abre por padrão uma primeira aba neutra (`about:blank` ou página inicial). Para abrir e controlar a atividade de testes na **Segunda Aba** sem login e mantê-la visível na tela:

1. **Abrir a Segunda Aba**:
   O Antigravity chama `new_page(url="https://portal-de-provas.com/exame")`. Essa chamada cria a **Aba 2** em uma sessão totalmente virgem (sem logins ou dados anteriores).
2. **Focar e Ativar a Segunda Aba no Monitor**:
   Imediatamente após criar a aba, o agente chama `select_page(pageId)` com o ID da nova aba. Isso traz a **Aba 2 para o primeiro plano**, garantindo que a janela do Chrome fique ativa e visível no monitor para o usuário assistir ao teste ao vivo.
3. **Gerenciamento de Abas**:
   Se necessário verificar as abas abertas, a ferramenta `list_pages()` retorna a lista de abas ativas com seus respectivos IDs.

---

## 3.2 Execução Visual ao Vivo (Live User-Visible Feedback)

Para que o usuário possa **assistir na tela à atividade sendo respondida em tempo real** (exatamente como no ambiente de desenvolvimento do autor):

* **Rolagem Suave (`scrollIntoView`)**: Antes de qualquer clique, o elemento-alvo (pergunta ou opção de resposta) é centralizado suavemente na tela.
* **Realce Fluorescente Luminoso**: A opção identificada pelo Moondream 2 recebe um contorno brilhante verde (`outline: 3px solid #10b981; box-shadow: 0 0 18px #10b981`).
* **HUD Flutuante em Tempo Real**: Um badge no canto superior direito da tela (`#web-vision-live-hud`) exibe o status da ação:
  `🤖 Respondendo: Opção C...` ou `🤖 Avançando: Próxima Questão...`.
* **Ritmo Natural e Visível (Pacing)**: Aplica-se um delay visual humanizado de **350ms a 500ms** antes do clique, permitindo que o usuário veja nitidamente a seleção da resposta e a marcação do botão de rádio na tela.

---

## 4. Dicionário de Ferramentas Web do Chrome DevTools MCP

O Antigravity IDE dispõe das seguintes ferramentas para controle web via MCP:

| Ferramenta MCP | Finalidade | Parâmetros Principais |
| :--- | :--- | :--- |
| `new_page` | Abre uma nova aba/janela limpa sem login prévio | `url: string` |
| `navigate_page` | Redireciona a página ativa para outra URL | `pageId: string/number`, `url: string` |
| `list_pages` | Lista todas as abas e janelas abertas e seus respectivos `pageId` | *(nenhum)* |
| `select_page` | Coloca o foco em uma aba específica | `pageId: string/number` |
| `resize_page` | Padroniza a resolução da tela (ex: `1280x720`) para coordenadas fixas | `width: number`, `height: number` |
| `take_screenshot` | Captura print da tela e salva localmente (sem enviar pixels para a nuvem) | `filePath: string` |
| `evaluate_script` | Executa JavaScript no contexto da página (ex: `dom-extractor.js`) | `script: string`, `pageId?: string` |
| `click` | Clica em um elemento pelo `uid` retornado no snapshot | `uid: string`, `pageId?: string` |
| `fill` | Preenche campos de texto ou formulário | `uid: string`, `value: string` |
| `press_key` | Pressiona teclas como `Enter`, `Tab`, `ArrowDown` | `key: string` |
| `handle_dialog` | Aceita ou recusa alertas, prompts ou confirms nativos | `accept: boolean`, `promptText?: string` |
| `close_page` | Fecha a aba após a conclusão da bateria de testes | `pageId: string/number` |

---

## 5. O Fluxo Autônomo Completo (Passo a Passo)

### Passo 0: Abrir a Página na 2ª Aba (Sem Login) e Focar no Monitor
Inicie a navegação limpa abrindo a segunda aba com `new_page` e focando a visualização com `select_page` para acompanhar ao vivo na tela:
```json
// 1. Abre a segunda aba limpa (sem login prévio / perfil isolado)
{
  "tool": "new_page",
  "url": "https://meu-portal-de-testes.com/questionario"
}

// 2. Foca a nova aba no primeiro plano da janela visível
{
  "tool": "select_page",
  "pageId": 1
}
```

### Passo 1: Padronizar o Viewport
Padronize a resolução para `1280x720`, garantindo mapeamento de coordenadas consistente:
```json
{
  "tool": "resize_page",
  "width": 1280,
  "height": 720
}
```

### Passo 2: Capturar Print Local e Extrair DOM Compacto
1. Salve o screenshot localmente sem carregar no contexto da LLM:
   ```json
   {
     "tool": "take_screenshot",
     "filePath": "./captura_atual.png"
   }
   ```
2. Execute o extrator compacto (`src/dom-extractor.js`) via `evaluate_script`:
   ```javascript
   () => {
     const selector = 'button, a[href], input, select, textarea, [role="button"], [role="radio"]';
     return Array.from(document.querySelectorAll(selector))
       .map((el, idx) => {
         const r = el.getBoundingClientRect();
         if (r.width < 5 || r.height < 5 || r.top < 0 || r.top > window.innerHeight) return null;
         return {
           idx,
           tag: el.tagName,
           id: el.id || undefined,
           text: (el.innerText || el.value || el.placeholder || '').trim().slice(0, 40),
           aria: el.getAttribute('aria-label') || undefined,
           x: Math.round(r.left + r.width / 2),
           y: Math.round(r.top + r.height / 2)
         };
       })
       .filter(Boolean)
       .slice(0, 25);
   }
   ```
   Salve o JSON retornado em `./dom_atual.json`.

### Passo 3: Consultar Moondream 2 Localmente (Zero Gasto de Tokens)
Execute o `vision-bridge.js` através de `run_command`:
```powershell
node src/vision-bridge.js "./captura_atual.png" "Encontre o botão de Avançar ou Submeter Questionário" --dom "./dom_atual.json"
```

A ponte retorna um payload JSON ultracompacto (~50 tokens):
```json
{
  "ok": true,
  "engine": "vulkan-http-server",
  "goal": "Encontre o botão de Avançar ou Submeter Questionário",
  "visionReading": "A página exibe a Questão 4. O botão 'Avançar' está posicionado no canto inferior direito.",
  "recommendedAction": {
    "action": "click",
    "targetText": "Avançar",
    "selector": null,
    "id": "btn-proximo-passo",
    "x": 860,
    "y": 640
  }
}
```

### Passo 4: Executar Ação com Feedback Visual ao Vivo na Tela
Com os dados retornados, utilize as funções visuais do `src/qa-task-runner.js` (`highlightAndSelect` e `advanceWithVisualFeedback`) para rolar a tela suavemente, acender a borda luminosa fluorescente e exibir o badge HUD antes de marcar a resposta:

```javascript
// Disparado via evaluate_script na segunda aba:
(() => {
  // 1. Marca a opção com scroll suave e destaque fluorescente (visível na tela):
  return highlightAndSelect("btn-proximo-passo", 860, 640, {
    label: "Avançar",
    visualDelayMs: 400,
    highlightColor: "#10b981"
  });
})();
```

Para avançar etapas ou confirmar modais de envio:
```javascript
// Disparado via evaluate_script:
(() => {
  return advanceWithVisualFeedback({ visualDelayMs: 350 });
})();
```

---

## 6. Dica de Alto Desempenho
Mantenha o servidor Moondream 2 rodando em segundo plano (`npm run start:auto` ou `scripts\start-auto.bat`). Com os pesos carregados na memória do hardware detectado, cada ciclo visual leva **menos de 0,8 segundos**, eliminando a latência de 3 a 7 segundos de APIs de visão em nuvem.

---

## 7. Prompt Template Recomendado para Quizzes e Formulários

Copie e cole o prompt abaixo no **Antigravity IDE** quando for iniciar um teste de Quiz ou Questionário para garantir que o assistente execute a atividade no navegador e **NÃO** cuspa respostas no chat:

```text
Atue como um Engenheiro de QA Autônomo executando o protocolo Web-Vision.
Sua missão é responder e completar o quiz disponível na URL: [INSERIR_URL_AQUI]

DIRETIVAS OBRIGATÓRIAS DE EXECUÇÃO:
1. Abra a página na SEGUNDA ABA sem login usando a ferramenta `new_page` e foque a janela no monitor com `select_page`.
2. NÃO liste as respostas das perguntas no chat em formato de texto. Você é um piloto de automação de QA, NÃO um gabarito de texto.
3. Para cada questão:
   - Capture o estado e use `src/vision-bridge.js` com Moondream local para inferência com zero gasto de tokens em nuvem.
   - Clique FISICAMENTE na alternativa diretamente na tela usando `highlightAndSelect` de `src/qa-task-runner.js` para que eu veja a resposta sendo marcada.
   - Clique no botão "Avançar / Próxima" usando `advanceWithVisualFeedback`.
4. Repita o ciclo questão por questão até finalizar e submeter o formulário.
5. No chat, envie apenas logs resumidos de progresso (ex: "[OK] Questão 1 marcada com Opção B. Avançando...").
```
