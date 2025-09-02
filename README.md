# 🌪️ Chaos Engineering Microservices Demo

## 🎯 Visão Geral

Este projeto demonstra **Chaos Engineering** em um ecossistema de microsserviços, mostrando como padrões de resiliência mantêm sistemas funcionais sob condições adversas. 

O sistema simula um e-commerce com **orders**, **payments** e **inventory**, incluindo injeção controlada de falhas e observabilidade completa.

### 🏗️ Arquitetura

```mermaid
graph TD
    A[Load Generator] --> B[Orders API]
    B --> C[Payments API]
    B --> D[Inventory API]
    
    E[Chaos Controller] --> B
    E --> C
    E --> D
    E --> F[Toxiproxy]
    E --> G[Container Control]
    
    H[Dashboard] --> E
    H --> I[Grafana]
    
    B --> J[OpenTelemetry]
    C --> J
    D --> J
    J --> K[Jaeger]
    J --> L[Prometheus]
    L --> I
```

### 🧩 Componentes

| Componente | Tecnologia | Porta | Descrição |
|------------|------------|-------|-----------|
| **Orders API** | Fastify + Node.js | 3001 | Orquestrador com padrões de resiliência |
| **Payments API** | Fastify + Node.js | 3002 | Simulação de pagamentos |
| **Inventory API** | Fastify + Node.js | 3003 | Controle de estoque |
| **Chaos Controller** | Fastify + Docker API | 8080 | Injetor de falhas centralizado |
| **Dashboard** | Next.js + Tailwind | 3010 | Interface web de controle |
| **Grafana** | Grafana | 3000 | Dashboards e visualizações |
| **Prometheus** | Prometheus | 9090 | Coleta de métricas |
| **Jaeger** | Jaeger | 16686 | Tracing distribuído |

## 🚀 Quick Start

### Pré-requisitos
- Docker & Docker Compose
- 8GB RAM disponível
- Portas 3000-3010, 8080, 9090, 16686 livres

### Início Rápido
```bash
# Clone o repositório
git clone <repo-url>
cd caos

# Iniciar ambiente completo
./scripts/start.sh

# Aguarde ~2 minutos para todos os serviços subirem
```

### 🌐 Pontos de Acesso

| Interface | URL | Credenciais |
|-----------|-----|-------------|
| **Dashboard Principal** | http://localhost:3010 | - |
| **Grafana** | http://localhost:3000 | admin / admin |
| **Jaeger Tracing** | http://localhost:16686 | - |
| **Prometheus** | http://localhost:9090 | - |
| **Chaos Controller** | http://localhost:8080 | - |

## 🧪 Funcionalidades de Chaos Engineering

### Padrões de Resiliência Implementados

1. **Circuit Breaker** - Previne cascata de falhas
2. **Retry com Backoff** - Recuperação automática
3. **Timeout** - Prevenção de travamento
4. **Fallback** - Degradação graciosa
5. **Bulkhead** - Isolamento de recursos

### Tipos de Falhas Suportadas

#### 🔧 Falhas de Serviço
- **Latência**: 0ms a 10s + jitter
- **Erro Rate**: 0% a 100%
- **Erros Específicos**: Timeout, conexão, validação

#### 🐳 Falhas de Container
- **Kill**: Mata container (SIGKILL/SIGTERM)
- **Stop/Start**: Para/inicia containers
- **Restart**: Reinicialização controlada

#### 🌐 Falhas de Rede (Toxiproxy)
- **Latência**: Atraso + jitter na rede
- **Bandwidth**: Limitação de banda
- **Timeout**: Timeouts de conexão
- **Slow Close**: Conexões lentas

### 📈 Cenários Pré-definidos

| Cenário | Duração | Descrição |
|---------|---------|-----------|
| **high-latency** | 1min | Latência 1-3s em todos serviços |
| **partial-outage** | 1.5min | 30-70% de erro em serviços |
| **intermittent-errors** | 2min | Erros esporádicos + latência |
| **cascade-failure** | 3min | Falha em cascata payments → orders → inventory |

## 📊 Observabilidade

### Métricas Coletadas
- **HTTP**: Requests/s, latência, erro rate
- **Business**: Orders, payments, inventory ops
- **Resilience**: Circuit breaker status, fallbacks
- **Chaos**: Latência injetada, error rate, experimentos ativos

### Dashboards Grafana
- **Chaos Engineering**: Visão geral do sistema + caos
- **Service Performance**: Métricas detalhadas por serviço
- **Container Resources**: Uso de CPU/memória
- **Network Health**: Status de proxies e toxics

### Distributed Tracing
- Traces completos de requests cross-service
- Visualização de latência e erros
- Correlação entre chaos e performance

## 🧪 Testes de Carga

Execute testes com k6:

```bash
# Menu interativo
./scripts/run-tests.sh

# Ou diretamente:
docker-compose run --rm k6 run /scripts/basic-load.js
```

### Scripts Disponíveis

| Script | Duração | VUs | Descrição |
|--------|---------|-----|-----------|
| `basic-load.js` | 5min | 10 | Baseline de performance |
| `stress-test.js` | 37min | 200 | Teste de stress/capacidade |
| `realistic-user.js` | 50min | 50 | Simulação de usuários reais |
| `chaos-test.js` | 15min | 25 | Teste de resiliência com caos |

## 🎮 Como Usar

### 1. Estabelecer Baseline
```bash
# Iniciar ambiente
./scripts/start.sh

# Executar teste básico
./scripts/run-tests.sh # Escolher opção 1

# Observar métricas no Grafana
open http://localhost:3000
```

### 2. Aplicar Chaos via Dashboard
1. Abra http://localhost:3010
2. Vá para aba "Chaos Engineering"
3. Escolha um cenário ou configure manualmente
4. Monitore no Grafana os efeitos

### 3. Aplicar Chaos via API
```bash
# Cenário de alta latência
curl -X POST http://localhost:8080/scenarios/high-latency

# Latência customizada
curl -X POST http://localhost:8080/services/orders-api/chaos/latency \
  -H "Content-Type: application/json" \
  -d '{"latencyMs": 2000, "jitterMs": 500}'

# Erro rate customizado
curl -X POST http://localhost:8080/services/payments-api/chaos/errors \
  -H "Content-Type: application/json" \
  -d '{"errorRate": 0.3}'

# EMERGENCY STOP
curl -X POST http://localhost:8080/emergency-stop
```

### 4. Testar Resiliência
```bash
# Durante aplicação de caos, executar:
./scripts/run-tests.sh # Escolher opção 4

# Observar:
# - Degradação graciosa
# - Circuit breakers abrindo
# - Fallbacks sendo usados
# - Recovery após reset
```

## 🔍 Cenários de Demonstração

### Cenário 1: Validação de Circuit Breaker
1. Injetar 80% error rate no payments-api
2. Executar load test
3. Observar circuit breaker abrindo no Grafana
4. Verificar fallbacks no dashboard

### Cenário 2: Cascade Failure
1. Aplicar cenário `cascade-failure`
2. Observar falha se propagando:
   - Payments falha (80% error)
   - Orders degrada (latência alta)
   - Inventory afetado (erros esporádicos)
3. Acompanhar recovery automático

### Cenário 3: Network Partitioning
1. Adicionar latência de rede via Toxiproxy
2. Testar timeouts e retries
3. Observar distribuição de latência

## 🛠️ Desenvolvimento

### Estrutura do Projeto
```
caos/
├── services/           # Microsserviços
│   ├── orders-api/
│   ├── payments-api/
│   └── inventory-api/
├── chaos-controller/   # Controlador de caos
├── dashboard/          # Interface web
├── observability/      # Configuração Grafana/Prometheus
├── load-generator/     # Scripts k6
├── scripts/           # Utilitários
└── docker-compose.yml
```

### Adicionando Novos Padrões
1. Implementar no serviço (circuit breaker, retry, etc.)
2. Adicionar métricas customizadas
3. Criar endpoints de chaos
4. Atualizar dashboards Grafana

## 🐛 Troubleshooting

### Serviços não sobem
```bash
# Verificar logs
docker-compose logs orders-api

# Reiniciar serviço específico
docker-compose restart orders-api

# Cleanup completo
docker-compose down -v && ./scripts/start.sh
```

### Performance Issues
- Verificar memória disponível (8GB+ recomendado)
- Reduzir VUs nos testes de carga
- Monitorar recursos no htop/Activity Monitor

### Chaos não funciona
```bash
# Verificar chaos controller
curl http://localhost:8080/health

# Reset manual
curl -X POST http://localhost:8080/emergency-stop
```

## 📚 Referências

- [Principles of Chaos Engineering](https://principlesofchaos.org/)
- [Circuit Breaker Pattern](https://martinfowler.com/bliki/CircuitBreaker.html)
- [OpenTelemetry](https://opentelemetry.io/)
- [Grafana Dashboards](https://grafana.com/docs/)

## 🤝 Contribuição

1. Fork o projeto
2. Crie feature branch (`git checkout -b feature/nova-funcionalidade`)
3. Commit mudanças (`git commit -m 'Adiciona nova funcionalidade'`)
4. Push branch (`git push origin feature/nova-funcionalidade`)
5. Abra Pull Request

## 📄 Licença

MIT License - veja [LICENSE](LICENSE) para detalhes.
