const express = require("express");
const { FAILURE_INJECTION_CONFIG } = require("../constants/config");
const {
  InjectedFailureError,
  ValidationError,
} = require("../constants/errors");
const { injectedFailuresTotal } = require("./metrics");

const isValidRate = (value) =>
  Number.isFinite(value) && value >= 0 && value <= 1;

let rate = isValidRate(FAILURE_INJECTION_CONFIG.INITIAL_RATE)
  ? FAILURE_INJECTION_CONFIG.INITIAL_RATE
  : 0;

const getRate = () => rate;

const setRate = (value) => {
  const parsed = Number(value);
  if (value === undefined || value === null || !isValidRate(parsed)) {
    throw new ValidationError("rate must be a number between 0 and 1", "rate");
  }
  rate = parsed;
  return rate;
};

const maybeInject = () => {
  if (rate > 0 && Math.random() < rate) {
    injectedFailuresTotal.inc();
    throw new InjectedFailureError();
  }
};

const failureInjectorMiddleware = (req, res, next) => {
  try {
    maybeInject();
    next();
  } catch (err) {
    next(err);
  }
};

const failureInjectorRouter = express.Router();

failureInjectorRouter.get("/", (req, res) => {
  res.json({ rate: getRate() });
});

failureInjectorRouter.put("/", (req, res, next) => {
  try {
    res.json({ rate: setRate(req.body?.rate) });
  } catch (err) {
    next(err);
  }
});

module.exports = {
  getRate,
  setRate,
  maybeInject,
  failureInjectorMiddleware,
  failureInjectorRouter,
};
