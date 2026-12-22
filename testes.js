import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';

const perfil = __ENV.PERFIL || 'smoke';
const porta = __ENV.PORTA || '3000';
if (!['smoke', 'carga'].includes(perfil)) throw new Error('Use PERFIL=smoke ou PERFIL=carga.');
if (!/^\d+$/.test(porta) || Number(porta) < 1 || Number(porta) > 65535) {
  throw new Error('PORTA inválida.');
}
const base = `http://127.0.0.1:${porta}/api`;

function cenario(funcao) {
  if (perfil === 'smoke') {
    return { executor: 'per-vu-iterations', exec: funcao, vus: 1, iterations: 1 };
  }
  return {
    executor: 'ramping-vus',
    exec: funcao,
    startVUs: 1,
    stages: [
      { duration: '10s', target: 5 },
      { duration: '30s', target: 5 },
      { duration: '10s', target: 0 },
    ],
    gracefulRampDown: '30s',
  };
}

// O login fica fora das métricas por operação.
const thresholds = {};
for (const recurso of ['produtos', 'clientes']) {
  for (const acao of ['criar', 'listar', 'consultar', 'atualizar', 'excluir']) {
    const filtro = `{operacao:${recurso}_${acao}}`;
    thresholds[`http_reqs${filtro}`] = ['count>0'];
    thresholds[`http_req_failed${filtro}`] = ['rate<0.01'];
    thresholds[`checks${filtro}`] = ['rate==1'];
    if (perfil === 'carga') thresholds[`http_req_duration${filtro}`] = ['p(95)<500'];
  }
}

export const options = {
  scenarios: { produtos: cenario('produtos'), clientes: cenario('clientes') },
  thresholds,
  maxRedirects: 0,
};

function lerJson(resposta) {
  try {
    return resposta.json();
  } catch {
    return null;
  }
}

export function setup() {
  const login = http.post(`${base}/login`, JSON.stringify({
    username: __ENV.API_USER || 'admin',
    password: __ENV.API_PASSWORD || 'admin',
  }), { headers: { 'Content-Type': 'application/json' }, timeout: '10s' });
  const token = lerJson(login)?.accessToken;
  if (login.status !== 201 || !token) {
    throw new Error(`Falha no login (HTTP ${login.status}). Verifique a API e o usuário de teste.`);
  }
  return token;
}

function ciclo(token, rota, dados, alteracao) {
  const url = `${base}/${rota}`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  function requisitar(acao, metodo, id, corpo, validar) {
    const tags = {
      name: `${metodo} /api/${rota}${id ? '/:id' : ''}`,
      operacao: `${exec.scenario.name}_${acao}`,
    };
    const resposta = http.request(
      metodo, id ? `${url}/${encodeURIComponent(id)}` : url,
      corpo ? JSON.stringify(corpo) : null, { headers, tags, timeout: '5s' },
    );
    const json = lerJson(resposta);
    const esperado = metodo === 'POST' ? 201 : 200;
    check(resposta, {
      [`${tags.name} retorna ${esperado}`]: r => r.status === esperado,
      [`${tags.name} retorna os dados esperados`]: () => validar(json),
    }, tags);
    return json;
  }

  const confere = (objeto, campos) =>
    Object.keys(campos).every(chave => objeto?.[chave] === campos[chave]);
  const criado = requisitar('criar', 'POST', null, dados,
    item => Boolean(item?.id) && confere(item, dados));

  // Cada iteração manipula apenas o registro que acabou de criar.
  if (!criado?.id || !confere(criado, dados)) return;
  const id = criado.id;
  try {
    requisitar('listar', 'GET', null, null,
      lista => Array.isArray(lista) && lista.some(item => item?.id === id));
    requisitar('consultar', 'GET', id, null,
      item => item?.id === id && confere(item, dados));
    requisitar('atualizar', 'PATCH', id, alteracao,
      item => item?.id === id && confere(item, alteracao));
  } finally {
    requisitar('excluir', 'DELETE', id, null, item => item?.id === id);
  }
}

export function produtos(token) {
  const codigo = `k6-${exec.scenario.iterationInTest}`;
  ciclo(token, 'products', { name: codigo, itemPrice: 39.90 }, { itemPrice: 35.90 });
  sleep(1);
}

export function clientes(token) {
  const email = `k6-${exec.scenario.iterationInTest}@example.test`;
  ciclo(token, 'customers', { firstName: 'Teste', lastName: 'Carga', email }, { lastName: 'Atualizado' });
  sleep(1);
}
