#!/bin/bash

# Chaos Engineering Demo - Startup Script

set -e

echo "🌪️  Starting Chaos Engineering Demo Environment"
echo "=============================================="

# Create necessary directories
echo "📁 Creating directories..."
mkdir -p reports
mkdir -p observability/prometheus/data
mkdir -p observability/grafana/data

# Start all services
echo "🚀 Starting services..."
docker-compose up -d

# Wait for services to be ready
echo "⏳ Waiting for services to start..."
sleep 30

# Check service health
echo "🔍 Checking service health..."
check_service() {
    local service=$1
    local port=$2
    local max_attempts=30
    local attempt=1

    while [ $attempt -le $max_attempts ]; do
        if curl -s http://localhost:$port/health > /dev/null; then
            echo "✅ $service is ready"
            return 0
        fi
        echo "⏳ Waiting for $service (attempt $attempt/$max_attempts)..."
        sleep 2
        attempt=$((attempt + 1))
    done

    echo "❌ $service failed to start"
    return 1
}

# Check all services
check_service "Orders API" 3001
check_service "Payments API" 3002
check_service "Inventory API" 3003
check_service "Chaos Controller" 8080

echo ""
echo "🎉 All services are running!"
echo ""
echo "📊 Access Points:"
echo "  Dashboard:         http://localhost:3010"
echo "  Grafana:          http://localhost:3000 (admin/admin)"
echo "  Jaeger:           http://localhost:16686"
echo "  Prometheus:       http://localhost:9090"
echo "  Chaos Controller: http://localhost:8080"
echo ""
echo "🧪 API Endpoints:"
echo "  Orders API:       http://localhost:3001"
echo "  Payments API:     http://localhost:3002"
echo "  Inventory API:    http://localhost:3003"
echo ""
echo "🔧 To run load tests:"
echo "  ./scripts/run-tests.sh"
echo ""
echo "⚠️  To stop everything:"
echo "  ./scripts/stop.sh"
