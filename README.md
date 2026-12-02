# AevumPay — Programmable Payroll, Milestone Escrow & Confirmation of Payee on QDay Aevum

Проект для **Aevum Builder Challenge #1 (QDay)** (`https://dorahacks.io/hackathon/qday`).
Треки: **Payroll and Vesting** + **Confirmation of Payee** + **Native AI Assistants**.

## Архитектура

```mermaid
flowchart LR
    E["Employer / DAO Wallet"] -->|"EIP-3009 Gasless Sign / Approve tUSD8"| PS["AevumPayStream.sol"]
    PS -->|"Verify handle -> wallet"| PR["PayeeRegistry.sol (CoP)"]
    AI["AI Deliverable Auditor + Prompt-Injection Firewall"] -->|"releaseMilestone within agentPerTxCap"| PS
    PS -->|"Streaming Payroll & Milestone tUSD8"| P["Verified Payee (@alice.dev)"]
    E -.->|"1-tx Kill-Switch revokeAgent()"| PS
```

## Что реализовано

### 1. Смарт-контракты (`contracts/`, Solidity 0.8.24, строго `evmVersion: "shanghai"`)
- **`PayeeRegistry.sol`** — ончейн-реестр **Confirmation of Payee (CoP)**: привязка `@handle → wallet` + приватный `keccak256` хэш реквизитов, блокирующий подмену адреса/фишинг (`PayeeConfirmationFailed`).
- **`AevumPayStream.sol`** — два платёжных примитива в `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals):
  - **Milestone Escrow** с поддержкой **Gasless EIP-3009** (`createAgreementWithAuthorization` → `receiveWithAuthorization`) и жёсткими ончейн-гардами AI-агента (`agentPerTxCap`, `agentExpiresAt`, мгновенный `revokeAgent()`).
  - **Streaming Payroll** (линейный вестинг по секундам + газлесс-клейм релейером `claimStream` + `cancelStream` с пропорциональным возвратом).
- **4/4 юнит-тестов** (`contracts/test/AevumPayStream.test.ts`) + **проверка Shanghai-опкодов** (`contracts/scripts/check-shanghai.mjs`).

### 2. Веб-приложение (`web/`, React + Vite + TypeScript + Tailwind + `viem`)
- Подключение к **QDay Aevum Testnet (`Chain ID 44005`)** в 1 клик + живое чтение балансов `tQDAY` и `tUSD8`.
- 4 вкладки: **Confirmation of Payee** (симуляция атаки подмены адреса), **Escrow & Gasless EIP-3009** (живая EIP-712 подпись + ползунок `agentPerTxCap` + Kill-Switch), **AI Deliverable Verifier** (демо защиты от Prompt Injection), **Streaming Payroll** (тикер начисления в реальном времени) + **On-Chain Audit Trail** со ссылками на `explorer-test.qday.info`.

## Быстрый старт

### Контракты (тесты + проверка Shanghai + деплой на Aevum Testnet)
```bash
cd contracts
npm install
npm test
npm run check:shanghai

# 1) Забрать 1 tQDAY + 5 tUSD8 через /faucet в Discord QDay (#faucet)
# 2) Скопировать .env.example -> .env и вставить DEPLOYER_PRIVATE_KEY (только тестовый кошелёк!)
npm run deploy:aevum
```

### Фронтенд
```bash
cd web
npm install
# После деплоя контрактов вставить адреса в web/.env (см. web/.env.example)
npm run dev
```

## Сеть QDay Aevum Testnet
- **Chain ID:** `44005`
- **RPC URL:** `https://rpc-test.qday.info`
- **Explorer:** `https://explorer-test.qday.info`
- **tUSD8:** `0x456569838f1d43009A91ebA4263147Afd7233483` (6 decimals, EIP-3009)
