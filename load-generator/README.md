# Load Generator Scripts

This directory contains k6 load testing scripts designed for the Chaos Engineering microservices demo.

## Prerequisites

1. Install k6: https://k6.io/docs/get-started/installation/
2. Make sure all services are running via docker-compose

## Scripts Overview

### 1. Basic Load Test (`basic-load.js`)
**Purpose**: Baseline performance testing with normal user behavior  
**Duration**: ~5 minutes  
**Load**: 10 virtual users  

```bash
k6 run basic-load.js
```

**Environment Variables**:
- `BASE_URL`: Orders API URL (default: http://localhost:3001)
- `VERBOSE`: Set to '1' for detailed logging

**Use Cases**:
- Performance baseline establishment
- Regression testing after code changes
- Continuous integration testing

### 2. Stress Test (`stress-test.js`)
**Purpose**: High-load testing to find system breaking points  
**Duration**: ~37 minutes  
**Peak Load**: 200 virtual users  

```bash
k6 run stress-test.js
```

**Features**:
- Gradual ramp-up to identify bottlenecks
- Large orders with multiple items
- Higher error tolerance (30%)
- Spike testing phase

**Use Cases**:
- Capacity planning
- Infrastructure sizing
- Performance optimization validation

### 3. Realistic User Simulation (`realistic-user.js`)
**Purpose**: Simulate real user journeys and behaviors  
**Duration**: ~50 minutes  
**Load**: 20-50 virtual users with realistic patterns  

```bash
k6 run realistic-user.js
```

**User Types**:
- **Browser**: Slow, thoughtful users (2-8s think time)
- **Mobile**: Quick interactions (1-4s think time)
- **Power User**: Fast, efficient users (0.5-2s think time)  
- **Price Checker**: Browse a lot, rarely buy (80% abandonment)

**Features**:
- Multi-step user journeys (browse → check inventory → order)
- Realistic abandonment rates
- Product browsing simulation
- Different user behavior patterns

### 4. Chaos Engineering Test (`chaos-test.js`)
**Purpose**: Test system resilience under failure conditions  
**Duration**: ~15 minutes  
**Load**: 15-25 virtual users + chaos injection  

```bash
k6 run chaos-test.js
```

**Features**:
- Automatic chaos scenario injection
- Resilience pattern validation
- Circuit breaker monitoring
- Graceful degradation testing

**Metrics Tracked**:
- `resilient_requests`: Succeeded despite chaos
- `degraded_requests`: Used fallbacks gracefully  
- `failed_requests`: Completely failed
- `chaos_errors`: Errors from chaos injection

## Running Tests

### Basic Usage
```bash
# Run with default settings
k6 run basic-load.js

# Run with custom base URL
k6 run --env BASE_URL=http://production.example.com basic-load.js

# Run with verbose logging
k6 run --env VERBOSE=1 basic-load.js
```

### Advanced Options
```bash
# Save results to file
k6 run --out json=results.json basic-load.js

# Run with custom VU count (override script settings)
k6 run --vus 50 --duration 10m basic-load.js

# Run multiple scripts in sequence
k6 run basic-load.js && k6 run stress-test.js
```

### Environment Configuration
```bash
export BASE_URL=http://localhost:3001
export INVENTORY_URL=http://localhost:3003
export PAYMENTS_URL=http://localhost:3002
export CHAOS_CONTROLLER_URL=http://localhost:8080
export VERBOSE=1

k6 run realistic-user.js
```

## Interpreting Results

### Key Metrics

**HTTP Metrics**:
- `http_req_duration`: Response times (check P95)
- `http_req_failed`: Failed request rate
- `http_reqs`: Total requests per second

**Custom Metrics**:
- `errors`: Overall error rate
- `user_journey_success`: Complete user journey success rate
- `order_attempts` vs `order_completions`: Conversion rate
- `resilient_requests`: Chaos resilience rate

### Success Thresholds

| Test Type | P95 Response Time | Error Rate | Success Rate |
|-----------|-------------------|------------|--------------|
| Basic Load | < 5s | < 10% | N/A |
| Stress Test | < 10s | < 30% | N/A |
| Realistic User | < 8s | < 15% | > 70% |
| Chaos Test | < 20s | Variable | > 30% resilient |

### Common Issues

**High Error Rate**:
- Check service health: `docker-compose ps`
- Review service logs: `docker-compose logs [service-name]`
- Check resource utilization

**High Response Times**:
- Monitor Grafana dashboards
- Check for circuit breaker activations
- Review database/external service performance

**Chaos Test Failures**:
- Ensure Chaos Controller is running
- Check if chaos scenarios are being applied
- Review circuit breaker and fallback implementations

## Integration with Monitoring

All tests are designed to work with the provided observability stack:

1. **Prometheus**: Collects metrics from all services
2. **Grafana**: Visualizes performance during tests  
3. **Jaeger**: Shows distributed traces for failed requests

### Recommended Workflow

1. Start monitoring: `docker-compose up -d`
2. Open Grafana: http://localhost:3000 (admin/admin)
3. Run baseline test: `k6 run basic-load.js`
4. Analyze results in Grafana
5. Run chaos test: `k6 run chaos-test.js`
6. Compare resilience metrics

## Chaos Test Scenarios

The chaos test automatically applies these scenarios:

- **high-latency**: 1-3 second delays
- **partial-outage**: 30-70% error rates  
- **intermittent-errors**: Variable latency + low error rates

Monitor the "Chaos Engineering" dashboard in Grafana to see the effects.

## Troubleshooting

### Service Not Responding
```bash
# Check service health
curl http://localhost:3001/health
curl http://localhost:3002/health  
curl http://localhost:3003/health

# Check service status
docker-compose ps
docker-compose logs orders-api
```

### k6 Installation Issues
```bash
# macOS with Homebrew
brew install k6

# Ubuntu/Debian
sudo apt update
sudo apt install k6

# Windows with Chocolatey  
choco install k6
```

### Performance Tuning
- Increase Docker memory limits for high-load tests
- Adjust ulimits for connection limits
- Monitor host system resources during tests
