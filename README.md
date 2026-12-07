# tools

Plugin pessoal do Claude Code com o MCP `tools-mcp`.

## Instalação

Dentro do Claude Code:

```
/plugin marketplace add luizfranzon/tools-claude-plugin
/plugin install tools@tools
```

Ou pelo terminal:

```sh
claude plugin marketplace add luizfranzon/tools-claude-plugin
claude plugin install tools@tools
```

Reinicie o Claude Code depois de instalar. Na primeira execução o MCP roda `npm ci` e `npm run build` sozinho (precisa de Node 20+).

## Atualização

```
/plugin marketplace update tools
```

Ou `claude plugin marketplace update tools` no terminal. O Claude Code só baixa uma versão nova quando `version` em `.claude-plugin/plugin.json` muda.

## Tools

| Tool | O que faz |
|------|-----------|
| `chrome_status`, `chrome_tabs`, `chrome_eval` | Lista abas e executa JS no Chrome do usuário, via extensão |
| `chrome_screenshot` | Screenshot da área visível de uma aba do Chrome |
| `android_webviews` | Lista as WebViews depuráveis dos apps Android conectados via adb (o mesmo que o `chrome://inspect` mostra) |
| `android_eval` | Executa JS na WebView de um app Android |
| `android_screenshot` | Screenshot da tela do device onde o app está aberto |
| `figma_extract` | Extrai um nó do Figma |
| `figma_export_image` | Exporta um nó do Figma como PNG (na resposta ou em arquivo) |
| `youtube_subtitles` | Legenda/transcrição de um vídeo do YouTube |

### Extensão do Chrome (tools `chrome_*`)

Em `chrome://extensions`, ative o modo desenvolvedor, clique em "Carregar sem compactação" e escolha a pasta `chrome-extension/` do plugin (fica em `~/.claude/plugins/marketplaces/tools/chrome-extension`). Depois de atualizar o plugin, recarregue a extensão na mesma página.

Várias sessões do Claude Code podem usar a extensão ao mesmo tempo: cada uma pega a primeira porta livre entre 17327 e 17336.

### Android (tools `android_*`)

- `adb` no PATH e o device aparecendo em `adb devices` (USB ou depuração sem fio).
- App buildado com debug de WebView habilitado (build debug do Capacitor/Ionic já vem assim).
- App aberto no device.
