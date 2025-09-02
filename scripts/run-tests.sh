#!/bin/bash

# Chaos Engineering Demo - Load Testing Script

set -e

echo "🧪 Chaos Engineering Load Tests"
echo "==============================="

# Ensure reports directory exists
mkdir -p reports

# Function to run k6 test
run_k6_test() {
    local test_file=$1
    local test_name=$2
    local output_file="reports/${test_name}_$(date +%Y%m%d_%H%M%S)"
    
    echo ""
    echo "▶️  Running $test_name..."
    echo "   Test file: $test_file"
    echo "   Output: $output_file"
    
    docker run --rm -i --network caos_chaos-net \
        -v $(pwd)/load-generator:/scripts \
        -v $(pwd)/reports:/reports \
        grafana/k6:latest run \
        --out json=/reports/$(basename ${output_file}).json \
        /scripts/$test_file
    
    echo "✅ $test_name completed"
    echo "   Results: $output_file.*"
}

# Check if services are running
check_services() {
    echo "🔍 Checking if services are running..."
    
    # Check if containers are running
    if ! docker-compose ps orders-api | grep -q "Up"; then
        echo "❌ Orders API container is not running. Please start the environment first:"
        echo "   ./scripts/start.sh"
        exit 1
    fi
    
    if ! docker-compose ps chaos-controller | grep -q "Up"; then
        echo "❌ Chaos Controller container is not running. Please start the environment first:"
        echo "   ./scripts/start.sh"
        exit 1
    fi
    
    echo "✅ Services are ready for testing"
}

# Main menu
show_menu() {
    echo ""
    echo "📋 Available Tests:"
    echo "  1) Basic Load Test (5 min, 10 users)"
    echo "  2) Stress Test (37 min, up to 200 users)"
    echo "  3) Realistic User Test (50 min, realistic behavior)"
    echo "  4) Chaos Resilience Test (15 min, with chaos injection)"
    echo "  5) All Tests (Sequential execution)"
    echo "  6) Custom Test (enter file name)"
    echo "  q) Quit"
    echo ""
    read -p "Choose a test [1-6/q]: " choice
}

# Check services first
check_services

# Main loop
while true; do
    show_menu
    
    case $choice in
        1)
            run_k6_test "basic-load.js" "basic-load"
            ;;
        2)
            echo ""
            echo "⚠️  This is a long-running test (37 minutes)"
            echo "   It will generate significant load on your system"
            read -p "Continue? [y/N]: " confirm
            if [[ $confirm == [yY] ]]; then
                run_k6_test "stress-test.js" "stress-test"
            fi
            ;;
        3)
            echo ""
            echo "⚠️  This is a long-running test (50 minutes)"
            read -p "Continue? [y/N]: " confirm
            if [[ $confirm == [yY] ]]; then
                run_k6_test "realistic-user.js" "realistic-user"
            fi
            ;;
        4)
            echo ""
            echo "🌪️  This test will inject chaos into your system"
            echo "   Monitor the Grafana dashboard during the test"
            read -p "Continue? [y/N]: " confirm
            if [[ $confirm == [yY] ]]; then
                run_k6_test "chaos-test.js" "chaos-test"
            fi
            ;;
        5)
            echo ""
            echo "🚀 Running all tests sequentially"
            echo "   Total estimated time: ~2 hours"
            read -p "Continue? [y/N]: " confirm
            if [[ $confirm == [yY] ]]; then
                run_k6_test "basic-load.js" "basic-load"
                echo "⏸️  Waiting 2 minutes between tests..."
                sleep 120
                run_k6_test "realistic-user.js" "realistic-user"
                echo "⏸️  Waiting 5 minutes between tests..."
                sleep 300
                run_k6_test "chaos-test.js" "chaos-test"
                echo "⏸️  Waiting 5 minutes between tests..."
                sleep 300
                run_k6_test "stress-test.js" "stress-test"
                echo "🎉 All tests completed!"
            fi
            ;;
        6)
            echo ""
            read -p "Enter k6 script filename (without .js): " custom_file
            if [ -f "load-generator/${custom_file}.js" ]; then
                run_k6_test "${custom_file}.js" "${custom_file}"
            else
                echo "❌ File load-generator/${custom_file}.js not found"
            fi
            ;;
        q|Q)
            echo "👋 Goodbye!"
            exit 0
            ;;
        *)
            echo "❌ Invalid choice. Please try again."
            ;;
    esac
    
    echo ""
    read -p "Press Enter to continue..."
done
