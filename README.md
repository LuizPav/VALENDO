# 🎬 AnimeQuiz

Quiz multiplayer em tempo real para jogar com amigos e adivinhar animes por **frames de episódios**, **personagens** ou **openings (áudio ou vídeo)** — com autocomplete inteligente, salas por código/link e túnel público integrado via Cloudflare Tunnel.

## ✨ Funcionalidades

- **3 Modos de Jogo selecionáveis no lobby:**
  - **🎬 Frames de Anime** — sorteia frames reais de episódios em HD via **TMDb API** (com fallback automático para **Kitsu API** caso não haja chave configurada).
  - **🧙 Personagens** — sorteia até 500 personagens populares via **AniList GraphQL API** (sem necessidade de API key).
  - **🎵 Openings (30s)** — sorteia aberturas oficiais via **AnisongDB**, permitindo escolher entre **Apenas Áudio (MP3)** ou **Vídeo + Áudio (WebM)** com limite rígido de 30 segundos.
- **Multiplayer em tempo real (Socket.IO):**
  - Criação e entrada em salas com código de 4 letras ou link de convite (`?room=XXXX`).
  - Número de rodadas personalizado (**1 a 200**) e seleção de dificuldade (**Top 60** até **Top 500**).
  - **Tentativa única por rodada**, sem cronômetro (a rodada encerra quando todos responderem ou clicarem em **Pular**).
  - **Pontuação para quem acertar primeiro** (+1 ponto exclusivo para o 1º acerto).
  - Tela de pontuação final com pódio e retorno automático ao lobby após **15 segundos**.
- **Autocomplete completo:** busca instantânea por título em inglês, português, romaji e apelidos sempre usando o catálogo completo.
- **Proteção contra trapaças:** proxy de imagens/mídias por token temporário, renderização de frames em `<canvas>`, bloqueio de botão direito/arraste e bloqueio de acesso direto à mídia em nova guia (`403`).
- **Responsivo:** otimizado para desktop e mobile (dropdown *drop-up* para não ficar atrás do teclado virtual).

## 🛠️ Tecnologias

- **Back-end:** Node.js, Express, Socket.IO, Cloudflare Tunnel (`cloudflared`)
- **Front-end:** HTML5, CSS3, JavaScript (Vanilla)
- **APIs externas:** TMDb API, Kitsu API, AniList GraphQL API e AnisongDB

## 🚀 Como rodar localmente

### Pré-requisitos
- [Node.js](https://nodejs.org/) v18 ou superior

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Copie o arquivo `.env.example` para `.env`:
```bash
cp .env.example .env
```

Edite o `.env` e adicione sua chave gratuita do [TMDb](https://www.themoviedb.org/settings/api) (aceita tanto a **Chave da API v3** quanto o **Token de Leitura v4**):
```env
TMDB_API_KEY=sua_chave_aqui
PORT=3000
```
> **Observação:** Se `TMDB_API_KEY` ficar vazio, o modo de Frames usa automaticamente a **Kitsu API** como fallback. Os modos **Personagens** (AniList) e **Openings** (AnisongDB) funcionam sem nenhuma chave.

### 3. Iniciar a aplicação

**Apenas local:**
```bash
npm start
```
Acesse em `http://localhost:3000`.

**Com link público para jogar com amigos (Cloudflare Tunnel):**
```bash
npm run tunnel
```
*(ou `npm run start:tunnel`)* — sobe o servidor e exibe a URL pública `https://....trycloudflare.com` direto no terminal.

## 🔌 Endpoints REST

Além do jogo via WebSockets, o servidor expõe endpoints úteis:

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/status` | Status dos catálogos carregados e salas ativas |
| `GET` | `/api/animes?limit=200` | Lista de animes e sinônimos para autocomplete |
| `GET` | `/api/characters?limit=200` | Lista de personagens (AniList) |
| `GET` | `/api/random-frame?pool=200` | Sorteia um frame de episódio com token proxy |
| `GET` | `/api/random-character?pool=200` | Sorteia um personagem com token proxy |
| `GET` | `/api/random-opening?pool=200&format=audio\|video` | Sorteia uma opening (áudio ou vídeo) |

## 📁 Estrutura do Projeto

```text
animequiz/
├── public/
│   ├── index.html       # Interface do lobby, jogo, revelação e pódio
│   ├── styles.css       # Estilos responsivos (desktop e mobile)
│   └── app.js           # Cliente Socket.IO, autocomplete e player de 30s
├── src/
│   ├── server.js        # Express, Socket.IO e proxy seguro de imagens/mídia
│   ├── game.js          # Lógica de salas, rodadas, pontuação e timers
│   ├── tmdb.js          # Provedor de animes e frames HD (TMDb)
│   ├── kitsu.js         # Provedor fallback de animes e frames (Kitsu)
│   ├── anilist.js       # Provedor GraphQL de personagens (AniList)
│   ├── openings.js      # Provedor de openings áudio/vídeo (AnisongDB)
│   ├── env.js           # Leitor leve de variáveis do .env
│   └── start-tunnel.js  # Inicializador integrado com Cloudflare Tunnel
├── .env.example
├── .gitignore
└── package.json
```
