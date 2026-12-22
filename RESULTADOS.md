# Resultados dos testes de desempenho

Na execução local de 22/12/2026, as dez operações passaram nos [critérios do exercício](README.md#critérios-de-aprovação). A criação de produtos teve o maior p95, **13,12 ms**, para um limite de 500 ms. A maior duração individual foi de 103,71 ms na criação de clientes.

| Métrica | Teste rápido | Teste de carga |
| --- | ---: | ---: |
| Pico de usuários virtuais | 2 | 10 |
| Ciclos completos | 2 | 404 |
| Requisições aos dois recursos | 10 | 2.020 |
| Requisições de login | 1 | 1 |
| Falhas HTTP | 0 | 0 |
| Verificações aprovadas | 20 de 20 | 4.040 de 4.040 |

## Tempos por operação no teste de carga

Cada linha reúne 202 requisições. Os tempos estão em milissegundos. O p95 indica o tempo até o qual 95% das requisições foram atendidas.

| Operação | Média de produtos | p95 de produtos | Média de clientes | p95 de clientes |
| --- | ---: | ---: | ---: | ---: |
| Criar | 7,64 | 13,12 | 7,77 | 12,75 |
| Listar | 4,18 | 5,90 | 4,31 | 5,86 |
| Consultar por ID | 4,64 | 6,56 | 5,04 | 6,72 |
| Atualizar | 5,90 | 8,24 | 5,81 | 8,53 |
| Excluir | 5,28 | 7,08 | 5,16 | 6,90 |

A vazão média, incluindo o login, foi de **40,16 requisições por segundo**. O k6 manteve dez usuários simultâneos por 30 segundos, com dez segundos de subida e dez de descida. Antes e depois de cada teste, a consulta das duas listas retornou zero registros.

## Ambiente e alcance

- Windows, k6 1.3.0, Node.js 24.18.0 e PostgreSQL 19.0 em instância local isolada.
- [API da EBAC na revisão testada](https://github.com/EBAC-QE/ebac-demo-store-server/tree/05168f414a90fcbc93b81a5879aff0a9f5a7253a), com a escuta limitada a `127.0.0.1` e até oito conexões do Prisma.
- API, banco e gerador de carga na mesma máquina. Os registros existiram apenas durante os ciclos de teste. Para estimar o desempenho com catálogos grandes ou tráfego externo, seria preciso repetir o teste nessas condições.

Consulte as métricas e verificações do k6 para o [teste rápido](resultados/smoke.json) e o [teste de carga](resultados/carga.json). Os valores da tabela foram arredondados a partir do JSON.
