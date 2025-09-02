#!/bin/bash

# Chaos Engineering Demo - Shutdown Script

set -e

echo "🛑 Stopping Chaos Engineering Demo Environment"
echo "============================================="

# Reset any active chaos experiments
echo "🔄 Resetting active chaos experiments..."
if curl -s -X POST http://localhost:8080/emergency-stop > /dev/null 2>&1; then
    echo "✅ Chaos experiments reset"
else
    echo "⚠️  Could not reset chaos experiments (service may be down)"
fi

# Stop all services
echo "🚫 Stopping all services..."
docker-compose down

# Optionally remove volumes (uncomment to clean up all data)
# docker-compose down -v

echo "✅ All services stopped"
echo ""
echo "🧹 To clean up completely (remove volumes and data):"
echo "  docker-compose down -v"
echo "  docker system prune -f"
