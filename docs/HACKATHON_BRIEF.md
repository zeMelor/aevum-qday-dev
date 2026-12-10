# Aevum Builder Challenge #1 (QDay) — PayClear Project Brief & Submission Status

> Актуальный статус проекта **PayClear** (обновлено `2026-12-10`, перед сабмитом на DoraHacks).  
> Готовый текст под форму DoraHacks — в [docs/DORAHACKS_SUBMISSION.md](DORAHACKS_SUBMISSION.md), 60-секундный гайд для жюри — в [JUDGE.md](../JUDGE.md).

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

## 3. Позиционирование и треки

* **Официальные 8 треков:** `Invoice Payments`, `Payroll and Vesting`, `Crowdfunding`, `Confirmation of Payee`, `Decentralized Payments`, `Digital Ownership`, `Native AI Assistants`, `Open Innovation`.
* **Наш основной трек:** **`Payroll and Vesting`**.
* **Дополнительное покрытие:** **`Confirmation of Payee`**, **`Native AI Assistants`**, **`Invoice Payments`**.
* **Проект — PayClear:** институциональный B2B-клиринг на QDay Aevum:
  * **Ончейн CoP v2 (`PayeeRegistry.sol`):** 5-статусная проверка (`checkPayeeFull`), EVM anti-homoglyph нормализация (отклоняет кириллицу/греческий/zero-width/BiDi на уровне EVM `InvalidHandle()`), газлесс EIP-712 онбординг (`registerPayeeWithSig`), аварийное восстановление кошелька (`revokePayee` -> `rotateWallet` -> `sync*PayeeWallet` + `frozenStreamPayouts`).
  * **Газлесс EIP-3009 Эскроу, Стриминг и Батч (`AevumPayStream.sol`):** детерминированный `nonce`, криптографически привязанный ко всем финансовым полям и лимитам агента, выделенный ончейн AI-агент (`0x9Dee...9010`), per-tx + cumulative лимиты, expiry, 1-tx `revokeAgent` и O(1) глобальный килл-свич `revokeAllMyAgents`, линейные стримы с cliff-вестингом и атомарный батч до 25 получателей (`createBatchStreams`).
  * **4-уровневый AI-аудитор, Exploit Sandbox, 15-атаковый Red-Team и MCP:** интерактивная песочница `Try to breach our live AI agent`, бенчмарк `15/15 Blocked · 0.00 tUSD8 leaked`, 6-туловый stdio MCP-сервер (`mcp/payclear-mcp.mjs`) и 5-секундный CLI для судей (`node scripts/verify-judge.mjs` -> `10/10 PASS`).

---

## 4. Критерии жюри (100 баллов)

1. **Innovation & Originality (20)** — parameter-bound EIP-3009 nonces, EVM anti-homoglyph CoP, frozen payout wallet recovery, 4-layer stealth AI firewall, MCP server.
2. **User Experience & Presentation (15)** — строгий B2B интерфейс (`Employer | Contractor`), живой вход без кошелька (`QDay testnet session`), интерактивные графики, CoP-инвойсы (`?invoice=1`), чеки и CSV-экспорт.
3. **Technical Quality & Platform Integration (15)** — строго `shanghai` (0 Cancun opcodes), `45/45` Hardhat security-тестов, верифицированный исходный код на Blockscout, 19 live tx, зелёный GitHub Actions CI.
4. **Real-World Utility (15)** — полный цикл B2B payroll + вехи подрядчиков + батч-выплаты по CSV + газлесс клеймы.
5. **Safety, Trust & Controls (15)** — отдельный ключ AI-агента (`0x9Dee...9010`), ончейн-капы, мгновенный отзыв, `15/15` Red-Team, честный threat model в [docs/SECURITY_AND_LIMITS.md](SECURITY_AND_LIMITS.md).
6. **Clear, Well-Structured Demo (10)** — 2:50 HD-видео ([demo-video/payclear-demo.mp4](../demo-video/payclear-demo.mp4)), интерактивный `Guide 0/5`, `Try to breach our live AI agent` и `node scripts/verify-judge.mjs`.
7. **Documentation (10)** — [README.md](../README.md), [JUDGE.md](../JUDGE.md), [docs/DORAHACKS_SUBMISSION.md](DORAHACKS_SUBMISSION.md), [docs/SECURITY_AND_LIMITS.md](SECURITY_AND_LIMITS.md), [docs/TESTNET_TX_LOG.md](TESTNET_TX_LOG.md), [docs/DEMO_SCRIPT.md](DEMO_SCRIPT.md).

---

## 5. Чек-лист до сдачи (дедлайн: 11 декабря, 13:00 UTC+5 / 11:00 МСК / 08:00 UTC)

- [x] Контракты `PayeeRegistry` (`0x63B5...C4f0`) и `AevumPayStream` (`0x6388...5911`) задеплоены и верифицированы на `explorer-test.qday.info` (блок `#4678758`, 0 Cancun opcodes)
- [x] Выделен отдельный AI Agent EOA (`0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010`) и привязан ончейн к активному Escrow `#2` (`updateAgentGuard`, tx `0xc6f98920...`)
- [x] `45/45` Hardhat security-тестов + Shanghai opcode check + зелёный GitHub Actions CI (`.github/workflows/ci.yml`)
- [x] Продакшен задеплоен и проверен вживую на https://payclear-qday.vercel.app (`15/15` Red-Team, Exploit Sandbox, `0` ошибок, `PAYCLEAR_DRY_RUN_ONLY=true`)
- [x] Добавлены zero-dependency MCP-сервер (`mcp/payclear-mcp.mjs`, 6 инструментов) и 5-секундный CLI для судей (`node scripts/verify-judge.mjs` -> `10/10 PASS`)
- [x] Сняты финальные скриншоты (`docs/images/treasury.png`, `redteam.png`, `streams.png`) и записано HD демо-видео `2:50` ([demo-video/payclear-demo.mp4](../demo-video/payclear-demo.mp4))
- [x] Подготовлен полный текст и поля формы DoraHacks в [docs/DORAHACKS_SUBMISSION.md](DORAHACKS_SUBMISSION.md)
- [ ] Залить `demo-video/payclear-demo.mp4` на YouTube (Public или Unlisted) и прописать YouTube-ссылку в `README.md` и `JUDGE.md`
- [ ] Прогнать финальную проверку `node scripts/verify-judge.mjs` перед публикацией
- [ ] Переключить репозиторий `zeMelor/aevum-qday-dev` из **Private** в **Public**
- [ ] Отправить BUIDL на https://dorahacks.io/hackathon/qday до **11.12.2026 13:00 UTC+5 (11:00 МСК / 08:00 UTC)**

> **Важно до конца судейства (12–15 декабря):** не отменять и не списывать активные ончейн **Escrow `#2`** (`1.50 tUSD8`, привязан к `0x9Dee...9010`) и **Stream `#2`** (`1.20 tUSD8`), а также держать `PAYCLEAR_DRY_RUN_ONLY=true` на Vercel Production.
