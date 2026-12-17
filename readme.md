# Trânsito Pampulha

Relatório vivo do corredor **Otacílio Negrão de Lima × Av. Braúnas (Pampulha) ↔ Praça Sete (Centro)** — tempos de carro e transporte público, congestionamento e picos diários.

Repositório: https://github.com/thiagoafsilva/site-transito-belohorizonte

## Free tier (padrão)

- `USE_MOCK_TRAFFIC=true` por padrão: **nenhuma chamada à Google Routes** (custo zero).
- Só habilite Google com chave + `USE_MOCK_TRAFFIC=false` e `MAX_GOOGLE_CALLS_PER_DAY=96` (abaixo do free allowance).
- Frontend e API no plano Hobby da Vercel.

## Onde configurar a API do Google Maps

A chave fica **somente no backend** (nunca no frontend / nunca no Git).

1. Crie um projeto no [Google Cloud Console](https://console.cloud.google.com/).
2. Ative **Routes API** (e billing com quota/alerta no free tier).
3. Crie uma API key e restrinja por IP do servidor (ou restrições da Vercel, se aplicável).
4. Configure variáveis:

**Local** — `backend/.env` (copie de `.env.example`):

```bash
GOOGLE_MAPS_API_KEY=sua_chave
USE_MOCK_TRAFFIC=false
MAX_GOOGLE_CALLS_PER_DAY=96
```

**Produção (Vercel, projeto `backend`)** — Settings → Environment Variables:

| Variável | Valor |
|----------|--------|
| `GOOGLE_MAPS_API_KEY` | sua chave |
| `USE_MOCK_TRAFFIC` | `false` |
| `MAX_GOOGLE_CALLS_PER_DAY` | `96` |

Depois faça redeploy da API. Com `USE_MOCK_TRAFFIC=true` (padrão), o site continua gratuito com dados simulados.

## Estrutura

```
frontend/   Vite + React + TypeScript
backend/    Express + TypeScript (coleta horária + histórico JSON)
```

## Desenvolvimento local

```bash
# terminal 1
cd backend && cp ../.env.example .env && npm install && npm run dev

# terminal 2
cd frontend && echo 'VITE_API_BASE_URL=http://localhost:8787' > .env && npm install && npm run dev
```

## Deploy Vercel (Hobby / free)

URLs atuais (team `tafs2`):

- Site: https://frontend-plum-omega-mr4kitq9t3.vercel.app
- API: https://backend-alpha-eosin-49.vercel.app

Mock ativo por padrão (sem Google / sem custo). Coleta lazy na API quando o dado está vazio ou stale; cron diário no Hobby.

Dados estimados; não são oficiais da PBH/SUMOB.
