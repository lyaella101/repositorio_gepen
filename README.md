# Repositório GEPEN

Catálogo web de recomendações de materiais de língua e cultura japonesa do
Grupo de Ensino e Pesquisas Nipônicas (GEPEN), da Universidade Federal do Ceará.

Professores e bolsistas cadastram as recomendações; os estudantes consultam o
catálogo, sem precisar de conta.

Projeto desenvolvido para a disciplina Engenharia de Software.

## Funcionalidades

**Área pública (estudantes)**

- Catálogo de recomendações, das mais recentes para as mais antigas
- Busca por título, descrição, tags, categoria, tipo, nível, idioma e
  observações, sem diferenciar maiúsculas e acentos
- Filtros combináveis por tipo, categoria, tags, nível e idioma
- Detalhes de cada recomendação em uma janela, com link para o material
- Página **Privacidade** (link no rodapé), com o que o site coleta e guarda
- Reportar problema numa recomendação (link quebrado, tipo, categoria, tags,
  nível, idioma, título ou descrição, conteúdo inadequado ou outro), com
  sugestão do valor certo; a janela de detalhes se expande para mostrar o
  formulário ao lado das informações

**Área administrativa (professores e bolsistas)**

- Acesso da equipe pelo botão **Entrar** do cabeçalho
- Login, logout e alteração de senha
- Limite de tentativas de login
- Painel com a mesma busca do catálogo e filtros por tipo, categoria, nível e idioma
- Cadastro, edição e exclusão de recomendações, com tags por categoria
- Gerenciamento de contas (somente professores): criação com senha provisória
  enviada por e-mail, edição de nome e e-mail, desativação, reativação e
  redefinição de senha
- Recuperação de senha por e-mail ("Esqueci minha senha"), com link de uso
  único válido por 30 minutos
- Ao sair de um formulário de recomendação com alterações não salvas, o site
  pergunta antes de descartar
- Tela **Reportes**: problemas apontados pelos estudantes, agrupados por
  recomendação, com contagem por aspecto, sugestões mais votadas, comentários e
  teste automático do link; ações de marcar em análise, resolver e descartar
- Contador de reportes abertos no menu e indicador no painel; ao salvar a
  edição de uma recomendação com reportes abertos, o sistema pergunta se o
  problema foi resolvido
- Verificação de todos os links toda semana no site publicado (Cron Job da
  Vercel) e, a qualquer momento, pelo comando `npm run verificar-links`

## Tecnologias

- Node.js e Express
- PostgreSQL (extensões `unaccent` e `pgcrypto`)
- Front-end em React 19, com Vite (pasta `web/`)
- Bibliotecas: `pg`, `bcryptjs`, `express-session`, `connect-pg-simple`,
  `express-rate-limit`, `dotenv`

## Como rodar o projeto

### 1. Pré-requisitos

Instale, se ainda não tiver:

- [Git](https://git-scm.com)
- [Node.js](https://nodejs.org), versão 20 ou mais recente (a versão LTS do site serve)
- [PostgreSQL](https://www.postgresql.org), com o pgAdmin (já vem no instalador).
  Anote a senha do usuário `postgres` que você escolher na instalação.
- Um editor de código, como o [VS Code](https://code.visualstudio.com)

Para conferir se deu certo, abra um terminal e rode `git --version` e
`node --version`. Os dois devem mostrar um número de versão.

### 2. Baixar o projeto e instalar as dependências

```
git clone https://github.com/lyaella101/repositorio_gepen.git
cd repositorio_gepen
npm install
```

O `npm install` baixa as bibliotecas listadas no `package.json` para a pasta
`node_modules`. Essa pasta não vai para o repositório: cada pessoa gera a sua.

### 3. Criar o banco de dados

1. No pgAdmin, clique com o botão direito em **Databases** → **Create** →
   **Database...** e crie um banco chamado `gepen`.
2. Clique com o botão direito no banco `gepen` → **Query Tool**.
3. Abra cada script da pasta `db` (ícone de pasta do Query Tool), e rode com
   **F5**, **nesta ordem**:
   1. `01_schema.sql`: as tabelas
   2. `02_seed.sql`: tipos, categorias, níveis e tags
   3. `03_dados_teste.sql`: um professor de teste e recomendações de exemplo
      (**somente em desenvolvimento**, rodar uma única vez)
   4. `04_reportes.sql`: as tabelas de reportes (em um banco que já existe,
      basta rodar este arquivo uma vez)

### 4. Configurar as variáveis de ambiente

Copie o arquivo `.env.example` para um novo arquivo chamado `.env`:

```
copy .env.example .env      (Windows)
cp .env.example .env        (Linux e Mac)
```

Abra o `.env` e preencha:

- `DATABASE_URL`: o endereço do seu banco local, no formato
  ```
  postgresql://postgres:SUA_SENHA@localhost:5432/gepen
  ```
  trocando `SUA_SENHA` pela senha do usuário `postgres` da sua instalação
- `SESSION_SECRET`: uma chave aleatória, gerada com:
  ```
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

O arquivo `.env` não vai para o repositório: cada pessoa tem o seu, porque ele
guarda a senha do banco.

### 5. Iniciar o servidor

```
npm run dev
```

O terminal deve mostrar que o servidor está rodando. Deixe-o aberto enquanto
usa o site; para parar, aperte `Ctrl + C`.

Em desenvolvimento, o Express carrega o Vite junto: ao salvar um arquivo de
`web/`, a página se atualiza sozinha.

- Catálogo: http://localhost:3000
- Login: botão **Entrar**, no cabeçalho (ou direto em http://localhost:3000/entrar)
- Conta de teste: `professor.teste@ufc.br` / `SenhaTeste2026`

Para criar outras contas de teste pelo terminal:

```
node scripts/criar_admin.js "Nome" email@exemplo.com professor
```

O papel pode ser `professor` ou `bolsista`. A senha provisória é mostrada uma
única vez no terminal. Também é possível criar contas pela tela **Contas**,
entrando como professor.

### Problemas comuns

| Sintoma                                                     | Causa provável                                                          |
| ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| Erro de senha ou `DATABASE_URL` indefinida ao iniciar       | O `.env` não foi salvo, está com outro nome ou com a senha errada       |
| `database "gepen" does not exist`                           | O banco não foi criado, ou foi criado com outro nome                    |
| `relation "..." does not exist`                             | Os scripts do banco não foram rodados, ou foram rodados no banco errado |
| A página não mostra uma mudança feita no código             | Cache do navegador: aperte `Ctrl + F5`                                  |
| `EADDRINUSE` na porta 3000                                  | O servidor já está aberto em outro terminal                             |
| `Cannot use import statement` ou erros estranhos ao iniciar | Node.js antigo: confira com `node --version`                            |
| `Cannot find package 'vite'` ou `'react'`                   | Faltou rodar `npm install` depois de baixar esta versão                 |

## Como navegar pelo código

### Estrutura de pastas

```
db/                    scripts SQL (schema, seed, dados de teste e reportes)
scripts/               ferramentas de linha de comando (criar_admin.js e
                       verificar_links.js)
src/                   servidor (Express)
  server.js            configuração do servidor (ponto de partida)
  db.js                conexão com o banco
  middlewares/         requireAuth (está logado?) e requireProfessor (é professor?)
  routes/              rotas: auth, opcoes, cards, contas, reportes e cron
  utils/               validação e verificação de links (verificarLink.js
                       testa um link; verificarTodosLinks.js testa todos)
web/                   front-end (React)
  index.html           página única onde o React é montado
  public/              arquivos copiados como estão: img/, manifest e sw.js
  src/
    main.jsx           ponto de partida do React
    App.jsx            lista de endereços (rotas) e a tela de cada um
    roteador.jsx       troca de tela sem recarregar a página
    api.js             funções para conversar com o servidor
    util.js            funções pequenas (datas, busca sem acento...)
    style.css          estilos do site inteiro
    paginas/           uma tela por arquivo
    componentes/       peças reaproveitadas (cabeçalho, formulário, tags...)
    hooks/             lógica reaproveitada (sessão, listas do servidor...)
vite.config.js         configuração do Vite
dist/                  versão pronta para publicar (gerada por `npm run build`)
```

### Por onde começar a ler

1. **`db/01_schema.sql`**: as tabelas e como se ligam. Todo o resto depende delas.
2. **`src/server.js`**: a ordem em que o servidor monta tudo (sessão, proteção
   das rotas `/admin`, as rotas e, por último, o React).
3. **`web/src/App.jsx`**: os endereços do site e qual tela cada um abre.
4. **Um caminho completo**, do navegador ao banco. Por exemplo, o catálogo:
   `web/src/paginas/Catalogo.jsx` (faz `buscarLista("/cards")`) →
   `src/routes/cards.js` (rota `GET /cards`, que faz o `SELECT`) → banco.

Cada tela em `web/src/paginas/` conversa com as rotas de `src/routes/`:

| Endereço             | Tela                     | Rotas usadas                                            |
| -------------------- | ------------------------ | ------------------------------------------------------- |
| `/` (catálogo)       | `Catalogo.jsx`           | `routes/cards.js`, `routes/opcoes.js`                   |
| `/entrar`            | `Login.jsx`              | `routes/auth.js`                                        |
| `/painel`            | `Painel.jsx`             | `routes/cards.js`, `routes/opcoes.js`, `routes/auth.js` |
| `/painel/nova`       | `NovaRecomendacao.jsx`   | `routes/cards.js`, `routes/opcoes.js`                   |
| `/painel/editar/:id` | `EditarRecomendacao.jsx` | `routes/cards.js`, `routes/opcoes.js`                   |
| `/contas`            | `Contas.jsx`             | `routes/contas.js`                                      |
| `/senha`             | `Senha.jsx`              | `routes/auth.js`                                        |

Os endereços da versão antiga (`/login.html`, `/admin.html`...) redirecionam
para os novos.

## Aplicativo instalável (PWA)

O site pode ser instalado como aplicativo (no navegador do computador ou no
celular) e o catálogo abre mesmo sem internet, com as recomendações salvas
na última visita.

- `web/public/manifest.webmanifest`: nome, cores e ícones do aplicativo
- `web/public/sw.js`: o service worker. Tenta sempre a rede primeiro e usa o
  cache só quando a rede falha. As rotas `/admin`, login e logout nunca vão
  para o cache
- O registro do service worker fica em `web/src/main.jsx` e só acontece na
  versão publicada, para não guardar arquivos antigos durante o desenvolvimento

Para testar o PWA no computador, gere a versão publicada (`npm run build` e
depois `npm start`). No Chrome, abra as ferramentas de desenvolvedor (F12) →
aba **Application** → **Service workers** e **Manifest**. A opção **Offline**,
na aba **Network**, simula a falta de internet.

Ao mudar a lista de arquivos guardados no `sw.js`, troque a constante `VERSAO`.
O PWA só funciona em `localhost` ou em HTTPS.

Comportamentos do aplicativo:

- **Convite para instalar** (`ConviteInstalar.jsx`): no catálogo, botão
  "Instalar" no Android e no computador, e passo a passo no iPhone
- **Nova versão** (`AvisoAtualizacao.jsx`): o service worker novo fica
  esperando e aparece "Nova versão disponível." com o botão "Atualizar"; nada
  recarrega sozinho
- **Sem internet** (`AvisoOffline.jsx`): faixa "Você está sem internet." abaixo
  do cabeçalho; os botões de salvar ficam desativados até a conexão voltar
- **Cópia do catálogo**: as respostas guardadas no cache levam a data em que
  foram salvas (cabeçalho `X-Gepen-Salvo-Em`). Quando o catálogo vem da cópia,
  aparece um aviso com essa data; com mais de 7 dias, o aviso pede para
  conectar. A cópia não é apagada por idade, e o catálogo se atualiza sozinho
  quando a internet volta
- **Endereço do catálogo**: busca, filtros e página ficam no endereço
  (ex.: `/?nivel=3&busca=kanji&pagina=2`)
- **Fontes**: Dela Gothic One e Zen Maru Gothic vêm dos pacotes `@fontsource`
  e são servidas pelo próprio site, sem Google Fonts

## Regras de negócio e segurança

**Senhas**

- Entre 8 e 64 caracteres, e no máximo 72 bytes (limite do bcrypt)
- Guardadas somente como hash bcrypt, nunca em texto
- Ao alterar a senha, as outras sessões abertas da conta são encerradas

**Sessão**

- Guardada no PostgreSQL, em um cookie `httpOnly`
- Expira em 8 horas
- Todas as rotas que começam com `/admin` exigem login

**Limite de tentativas de login**

- Até 5 tentativas erradas por IP a cada 5 minutos
- Na 6ª tentativa, o acesso é bloqueado, inclusive com a senha correta
- A liberação é automática ao fim do período; logins corretos não contam
- A mensagem de erro não revela se o e-mail existe

**Contas e permissões**

- A primeira conta (professor) é criada pelo script `scripts/criar_admin.js`
- Qualquer professor pode criar professores e bolsistas
- Qualquer professor pode desativar bolsistas
- Somente o professor original (a primeira conta de professor) pode desativar
  outros professores
- Ninguém pode desativar a própria conta
- Contas desativadas não conseguem entrar, e suas sessões são encerradas
- Professores podem redefinir a senha de outras contas ativas, com as mesmas regras da desativação; a senha provisória é mostrada uma única vez e as sessões da conta são encerradas

**Recomendações**

- Obrigatórios: título, link, descrição, tipo, categoria, nível, idioma e de
  1 a 5 tags
- O link precisa usar `http` ou `https`
- As tags precisam pertencer à categoria da recomendação
- O cadastro e a edição gravam a recomendação e as tags juntas, em uma
  transação: se algo falhar, nada é gravado

**Busca e filtros**

- A busca procura em título, descrição, tags, categoria, tipo, nível, idioma e
  observações (no catálogo e no painel)
- Cada palavra digitada precisa aparecer em algum desses campos, mas não
  precisam estar juntas: "saudações n5" acha as recomendações com a tag
  Saudações e o nível N5
- Maiúsculas e acentos não importam, e o singular acha o plural nos casos
  comuns ("saudação" acha "Saudações", "frase" acha "Frases"). Casos
  irregulares não são tratados
- A busca e os filtros podem ser combinados; o resultado mostra as
  recomendações que atendem a todos eles
- No filtro de tags do catálogo, aparecem as recomendações que têm **qualquer
  uma** das tags marcadas (lógica "OU")
- "Limpar filtros" tira os filtros, mas mantém o termo de busca

**Reportes**

- Qualquer pessoa pode reportar, sem conta e sem informar nome ou e-mail
- É preciso marcar pelo menos um aspecto; "Outro" e "Título ou descrição"
  exigem comentário (até 500 caracteres)
- Sugestões são opcionais; uma sugestão igual ao valor atual é descartada, e as
  tags sugeridas precisam ser da categoria sugerida (ou da atual)
- Nenhum reporte muda a recomendação sozinho: quem decide é a equipe
- Professores e bolsistas podem ver e tratar os reportes
- Excluir uma recomendação apaga os reportes dela

**Proteção contra flood de reportes**

- Até 5 reportes por hora por IP (contador em memória) e 20 por dia (no banco)
- O mesmo IP só conta uma vez por recomendação a cada 24 horas
- Campo escondido e tempo mínimo de preenchimento (2,5 s) contra robôs
- Envios ignorados recebem a mesma resposta de sucesso, para quem tenta abusar
  não perceber
- O IP não é guardado: só um hash (HMAC-SHA256 com o `SESSION_SECRET`)
- A tela Reportes agrupa por recomendação: um flood vira uma linha com
  contagem alta, e não centenas de itens

**Teste automático dos links**

- Quando alguém reporta o link, o servidor testa o link antes de responder
  (até 8 segundos) e mostra o resultado na tela Reportes
- Toda segunda-feira, entre 6h e 7h (horário de Brasília), a Vercel testa
  todos os links e cria um reporte automático para cada link quebrado (sem
  repetir enquanto houver um aberto). Ver "Verificação semanal dos links" em
  Publicação
- `npm run verificar-links` faz o mesmo na hora, no seu computador (com a
  `DATABASE_URL` do banco que quiser verificar)
- "Quebrado" = página inexistente (404, 410), erro do servidor (5xx) ou domínio
  inexistente; sites que bloqueiam robôs (401, 403, 429) ficam como "não
  confirmado"
- O servidor só acessa endereços `http(s)` públicos: nomes que apontam para a
  rede interna (localhost, 10.x, 192.168.x, 169.254.x...) são recusados no
  momento da conexão, contra ataques de SSRF

## Decisões do projeto

| Decisão                            | Motivo                                                    |
| ---------------------------------- | --------------------------------------------------------- |
| Sessão com cookie em vez de JWT    | O logout precisa invalidar a sessão de verdade            |
| SQL direto, sem ORM                | Controle total das consultas e do schema                  |
| Tabela `administrador` com papel   | Permite professores e bolsistas com permissões diferentes |
| Tags vinculadas a uma categoria    | As tags aparecem conforme a categoria                     |
| Filtros com seleção única (select) | O catálogo tem poucas recomendações                       |
| Busca e filtros no navegador       | O catálogo é pequeno; os filtros ficam instantâneos       |
| Limite de tentativas na memória    | Mais simples, sem tabela nova                             |
| React com Vite no front-end        | Telas em componentes reaproveitáveis; Vite roda no Express em desenvolvimento |
| Roteador próprio, sem biblioteca   | Poucas telas; pode ser trocado por React Router se crescer |

## Banco de dados

9 tabelas: `administrador`, `tipo`, `categoria`, `nivel`, `tag`, `card`,
`card_tag`, `reporte` e `reporte_item` (mais a tabela `session`, criada
automaticamente pela biblioteca de sessões).

### Operações SQL da aplicação

| Operação | Funcionalidade                        | Onde                                 |
| -------- | ------------------------------------- | ------------------------------------ |
| `SELECT` | Login                                 | `routes/auth.js`                     |
| `SELECT` | Dados do usuário logado               | `routes/auth.js`                     |
| `SELECT` | Tipos, categorias, níveis e tags      | `routes/opcoes.js`                   |
| `SELECT` | Listagem do catálogo e do painel      | `routes/cards.js`                    |
| `SELECT` | Uma recomendação, para edição         | `routes/cards.js`                    |
| `SELECT` | Listagem de contas                    | `routes/contas.js`                   |
| `INSERT` | Cadastro de recomendação (`card`)     | `routes/cards.js`                    |
| `INSERT` | Tags da recomendação (`card_tag`)     | `routes/cards.js`                    |
| `INSERT` | Cadastro de conta (`administrador`)   | `routes/contas.js`                   |
| `UPDATE` | Alteração de senha                    | `routes/auth.js`                     |
| `UPDATE` | Edição de recomendação                | `routes/cards.js`                    |
| `UPDATE` | Desativação de conta                  | `routes/contas.js`                   |
| `UPDATE` | Redefinição de senha                  | `routes/contas.js`                   |
| `DELETE` | Exclusão de recomendação              | `routes/cards.js`                    |
| `DELETE` | Troca das tags na edição (`card_tag`) | `routes/cards.js`                    |
| `DELETE` | Encerramento de sessões               | `routes/auth.js`, `routes/contas.js` |
| `INSERT` | Reporte e seus aspectos               | `routes/reportes.js`                 |
| `SELECT` | Lista agrupada e resumo dos reportes  | `routes/reportes.js`                 |
| `UPDATE` | Analisar, resolver ou descartar       | `routes/reportes.js`                 |
| `INSERT` | Reporte automático de link quebrado   | `utils/verificarTodosLinks.js`       |

## Limitações conhecidas

- Os contadores do limite de tentativas ficam na memória e zeram quando o
  servidor reinicia
- Em redes compartilhadas (como a da universidade), várias pessoas usam o mesmo
  IP; erros de outras pessoas podem bloquear o login por até 5 minutos
- A disponibilidade dos links depende dos sites de origem
- O teste automático de links não acerta sempre: alguns sites bloqueiam
  robôs (fica "não confirmado") e um site fora do ar por alguns minutos aparece
  como quebrado
- O limite de 5 reportes por hora fica na memória: zera quando o servidor
  reinicia e, em hospedagens sem servidor fixo (como a Vercel), vale por
  instância; o limite diário e a regra de 24 horas ficam no banco e valem sempre
- A troca da senha provisória no primeiro acesso é uma orientação, e não é
  obrigatória pelo sistema
- As telas administrativas fazem parte do mesmo aplicativo React: sem login,
  o código chega ao navegador, mas os dados não carregam, porque as rotas
  `/admin` exigem sessão
- A busca e os filtros rodam no navegador; se o catálogo passar de alguns
  milhares de recomendações, a filtragem deve ir para o servidor

## Publicação

Para publicar, gere o front-end com `npm run build` (cria a pasta `dist/`) e
inicie o servidor com `npm start`. Ajustes necessários antes de publicar:

1. No `server.js`, ativar `app.set("trust proxy", 1)`
2. No cookie da sessão, usar `secure: true` (exige HTTPS)
3. Configurar na hospedagem as variáveis `DATABASE_URL` e `SESSION_SECRET`
4. No banco de produção, rodar somente `01_schema.sql`, `02_seed.sql` e
   `04_reportes.sql`
5. Criar a conta do professor rodando `scripts/criar_admin.js` com a
   `DATABASE_URL` do banco de produção, e entregar a senha provisória ao
   professor por um canal seguro
6. Usar, no banco de produção, um usuário próprio da aplicação, com permissão
   apenas no banco do projeto
7. Configurar na hospedagem a variável `CRON_SECRET` (ver abaixo)

### Verificação semanal dos links (Cron Job da Vercel)

O `vercel.json` agenda a chamada de `GET /cron/verificar-links` toda
segunda-feira às 9h UTC (6h em Brasília; no plano gratuito, a Vercel dispara
em algum momento dentro dessa hora). A rota está em `src/routes/cron.js`.

1. Na Vercel, abrir o projeto > Settings > Environment Variables e criar
   `CRON_SECRET` no ambiente Production, com uma sequência aleatória de pelo
   menos 16 letras e números (sem espaços)
2. Fazer um novo deploy (a variável só vale a partir do próximo deploy)
3. Conferir em Observability > Schedules > Cron Jobs: o agendamento aparece
   ali, com os botões para rodar na hora (Run) e ver o resultado (View Logs)

Detalhes:

- A Vercel envia o cabeçalho `Authorization: Bearer <CRON_SECRET>`. Sem ele,
  ou sem a variável configurada, a rota responde 401
- Só roda no deploy de produção (branch `main`), nunca nas prévias
- A função pode durar até 300 segundos (limite do plano gratuito). Depois de
  240 segundos, a verificação para de começar testes novos; a resposta informa
  quantos links ficaram sem testar (`naoVerificados`). Os links são testados em
  ordem aleatória, então os que ficarem de fora numa semana entram na outra
- A Vercel não repete a chamada se ela falhar; a próxima tentativa é na semana
  seguinte
- Para mudar o dia ou a hora, altere `schedule` no `vercel.json` (formato cron,
  sempre em UTC) e faça um novo deploy. No plano gratuito, o mínimo é uma vez
  por dia

## Backup e recuperação dos dados

O banco de produção fica no Neon (plano gratuito), que faz o backup sozinho.
Não há script nem rotina para rodar.

**Backup automático (histórico de 6 horas)**

O Neon guarda um histórico contínuo de todas as mudanças no banco. No plano
gratuito, esse histórico cobre as **últimas 6 horas** (até 1 GB de mudanças).

**Como restaurar um momento anterior**

1. Entrar no [console do Neon](https://console.neon.tech) e abrir o projeto
2. No menu lateral, abrir **Backup & Restore**
3. Escolher o branch principal (`main` / `production`) e o horário desejado,
   dentro das últimas 6 horas
4. Antes de confirmar, usar a consulta do próprio Neon (Time Travel) para
   conferir como os dados estavam naquele horário, sem alterar nada
5. Confirmar a restauração: o banco volta ao estado escolhido em segundos, e o
   Neon guarda um branch de backup com o estado de antes da restauração

**Cópia manual (snapshot) antes de mudanças grandes**

O plano gratuito permite **1 snapshot manual**, que não expira. Antes de rodar
um script SQL novo no banco de produção (como os da pasta `db/`), quem cuida
do banco deve:

1. Abrir **Backup & Restore** > **Snapshots** e criar um snapshot
2. Rodar o script
3. Se algo der errado, restaurar a partir do snapshot

Como só cabe 1 snapshot, o novo substitui o anterior (apague o antigo antes,
se o Neon pedir).

**Limites**

- Um erro percebido depois de 6 horas só pode ser desfeito pelo snapshot, se
  houver um
- Para guardar mais tempo de histórico, é preciso um plano pago do Neon
  (até 7 dias no plano Launch)

## Melhorias futuras

- Filtro por data (ano, mês e semana)
- Criação automática da conta do professor na primeira inicialização do servidor
- Servir as páginas administrativas somente com login, pelo servidor
