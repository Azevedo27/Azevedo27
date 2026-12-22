# Treino no condomínio

Aplicativo de musculação que monta a ficha com os equipamentos da academia do condomínio e completa com exercícios sem equipamento.

## O que faz
- **Montar:** marque os equipamentos ou envie foto ou vídeo. O Claude identifica e você confirma.
- **Treino:** ficha por dia, boneco 3D animado, registro de carga e repetições, descanso cronometrado, troca de exercício e sugestão de progressão.
- **Exercícios:** 55 movimentos em 3D, com busca e filtro.
- **Histórico:** frequência, volume e exportação em CSV (uma linha por série, separador `;` e vírgula decimal) para Excel, Power Query e Power BI.

## Arquivos (`app/`)
| Arquivo | Conteúdo |
|---|---|
| `js/dados.js` | Equipamentos, exercícios e parâmetros de cada objetivo |
| `js/gerador.js` | Regras que montam a ficha, as trocas e a progressão |
| `js/movimentos.js` | Pose inicial e final de cada exercício |
| `js/boneco.js` | Move e desenha o corpo 3D (three.js) |
| `modelo/corpo.bin`, `corpo-feminino.bin` | Corpos masculino e feminino com esqueleto e mapa muscular, gerados por `ferramentas/converter_modelo.py` |
| `js/midia.js` | Foto e vídeo para identificar equipamentos |
| `js/dadosusuario.js` | Gravação no navegador e na conta |
| `js/app.js` | Telas |

## Decisões
- A ficha sai de regras fixas, sem custo de uso. A IA entra só na identificação por imagem.
- Do vídeo são extraídos alguns quadros no próprio aparelho; o vídeo inteiro não é enviado.
- A identificação por imagem e a gravação na conta funcionam somente com o app publicado no Claude. Fora dele, os dados ficam no navegador e os equipamentos são marcados à mão.

## Licença do modelo 3D
O corpo vem do pacote npm `ecorche-body` 0.3.2. A malha é do MakeHuman (CC0) e o mapa muscular é do Z-Anatomy / BodyParts3D (CC BY-SA 4.0). Os arquivos `corpo*.bin` são versões adaptadas, sob a mesma CC BY-SA 4.0. O crédito precisa continuar visível na tela. Detalhes em `app/modelo/LICENSE.md`.

## Rodar e testar
```
npx serve app
node --test testes/*.test.js
```
