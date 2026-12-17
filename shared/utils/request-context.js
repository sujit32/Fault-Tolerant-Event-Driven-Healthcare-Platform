const { AsyncLocalStorage } = require("async_hooks");

const storage = new AsyncLocalStorage();

const runWithContext = (context, fn) => storage.run(context, fn);
const getCorrelationId = () => storage.getStore()?.correlationId;

module.exports = {
  runWithContext,
  getCorrelationId,
};
