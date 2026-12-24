const axios = require("axios");
const { HTTP_CLIENT_CONFIG } = require("../constants/config");
const {
  ErrorCode,
  HttpHeader,
  HttpStatus,
  NetworkErrorCode,
} = require("../constants/enums");
const {
  HealthcareError,
  NotFoundError,
  ServiceUnavailableError,
  TimeoutError,
  ValidationError,
} = require("../constants/errors");
const {
  calculateBackoffDelay,
  isRetryableError,
  sleep,
} = require("../utils/retry-utils");
const { getContext } = require("../utils/request-context");
const logger = require("../utils/logger");

const TIMEOUT_CODES = new Set([
  NetworkErrorCode.ABORTED,
  NetworkErrorCode.TIMED_OUT,
]);

class HttpClient {
  constructor({
    serviceName = "upstream",
    baseURL,
    timeout = HTTP_CLIENT_CONFIG.TIMEOUT_MS,
    maxRetries = HTTP_CLIENT_CONFIG.MAX_RETRIES,
    retryDelay = calculateBackoffDelay,
  } = {}) {
    this.serviceName = serviceName;
    this.maxRetries = maxRetries;
    this.retryDelay = retryDelay;
    this.client = axios.create({ baseURL, timeout });
  }

  buildHeaders() {
    const { correlationId, workflowId } = getContext();
    return {
      ...(correlationId && { [HttpHeader.CORRELATION_ID]: correlationId }),
      ...(workflowId && { [HttpHeader.WORKFLOW_ID]: workflowId }),
    };
  }

  async request(method, url, data) {
    const retries = HTTP_CLIENT_CONFIG.RETRY_METHODS.includes(method)
      ? this.maxRetries
      : 0;

    for (let attempt = 0; ; attempt += 1) {
      try {
        const response = await this.client.request({
          method,
          url,
          data,
          headers: this.buildHeaders(),
        });
        return response.data;
      } catch (error) {
        if (attempt < retries && isRetryableError(error)) {
          const delay = this.retryDelay(attempt);
          logger.warn(
            { upstream: this.serviceName, method, url, attempt, delay },
            "Retrying upstream request",
          );
          await sleep(delay);
        } else {
          throw this.toHealthcareError(error);
        }
      }
    }
  }

  toHealthcareError(error) {
    if (error instanceof HealthcareError) {
      return error;
    }
    const status = error.response?.status;
    const upstreamMessage = error.response?.data?.error?.message;

    if (status === HttpStatus.NOT_FOUND) {
      return new NotFoundError(
        upstreamMessage || `${this.serviceName}: resource not found`,
        this.serviceName,
      );
    }
    if (status === HttpStatus.BAD_REQUEST) {
      return new ValidationError(upstreamMessage || "Invalid request");
    }
    if (
      status === HttpStatus.GATEWAY_TIMEOUT ||
      TIMEOUT_CODES.has(error.code)
    ) {
      return new TimeoutError(
        `${this.serviceName}: request timed out`,
        this.serviceName,
      );
    }
    if (status && status < HttpStatus.INTERNAL_SERVER_ERROR) {
      return new HealthcareError(
        upstreamMessage || `${this.serviceName}: request rejected`,
        ErrorCode.UPSTREAM_ERROR,
        status,
      );
    }
    return new ServiceUnavailableError(
      `${this.serviceName}: service unavailable`,
      this.serviceName,
    );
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