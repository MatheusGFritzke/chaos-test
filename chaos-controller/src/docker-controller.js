const Docker = require('dockerode');
const metrics = require('./metrics');

class DockerController {
  constructor() {
    this.docker = new Docker({ socketPath: '/var/run/docker.sock' });
    this.containerOperations = new Map();
  }

  // List all containers with chaos labels
  async listChaosContainers() {
    try {
      const containers = await this.docker.listContainers({ all: true });
      
      // Filter containers that are part of our chaos ecosystem
      const chaosContainers = containers.filter(container => {
        const names = container.Names || [];
        const isPartOfProject = names.some(name => 
          name.includes('orders-api') || 
          name.includes('payments-api') || 
          name.includes('inventory-api')
        );
        return isPartOfProject;
      });

      return chaosContainers.map(container => ({
        id: container.Id,
        name: container.Names[0]?.replace('/', '') || 'unknown',
        state: container.State,
        status: container.Status,
        image: container.Image
      }));
    } catch (error) {
      console.error('Error listing containers:', error.message);
      return [];
    }
  }

  // Get container by name
  async getContainer(containerName) {
    try {
      const containers = await this.listChaosContainers();
      return containers.find(c => c.name.includes(containerName));
    } catch (error) {
      console.error('Error getting container:', error.message);
      return null;
    }
  }

  // Kill a container
  async killContainer(containerName, signal = 'SIGKILL') {
    try {
      const containerInfo = await this.getContainer(containerName);
      if (!containerInfo) {
        throw new Error(`Container ${containerName} not found`);
      }

      const container = this.docker.getContainer(containerInfo.id);
      await container.kill({ signal });

      metrics.containerActions.inc({ 
        action: 'kill', 
        container: containerName, 
        status: 'success' 
      });

      console.log(`💀 Killed container: ${containerName}`);
      
      return {
        success: true,
        message: `Container ${containerName} killed with ${signal}`,
        containerId: containerInfo.id
      };
    } catch (error) {
      metrics.containerActions.inc({ 
        action: 'kill', 
        container: containerName, 
        status: 'error' 
      });
      
      console.error('Error killing container:', error.message);
      throw error;
    }
  }

  // Stop a container gracefully
  async stopContainer(containerName, timeout = 30) {
    try {
      const containerInfo = await this.getContainer(containerName);
      if (!containerInfo) {
        throw new Error(`Container ${containerName} not found`);
      }

      const container = this.docker.getContainer(containerInfo.id);
      await container.stop({ t: timeout });

      metrics.containerActions.inc({ 
        action: 'stop', 
        container: containerName, 
        status: 'success' 
      });

      console.log(`⏹️  Stopped container: ${containerName}`);
      
      return {
        success: true,
        message: `Container ${containerName} stopped`,
        containerId: containerInfo.id
      };
    } catch (error) {
      metrics.containerActions.inc({ 
        action: 'stop', 
        container: containerName, 
        status: 'error' 
      });
      
      console.error('Error stopping container:', error.message);
      throw error;
    }
  }

  // Start a container
  async startContainer(containerName) {
    try {
      const containerInfo = await this.getContainer(containerName);
      if (!containerInfo) {
        throw new Error(`Container ${containerName} not found`);
      }

      const container = this.docker.getContainer(containerInfo.id);
      await container.start();

      metrics.containerActions.inc({ 
        action: 'start', 
        container: containerName, 
        status: 'success' 
      });

      console.log(`▶️  Started container: ${containerName}`);
      
      return {
        success: true,
        message: `Container ${containerName} started`,
        containerId: containerInfo.id
      };
    } catch (error) {
      metrics.containerActions.inc({ 
        action: 'start', 
        container: containerName, 
        status: 'error' 
      });
      
      console.error('Error starting container:', error.message);
      throw error;
    }
  }

  // Restart a container
  async restartContainer(containerName, timeout = 30) {
    try {
      const containerInfo = await this.getContainer(containerName);
      if (!containerInfo) {
        throw new Error(`Container ${containerName} not found`);
      }

      const container = this.docker.getContainer(containerInfo.id);
      await container.restart({ t: timeout });

      metrics.containerActions.inc({ 
        action: 'restart', 
        container: containerName, 
        status: 'success' 
      });

      console.log(`🔄 Restarted container: ${containerName}`);
      
      return {
        success: true,
        message: `Container ${containerName} restarted`,
        containerId: containerInfo.id
      };
    } catch (error) {
      metrics.containerActions.inc({ 
        action: 'restart', 
        container: containerName, 
        status: 'error' 
      });
      
      console.error('Error restarting container:', error.message);
      throw error;
    }
  }

  // Get container stats
  async getContainerStats(containerName) {
    try {
      const containerInfo = await this.getContainer(containerName);
      if (!containerInfo) {
        throw new Error(`Container ${containerName} not found`);
      }

      const container = this.docker.getContainer(containerInfo.id);
      const stats = await container.stats({ stream: false });

      return {
        container: containerName,
        stats: {
          cpu: stats.cpu_stats,
          memory: stats.memory_stats,
          network: stats.networks,
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      console.error('Error getting container stats:', error.message);
      throw error;
    }
  }

  // Schedule container chaos (kill after delay, then restart)
  scheduleContainerChaos(containerName, delayMs = 5000, autoRestart = true) {
    const operationId = `chaos_${containerName}_${Date.now()}`;
    
    const timeout = setTimeout(async () => {
      try {
        console.log(`⏰ Executing scheduled chaos on ${containerName}`);
        await this.killContainer(containerName);
        
        if (autoRestart) {
          // Wait a bit, then restart
          setTimeout(async () => {
            try {
              await this.startContainer(containerName);
              console.log(`✅ Auto-restart completed for ${containerName}`);
            } catch (restartError) {
              console.error('Auto-restart failed:', restartError.message);
            }
            this.containerOperations.delete(operationId);
          }, 3000);
        } else {
          this.containerOperations.delete(operationId);
        }
      } catch (error) {
        console.error('Scheduled chaos failed:', error.message);
        this.containerOperations.delete(operationId);
      }
    }, delayMs);

    this.containerOperations.set(operationId, {
      type: 'scheduled_kill',
      containerName,
      timeout,
      autoRestart,
      scheduledAt: new Date().toISOString()
    });

    return {
      operationId,
      message: `Chaos scheduled for ${containerName} in ${delayMs}ms`,
      autoRestart
    };
  }

  // Cancel scheduled operation
  cancelScheduledOperation(operationId) {
    const operation = this.containerOperations.get(operationId);
    if (operation) {
      clearTimeout(operation.timeout);
      this.containerOperations.delete(operationId);
      return {
        success: true,
        message: 'Scheduled operation cancelled'
      };
    }
    return {
      success: false,
      message: 'Operation not found'
    };
  }

  // Get active operations
  getActiveOperations() {
    const operations = [];
    this.containerOperations.forEach((op, id) => {
      operations.push({
        id,
        ...op,
        timeout: undefined // Don't serialize timeout object
      });
    });
    return operations;
  }
}

module.exports = DockerController;
