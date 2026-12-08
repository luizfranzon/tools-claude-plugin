# tools

Ferramentas que o Claude usa para observar e operar o ambiente do usuário.

## Language

### Inspeção do navegador

**Captura**:
Registro contínuo, em todas as abas do Chrome, do que acontece nelas antes mesmo de o Claude perguntar. Só existe enquanto há ao menos uma sessão do Claude Code conectada, é compartilhada entre as sessões e guarda só o mais recente de cada aba.
_Avoid_: gravação, monitoramento

**Requisição**:
Chamada de rede de API (Fetch ou XHR) ou navegação de documento, junto com sua resposta. Imagens, estilos, scripts e fontes não são Requisições.
_Avoid_: request, asset, recurso

**Mensagem de console**:
Qualquer coisa que a aba reporta no console: chamadas do código, exceções não tratadas, promises rejeitadas e avisos do próprio navegador.
_Avoid_: log

**Nível**:
Gravidade de uma Mensagem de console: `error` (inclui exceções e rejeições), `warn` ou `info` (inclui `console.log` e `console.debug`).
_Avoid_: tipo, severidade
