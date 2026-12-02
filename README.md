# AevumPay — Programmable Payroll, Milestone Escrow & Confirmation of Payee on QDay Aevum

Приватный dev-репозиторий для **Aevum Builder Challenge #1 (QDay)** (`https://dorahacks.io/hackathon/qday`).
Дедлайн сдачи: **11 декабря 2026, 08:00 UTC (13:00 UTC+5)**.

## Идея проекта (отстройка от клонов SpendGuard)

Комбинация трёх почти свободных треков: **Payroll and Vesting + Confirmation of Payee + Native AI Assistants**:
- **On-Chain Confirmation of Payee (CoP):** собственный ончейн-реестр верифицированных профилей получателей (имя/хэндл → адрес + хэш реквизитов), защищающий от подмены адреса и ошибочных переводов.
- **Programmable Streaming Payroll & Milestone Escrow в `tUSD8`:** поэтапные и потоковые выплаты со смарт-контрактом-сейфом (`perTxCap`, `expiresAt`, `revoke` в 1 клик, `ReentrancyGuard`, on-chain audit events).
- **Gasless EIP-3009 (`transferWithAuthorization`):** получатели и подрядчики могут получать выплаты в `tUSD8` даже с нулевым балансом газа `tQDAY`.
- **AI Deliverable Verifier (с защитой от prompt injection):** проверяет отчёт/PR подрядчика и формирует предложение на выплату транша строго в пределах ончейн-лимитов контракта.

## Сеть QDay Aevum Testnet

- **Chain ID:** `44005`
- **RPC URL:** `https://rpc-test.qday.info/`
- **Explorer:** `https://explorer-test.qday.info/`
- **Token:** `tUSD8` (ERC-20, 6 decimals, EIP-3009)
