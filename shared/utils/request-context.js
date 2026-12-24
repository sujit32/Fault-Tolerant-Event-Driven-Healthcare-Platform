const { AsyncLocalStorage } = require("async_hooks");

const storage = new AsyncLocalStorage();

const runWithContext = (context, fn) => storage.run(context, fn);

const getContext = () => storage.getStore() ?? {};

const getCorrelationId = () => getContext().correlationId;

const getWorkflowId = () => getContext().workflowId;

module.exports = {
  runWithContext,
  getContext,
  getCorrelationId,
  getWorkflowId,
};
