# Trânsito Pampulha

Relatório vivo do corredor **Otacílio Negrão de Lima × Av. Braúnas (Pampulha) ↔ Praça Sete (Centro)** — tempos de carro e transporte público, congestionamento e picos diários.

Repositório: https://github.com/thiagoafsilva/site-transito-belohorizonte

## Free tier (padrão)

- `USE_MOCK_TRAFFIC=true` por padrão: **nenhuma chamada à Google Routes** (custo zero).
- Só habilite Google com chave + `USE_MOCK_TRAFFIC=false` e `MAX_GOOGLE_CALLS_PER_DAY=96` (abaixo do free allowance).
- Frontend e API no plano Hobby da Vercel.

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
