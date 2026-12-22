# Testes de desempenho da EBAC Demo Store

[Script k6](testes.js) · [Resultados da execução local](RESULTADOS.md)

Dois cenários simultâneos exercitam a API REST da [EBAC Demo Store](https://github.com/EBAC-QE/ebac-demo-store-server). Um simula o cadastro e a manutenção de produtos. O outro faz o mesmo com clientes.

| Operação | Produtos | Clientes | Validação |
| --- | --- | --- | --- |
| Criar | `POST /api/products` | `POST /api/customers` | HTTP 201, ID e campos enviados |
| Listar | `GET /api/products` | `GET /api/customers` | HTTP 200 e ID criado presente na lista |
| Consultar | `GET /api/products/:id` | `GET /api/customers/:id` | HTTP 200, ID e dados originais |
| Atualizar | `PATCH /api/products/:id` | `PATCH /api/customers/:id` | HTTP 200, ID e novo preço ou sobrenome |
| Excluir | `DELETE /api/products/:id` | `DELETE /api/customers/:id` | HTTP 200 e ID do registro excluído |

## Preparar a API

Use um banco de testes dedicado. O script cria dados fictícios e remove os registros que criou no fim de cada ciclo. Uma interrupção forçada pode deixar registros no banco.

Para subir a API em uma pasta separada, use Git, Node.js, Yarn Classic e PostgreSQL. O exemplo usa o Docker Compose para iniciar o PostgreSQL com a configuração da EBAC.

```sh
git clone https://github.com/EBAC-QE/ebac-demo-store-server.git
cd ebac-demo-store-server
git checkout 05168f414a90fcbc93b81a5879aff0a9f5a7253a
yarn install --frozen-lockfile
npm run prisma:generate
docker compose -f docker-compose.db.yml up -d
```

Se já tiver PostgreSQL, pule o comando do Docker e configure `POSTGRESQL_URL` no ambiente da API para apontar para um banco de testes vazio. Aguarde o banco aceitar conexões e execute na pasta da API:

```sh
npm run db:migrate-up
npm run seed
npm start
```

## Rodar os testes

Com a API em execução e o [Grafana k6](https://grafana.com/oss/k6/) instalado, abra outro terminal **na pasta deste repositório**.

```sh
# Verificação rápida
k6 run testes.js

# Carga com subida e descida graduais
k6 run -e PERFIL=carga testes.js
```

O destino é local, em `http://127.0.0.1:3000/api`. Para outra porta, acrescente `-e PORTA=3001`. O script faz um único login em `POST /api/login` com o usuário de demonstração criado pelo seed. Para usar outra conta, defina `API_USER` e `API_PASSWORD` no ambiente do terminal. Os usuários virtuais compartilham o token.

| Perfil | Usuários virtuais por cenário | Duração |
| --- | --- | --- |
| `smoke` (padrão) | 1 | Um ciclo por cenário |
| `carga` | De 1 a 5, depois de 5 a 0 | 10 s de subida, 30 s com 5 usuários e 10 s de descida |

Cada usuário aguarda um segundo após cada ciclo de cinco operações. No pico da carga há dez usuários virtuais no total. Os ciclos em andamento têm até 30 segundos para terminar durante a redução da carga.

## Critérios de aprovação

Os limites foram definidos para este exercício e se aplicam **a cada operação** dos dois recursos. O login inicial fica fora das métricas por operação.

- Pelo menos uma requisição por operação.
- Menos de 1% de falhas HTTP.
- 100% das verificações de status e conteúdo aprovadas.
- No perfil de carga, percentil 95 (p95) do tempo de resposta abaixo de 500 ms.

O k6 retorna um código de saída diferente de zero se algum limite falhar. Para salvar as métricas localmente, adicione `--summary-export resumo.json` antes de `testes.js`. O k6 1.3.0 inclui o token de login no campo `setup_data` desse arquivo. Remova esse campo antes de compartilhar um novo resumo. Os JSONs incluídos em `resultados/` contêm somente métricas e verificações.
