const axios = require("axios");
const config = require("../constants/config");
const { calculateBackoffDelay, isRetryableError } = require("./retry-utils");
const logger = require("./logger");

class HttpClient {
  constructor(timeout = config.TIMEOUT_CONFIG.SERVICE_CALL) {
    this.client = axios.create({ timeout });
  }

  async request(method, url, data = null, retries = 0) {
    try {
      const response = await this.client({
        method,
        url,
        data,
        headers: { "Content-Type": "application/json" },
      });
      return response.data;
    } catch (error) {
      if (
        retries < config.RETRY_CONFIG.MAX_RETRIES &&
        isRetryableError(error)
      ) {
        const delay = calculateBackoffDelay(retries);
        logger.warn({ url, retries, delay }, "Retrying request");
        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.request(method, url, data, retries + 1);
      }
      throw error;
    }
  }

  get(url) {
    return this.request("GET", url);
  }

  post(url, data) {
    return this.request("POST", url, data);
  }

  put(url, data) {
    return this.request("PUT", url, data);
  }

  delete(url) {
    return this.request("DELETE", url);
  }
}

module.exports = HttpClient;
