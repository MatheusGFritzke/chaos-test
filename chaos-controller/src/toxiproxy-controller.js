const axios = require('axios');
const metrics = require('./metrics');

class ToxiproxyController {
  constructor(toxiproxyUrl = 'http://toxiproxy:8474') {
    this.baseUrl = toxiproxyUrl;
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 5000
    });
    this.activeProxies = new Set();
  }

  // Check if Toxiproxy is available
  async isAvailable() {
    try {
      await this.client.get('/version');
      return true;
    } catch (error) {
      return false;
    }
  }

  // List all proxies
  async listProxies() {
    try {
      const response = await this.client.get('/proxies');
      return response.data;
    } catch (error) {
      console.error('Error listing proxies:', error.message);
      return {};
    }
  }

  // Create a proxy for a service
  async createProxy(name, listen, upstream) {
    try {
      const proxyConfig = {
        name,
        listen,
        upstream,
        enabled: true
      };

      const response = await this.client.post('/proxies', proxyConfig);
      this.activeProxies.add(name);
      metrics.networkProxiesActive.set(this.activeProxies.size);

      console.log(`🌐 Created proxy ${name}: ${listen} -> ${upstream}`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 409) {
        // Proxy already exists
        console.log(`🌐 Proxy ${name} already exists`);
        this.activeProxies.add(name);
        metrics.networkProxiesActive.set(this.activeProxies.size);
        return await this.getProxy(name);
      }
      console.error('Error creating proxy:', error.message);
      throw error;
    }
  }

  // Get proxy details
  async getProxy(name) {
    try {
      const response = await this.client.get(`/proxies/${name}`);
      return response.data;
    } catch (error) {
      console.error('Error getting proxy:', error.message);
      throw error;
    }
  }

  // Delete a proxy
  async deleteProxy(name) {
    try {
      await this.client.delete(`/proxies/${name}`);
      this.activeProxies.delete(name);
      metrics.networkProxiesActive.set(this.activeProxies.size);

      console.log(`🗑️  Deleted proxy: ${name}`);
      return { success: true, message: `Proxy ${name} deleted` };
    } catch (error) {
      console.error('Error deleting proxy:', error.message);
      throw error;
    }
  }

  // Add latency toxic
  async addLatency(proxyName, toxicName, latency, jitter = 0) {
    try {
      const toxicConfig = {
        name: toxicName,
        type: 'latency',
        stream: 'downstream',
        toxicity: 1.0,
        attributes: {
          latency: latency,
          jitter: jitter
        }
      };

      const response = await this.client.post(`/proxies/${proxyName}/toxics`, toxicConfig);
      
      console.log(`⏱️  Added latency toxic to ${proxyName}: ${latency}ms ± ${jitter}ms`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 409) {
        // Toxic already exists, update it
        return await this.updateToxic(proxyName, toxicName, {
          latency: latency,
          jitter: jitter
        });
      }
      console.error('Error adding latency toxic:', error.message);
      throw error;
    }
  }

  // Add bandwidth limitation
  async addBandwidth(proxyName, toxicName, rate) {
    try {
      const toxicConfig = {
        name: toxicName,
        type: 'bandwidth',
        stream: 'downstream',
        toxicity: 1.0,
        attributes: {
          rate: rate // KB/s
        }
      };

      const response = await this.client.post(`/proxies/${proxyName}/toxics`, toxicConfig);
      
      console.log(`📊 Added bandwidth limitation to ${proxyName}: ${rate} KB/s`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 409) {
        return await this.updateToxic(proxyName, toxicName, { rate });
      }
      console.error('Error adding bandwidth toxic:', error.message);
      throw error;
    }
  }

  // Add connection timeout
  async addTimeout(proxyName, toxicName, timeout) {
    try {
      const toxicConfig = {
        name: toxicName,
        type: 'timeout',
        stream: 'downstream',
        toxicity: 1.0,
        attributes: {
          timeout: timeout // milliseconds
        }
      };

      const response = await this.client.post(`/proxies/${proxyName}/toxics`, toxicConfig);
      
      console.log(`⏰ Added timeout toxic to ${proxyName}: ${timeout}ms`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 409) {
        return await this.updateToxic(proxyName, toxicName, { timeout });
      }
      console.error('Error adding timeout toxic:', error.message);
      throw error;
    }
  }

  // Add slow close (connection hangs)
  async addSlowClose(proxyName, toxicName, delay) {
    try {
      const toxicConfig = {
        name: toxicName,
        type: 'slow_close',
        stream: 'downstream',
        toxicity: 1.0,
        attributes: {
          delay: delay // milliseconds
        }
      };

      const response = await this.client.post(`/proxies/${proxyName}/toxics`, toxicConfig);
      
      console.log(`🐌 Added slow close toxic to ${proxyName}: ${delay}ms`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 409) {
        return await this.updateToxic(proxyName, toxicName, { delay });
      }
      console.error('Error adding slow close toxic:', error.message);
      throw error;
    }
  }

  // Update existing toxic
  async updateToxic(proxyName, toxicName, attributes) {
    try {
      const response = await this.client.post(`/proxies/${proxyName}/toxics/${toxicName}`, {
        attributes
      });
      
      console.log(`🔄 Updated toxic ${toxicName} on ${proxyName}`);
      return response.data;
    } catch (error) {
      console.error('Error updating toxic:', error.message);
      throw error;
    }
  }

  // Remove toxic
  async removeToxic(proxyName, toxicName) {
    try {
      await this.client.delete(`/proxies/${proxyName}/toxics/${toxicName}`);
      
      console.log(`🗑️  Removed toxic ${toxicName} from ${proxyName}`);
      return { success: true, message: `Toxic ${toxicName} removed` };
    } catch (error) {
      console.error('Error removing toxic:', error.message);
      throw error;
    }
  }

  // List toxics for a proxy
  async listToxics(proxyName) {
    try {
      const response = await this.client.get(`/proxies/${proxyName}/toxics`);
      return response.data;
    } catch (error) {
      console.error('Error listing toxics:', error.message);
      return [];
    }
  }

  // Clear all toxics from a proxy
  async clearToxics(proxyName) {
    try {
      const toxics = await this.listToxics(proxyName);
      const results = [];

      for (const toxic of toxics) {
        try {
          await this.removeToxic(proxyName, toxic.name);
          results.push({ toxic: toxic.name, status: 'removed' });
        } catch (error) {
          results.push({ toxic: toxic.name, status: 'error', error: error.message });
        }
      }

      console.log(`🧹 Cleared ${results.length} toxics from ${proxyName}`);
      return results;
    } catch (error) {
      console.error('Error clearing toxics:', error.message);
      throw error;
    }
  }

  // Initialize standard proxies for our services
  async initializeServiceProxies() {
    const services = [
      { name: 'orders-proxy', listen: '0.0.0.0:8001', upstream: 'orders-api:3000' },
      { name: 'payments-proxy', listen: '0.0.0.0:8002', upstream: 'payments-api:3000' },
      { name: 'inventory-proxy', listen: '0.0.0.0:8003', upstream: 'inventory-api:3000' }
    ];

    const results = [];
    
    for (const service of services) {
      try {
        const result = await this.createProxy(service.name, service.listen, service.upstream);
        results.push({ service: service.name, status: 'created', proxy: result });
      } catch (error) {
        results.push({ service: service.name, status: 'error', error: error.message });
      }
    }

    return results;
  }

  // Get status of all proxies and toxics
  async getStatus() {
    try {
      const proxies = await this.listProxies();
      const status = {};

      for (const [proxyName, proxyData] of Object.entries(proxies)) {
        const toxics = await this.listToxics(proxyName);
        status[proxyName] = {
          ...proxyData,
          toxics: toxics
        };
      }

      return status;
    } catch (error) {
      console.error('Error getting Toxiproxy status:', error.message);
      return {};
    }
  }
}

module.exports = ToxiproxyController;
