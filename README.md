# 🔴 VALENDO

![Node.js](https://img.shields.io/badge/Node.js-18%2B-10b981?style=flat-square&logo=node.js&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-101115?style=flat-square&logo=socket.io&logoColor=white)
![Status](https://img.shields.io/badge/NO%20AR-Multiplayer-d41640?style=flat-square)

Quiz multiplayer em tempo real com estética de transmissão ao vivo para jogar com amigos na call — sem cadastro. Adivinhe **animes**, **personagens**, **openings (áudio ou vídeo)**, **séries**, **filmes** e desafios no **Modo DLE** em partidas **F4L**, **2v2** ou **3v3** com revezamento.

## ✨ Funcionalidades

### 6 Modos de Jogo selecionáveis no lobby
- **🎬 Animes** — frames reais de episódios em HD via **TMDb API** (com fallback automático para **Kitsu API**).
- **🧙 Personagens** — retratos oficiais via **AniList GraphQL API** (sem necessidade de API key), com filtro opcional por animes específicos.
- **🎵 Openings (30s)** — aberturas oficiais via **AnisongDB**, escolhendo entre **Apenas Áudio (MP3)** ou **Vídeo + Áudio (WebM)** com limite rígido de 30 segundos.
- **📺 Séries** — frames de episódios de séries de TV via **TMDb API**.
- **🎞️ Filmes** — cenas de filmes sem texto via **TMDb API**.
- **🧩 Modo DLE** — pistas por atributo (verde exato, amarelo parcial, vermelho errado e setas ↑/↓) em **9 temas** ou **Todos (Aleatório)**.

### Temas do Modo DLE

| Tema | Fonte Principal | Exemplos de Atributos |
| --- | --- | --- |
| **One Piece** | One Piece API | Filiação, Raça, Akuma no Mi, Haki, Recompensa, Altura, Primeiro Arco, Status |
| **Naruto** | Dattebayo API | Gênero, Afiliação, Clã, Kekkei, Chakra, Bijū, Rank, Estreia, Status, Altura |
| **Pokémon** | PokéAPI GraphQL (Gen 1–3) | Tipo 1, Tipo 2, Geração, Cor, Habitat, Estágio, Altura, Peso, Habilidade |
| **Dragon Ball** | Dragon Ball API | Gênero, Raça, Afiliação, Planeta, Ki Base, Ki Máximo, Formas |
| **Attack on Titan** | AniList GraphQL *(fallback Jikan)* | Gênero, Status, Regimento, Titã / Espécie, Altura, Idade |
| **Demon Slayer** | Demon Slayer API *(fallback Jikan)* | Gênero, Raça, Afiliação, Respiração / Arte, Idade |
| **My Hero Academia** | AniList GraphQL *(fallback Jikan)* | Gênero, Afiliação, Tipo de Quirk, Altura, Idade, Status |
| **Black Clover** | AniList GraphQL *(fallback Jikan)* | Gênero, Esquadrão, Magia, Reino, Grimório, Altura, Idade |
| **Animes em Geral** | AniList GraphQL | Anime, Estúdio, Papel, Gênero, Gêneros, Ano, Favoritos |

### Formato de Disputa (`F4L`, `2v2` e `3v3`)
- **F4L (Todos contra Todos):** todos respondem simultaneamente.
- **2v2 / 3v3 (Revezamento por time):** colegas do mesmo time respondem um após o outro enquanto o time adversário corre em paralelo. Ao passar para o próximo colega, o **cronômetro daquele time reinicia** para o tempo cheio da rodada.
- **Pedir a vez:** quem está na espera pode pedir a vez ao colega ativo; se o colega aceitar e passar a vez, conta como **pulo** para quem passou e a fila promove imediatamente quem pediu.
- **Balanceamento:** escolha livre de **Time A / Time B** no lobby e botão **Balancear** exclusivo do anfitrião.

### Pontuação e Ritmo
- **Tentativa Única (Clássico):** 1 chute (ou *Pular*), veredito revelado só no fim e **+1 pt** exclusivo para o 1º acerto. No **Modo DLE Clássico**, o 1º acerto **encerra a rodada imediatamente**.
- **Velocidade (Gartic):** chutes ilimitados rendendo **10 / 8 / 6 / 5 / 4 pts** por ordem de acerto; o placar ao vivo exibe **`Acertou`** em verde (pontos revelados no fim).
- **Configuração flexível:** rodadas de **1 a 200**, tempo opcional (**10s a 120s** ou livre), filtros de popularidade/gêneros/demografias/ano mínimo e rodada automática de **desempate**.

### Experiência, Proteção e Responsividade
- Salas com código de 4 caracteres ou link de convite (`?room=XXXX`), reconexão rápida no F5 (25s), moderação do anfitrião e pódio com retorno automático ao lobby em **15s**.
- Proxy de imagens e mídias por token temporário, renderização de frames em `<canvas>`, bloqueio de botão direito/arraste e bloqueio de acesso direto à mídia (`403`).
- Interface **Late-Night Broadcast Eyecatch** adaptada para desktop, tela dividida, tablet e mobile (alvos de toque `>= 44px` e tabela DLE sem scroll horizontal).

## 🛠️ Tecnologias

- **Back-end:** Node.js, Express, Socket.IO, Cloudflare Tunnel (`cloudflared`)
- **Front-end:** HTML5, CSS3, JavaScript (Vanilla)
- **APIs:** TMDb API, Kitsu API, AniList GraphQL API, Jikan API, AnisongDB, One Piece API, Dattebayo API, PokéAPI GraphQL, Dragon Ball API e Demon Slayer API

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

Adicione sua chave gratuita do [TMDb](https://www.themoviedb.org/settings/api) (aceita **API Key v3** ou **Read Access Token v4**):
```env
TMDB_API_KEY=sua_chave_aqui
PORT=3000
```
> **Observação:** Sem `TMDB_API_KEY`, o modo **Animes** usa automaticamente a **Kitsu API** como fallback. Os modos **Personagens**, **Openings** e **Modo DLE** funcionam sem nenhuma chave.

### 3. Iniciar a aplicação

**Apenas local:**
```bash
npm start
```
Acesse em `http://localhost:3000`.

**Com link público (Cloudflare Tunnel):**
```bash
npm run tunnel
```
*(ou `npm run start:tunnel`)* — sobe o servidor e exibe a URL pública `https://....trycloudflare.com` direto no terminal.

## ☁️ Deploy no Render

1. Crie um **New → Web Service** conectado a este repositório.
2. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Adicione a variável de ambiente `TMDB_API_KEY` (opcional se quiser usar apenas Kitsu/AniList/Openings/DLE).

> No Render, o subdomínio `*.onrender.com` é fixo no nome escolhido ao criar o serviço; para trocar a URL depois, crie um novo Web Service ou conecte um domínio próprio em **Settings → Custom Domains**.

## 🔌 Endpoints REST

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/status` | Status dos catálogos carregados e salas ativas |
| `GET` | `/api/animes?limit=200` | Lista de animes e sinônimos para autocomplete |
| `GET` | `/api/characters?limit=200` | Lista de personagens (AniList) |
| `GET` | `/api/character-animes` | Lista de animes disponíveis para filtro de personagens |
| `POST` | `/api/character-animes/ensure` | Sob demanda: carrega personagens de animes específicos via AniList |
| `GET` | `/api/dle/themes` | Status e contagem dos 9 temas do Modo DLE |
| `GET` | `/api/room/:code` | Preview de sala existente |
| `GET` | `/api/random-frame` | Sorteia um frame de episódio com token proxy |
| `GET` | `/api/random-character` | Sorteia um personagem com token proxy |
| `GET` | `/api/random-opening?format=audio\|video` | Sorteia uma opening (áudio ou vídeo) |

## 📁 Estrutura do Projeto

```text
valendo/
├── public/
│   ├── index.html       # Interface do lobby, jogo, DLE, revelação e pódio
│   ├── styles.css       # Estilos responsivos (Late-Night Broadcast Eyecatch)
│   └── app.js           # Cliente Socket.IO, autocomplete, DLE e player de 30s
├── src/
│   ├── server.js        # Express, Socket.IO e proxy seguro de imagens/mídia
│   ├── game.js          # Salas, rodadas, F4L/2v2/3v3, Pedir a vez e timers
│   ├── dle.js           # Orquestrador Multi-API e cache local do Modo DLE
│   ├── dle-data.js      # Definições de temas, traduções e enriquecimento DLE
│   ├── tmdb.js          # Provedor de animes e frames HD (TMDb)
│   ├── tmdb-media.js    # Provedor de séries e filmes (TMDb)
│   ├── kitsu.js         # Provedor fallback de animes e frames (Kitsu)
│   ├── anilist.js       # Provedor GraphQL de personagens (AniList)
│   ├── anilist-meta.js  # Metadados de gêneros e popularidade (AniList)
│   ├── openings.js      # Provedor de openings (AnisongDB)
│   ├── filters.js       # Normalização de filtros de sorteio
│   ├── env.js           # Carregador simples de .env
│   └── start-tunnel.js  # Runner com Cloudflare Tunnel
├── DESIGN.md            # Documentação do sistema de design
├── PRODUCT.md           # Definição de produto
└── package.json
```
