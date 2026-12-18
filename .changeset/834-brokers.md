---
'@edigami/x12-834': minor
---

Add `brokers` to `BenefitEnrollment`: each broker or TPA in loop 1000C, with its `role` (N101 `BO` or `TV`), `name`, `idQualifier` and `id`, and, when loop 1100C sends one, its `account` (ACT01 `number`, ACT06 `secondNumber`). It is left out when the file sends no broker. The new types `Broker` and `BrokerAccount` are exported.
