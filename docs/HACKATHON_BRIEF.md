# Aevum Builder Challenge #1 (QDay) — Полный бриф и разведка

> Снято напрямую со страницы DoraHacks и закрытых веток Discord `QDay Official's Server` (`2026-12-02`).

---

## 1. Главные даты, призы и правила

* **Страница хакатона (DoraHacks):** https://dorahacks.io/hackathon/qday
* **Лендинг:** https://qday.io/builder-challenge
* **Discord:** https://discord.gg/bYPhjmrSfK (`#hackathon-chat`, `#dev-support`, `#tech-help`, `#faucet`)
* **Дедлайн сдачи:** **11 декабря 2026, 08:00 UTC (13:00 UTC+5 / 11:00 МСК)** — жёсткий.
* **Судейство:** 12–14 декабря 2026.
* **Demo Day / Финал:** **15 декабря 2026, 06:00 UTC (11:00 UTC+5 / 09:00 МСК)**.
  * ⚠️ **Важно (`PQA-Morris`, 23 ноя):** для **Топ-5** обязателен **живой видеозвонок 3–5 минут** с демонстрацией работающего приложения через screen-share и Q&A с судьями (предзаписанное видео на Demo Day не принимается).
* **Команда:** соло или 2–4 человека.
* **Призовой фонд (чистый USDT):** **$1 500 USDT** — 1-е место **$800**, 2-е **$500**, 3-е **$200** + fast-track в mainnet builder program (запуск mainnet QDay в феврале 2027).
* **KYC / AML:** **НЕТ стороннего KYC/AML** (`PQA-Morris`, 23 ноя). Победители подписывают стандартную *Prize Claim & Release Form* с адресом кошелька и долями команды → выплата USDT напрямую на кошелёк.
* **Временное ограничение:** весь код и деплои контрактов должны быть сделаны после старта **16 ноября 2026** (проверяется по коммитам GitHub и таймстемпам в блокчейне).

---

## 2. Сеть, адреса и технические особенности QDay Aevum Testnet

* **Сеть:** QDay Aevum Testnet
* **Chain ID:** `44005` (`0xabe5`)
* **RPC URL:** `https://rpc-test.qday.info` *(HTTPS only, WebSocket нет; возможны редкие reset-ы — ретраить; для скриптов безопаснее legacy type-0 tx)*
* **Explorer:** `https://explorer-test.qday.info`
* **Токен `tUSD8`:** `0x456569838f1d43009A91ebA4263147Afd7233483`
  * ERC-20, **6 decimals**, FiatTokenV2.
  * Поддерживает **EIP-2612** (`permit`) и **EIP-3009** (`transferWithAuthorization` / `receiveWithAuthorization`).
  * EIP-712 Domain: `{ name: "tUSD8", version: "2", chainId: 44005, verifyingContract: "0x456569838f1d43009A91ebA4263147Afd7233483" }`.
* **Multicall3:** `0xcA11bde05977b3631167028862bE2a173976CA11`
* **EVM Target:** строго **`shanghai`** (никаких `MCOPY` / `TLOAD` / `TSTORE` / `BLOBHASH`! Использовать OpenZeppelin `5.0.2` и проверять через `npm run check:shanghai`).
* **Лимит `eth_getLogs`:** максимум **1 000 блоков** за один запрос (делать чанкование!).
* **Кран (Faucet):**
  * **Discord `#faucet` (лучший способ, без баланса на Ethereum mainnet):** ввести `/faucet` (выбрать слэш-команду из всплывашки!) + `0x...` → приходит **1 tQDAY** (газ 1 gwei) + **5 tUSD8**. Требование: аккаунт Discord ≥ 30 дней (если младше — написать `PQA-Morris` в `#dev-support`, он дропает вручную).
  * **Web Faucet:** https://faucet.qday.info/en — даёт 5 tQDAY + 1 tUSD8 / 24ч, но требует баланс на Ethereum mainnet (`>= 0.0001 ETH` / `1 USDT` / `1 USDC`).
* **Официальные ресурсы QDay:**
  * Starter Kit (GitHub): https://github.com/qday-io/aevum-starter-kit
  * Starter Kit Docs: https://aevum-starter-kit.vercel.app/docs
  * PDF-гайд (V4): https://drive.google.com/file/d/1ZE4rrswrxrOzzdRDmXlC6khPuk1JKit_/view?usp=sharing
  * Общие доки: https://community.qday.io/guide/
* **Что НЕ требуется:** `ERC-8004` в закрытом тесте (`Ozaki` подтвердил, что недоступен внешним разработчикам); официального Bundler/Paymaster и hosted x402 нет (`PQA-Morris`) — достаточно своих смарт-контрактов + `tUSD8` / EIP-3009.

---

## 3. Треки и разведка конкурентов (на 02.12.2026)

* **Всего зарегистрировано на DoraHacks:** 682 хакера, но **реально активных проектов в Discord всего ~15–18 команд**.
* **Официальные 8 треков:** `Invoice Payments`, `Payroll and Vesting`, `Crowdfunding`, `Confirmation of Payee`, `Decentralized Payments`, `Digital Ownership`, `Native AI Assistants`, `Open Innovation`.
* **Где перегрето (туда не идём в лоб):** почти половина команд пилит клоны «spend-капов для AI-агента» (*SpendShield*, *SpendGuard*, *GuardRail*, *PayRail*, *AgentEscrow*).
* **Где свободно (наша ставка):** **`Payroll and Vesting` + `Confirmation of Payee` + `Native AI Assistants`** — наш проект **AevumPay** (ончейн-реестр CoP + поэтапный эскроу + потоковая зарплата в `tUSD8` + газлесс EIP-3009 + AI-аудитор с защитой от Prompt Injection и ончейн Kill-Switch).

---

## 4. 7 критериев жюри (под что полировать демо и README)

1. **User experience and presentation** — чистый адаптивный интерфейс, понятные статусы и ошибки, сильный сторителлинг.
2. **Demo clear and well-structured** — надёжный end-to-end прогон на тестнете + **реальные tx-хеши и ссылки на `explorer-test.qday.info`**.
3. **Comprehensive documentation** — turnkey README со схемой архитектуры, `.env`, адресами контрактов в тестнете и пошаговым запуском.
4. **Innovation and originality** — не шаблон из Starter Kit, а оригинальные платёжные/агентные примитивы.
5. **Technical quality and platform integration** — чистый тестированный Solidity-код, spending limits, session expiry, EIP-3009, верификация контрактов.
6. **Real-world utility and market potential** — реальный сценарий для бизнеса/подрядчиков/DAO.
7. **Safety, trust and controls** — least-privilege, spend caps, защита от prompt injection, instant revocation (`revokeAgent`), on-chain audit trail.

---

## 5. Чек-лист до сдачи (11 декабря, 13:00 UTC+5)

- [x] Забрать тестовые `1 tQDAY + 5 tUSD8` в Discord `#faucet` на свежий тестовый кошелёк
- [x] Прогнать `npm.cmd run deploy:aevum` и задеплоить `PayeeRegistry` и `AevumPayStream` на Aevum Testnet (`44005`)
- [x] Верифицировать исходный код обоих контрактов на `https://explorer-test.qday.info`
- [x] Прогнать живые транзакции на тестнете (`registerPayee`, `createAgreement` / EIP-3009, `releaseMilestone`, `revokeAgent`, `createStream` + `claimStream`) и записать tx-хеши в `README.md`
- [x] Задеплоить фронтенд + готовые Vercel API-роуты (`web/api/`) на живой URL: https://payclear-qday.vercel.app (проверено вживую: `/api/health`, `Red-team 5/5`, `Autonomous agent`)
- [ ] Записать чёткое 2–3-минутное видео-демо (показать живые транзакции на эксплорере + блокировку spoofing + prompt-injection защиту)
- [ ] Переключить репозиторий в **Public** (и пушнуть свежие коммиты) и сдать BUIDL на https://dorahacks.io/hackathon/qday до **11.12.2026 13:00 UTC+5**
