# X-Ray Real (Determinístico) — Next.js + Tailwind (Vercel-safe)

Este projeto faz um “X-Ray” não-generativo (determinístico) para prints de iPhone e frames do Instagram:
- Limpa macroblocos / ringing / halos
- Realça microtextura (trama) e estrutura (dobras) de forma controlada
- Inclui modo Residual (diferença) para validar que não está “inventando” textura
- 100% client-side (compatível com Vercel)

## Como rodar no VS Code
1) Abra a pasta `xray-real-app`
2) Instale dependências
3) Rode em desenvolvimento
4) Faça deploy no Vercel como projeto Next.js normal

## Dicas práticas para Instagram
- Prefira frames sem motion blur
- Para moiré/ondas: aumente Deblocking/Deringing e reduza Microtexture
- Para seda/cetim: aumente Highlight Protection
