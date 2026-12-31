# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-18 · 不要为「ai hindi song generator from lyrics free」建页：本站引擎只按主题写英文说唱歌词，不收歌词输入、不产出印地语或完整歌曲，建页会承诺做不到的功能。 — why: 该页在构建时被拦下；功能与关键词不匹配，属应用明确的非目标。 (from dijiang:turn_50ef1008b7de4dfa8586)

## Product decisions
- 2026-12-25 · 访客能看见的价格只写站点事实：Pro 每月 8 美元、每年 80 美元、每月 590 次云端；点数包 3.99 美元一次、140 次、不过期。不在页面上写首月 4.99 或 Studio 的 21.02，除非规划先改站点事实和冻结文案。 — why: 站长算过 2 美元首月会亏、建议首月 4.99，但冻结文案和站点事实已改用 8/80/3.99/590/140；两套数字同时出现会被整站拒绝。 (from run_6f023289-774-design)

## Open issues
- 2026-12-31 · Resolved: no sessions migration is needed. The auth module creates shipsite_sessions itself on its first bound request, and migration 0008 (pay_effects) is applied on both preview and production. — why: Remote d1 list on both envs showed 0008 applied and 0008_pay_effects.sql present; the module's own CREATE TABLE IF NOT EXISTS covers sessions. (from run_98530253-1c6)
- 2026-12-31 · The shipsite_sessions table is created by ensureDb on first Worker request; migration 0007 still needs `npx wrangler d1 migrations apply DB --env preview --remote` and again for production, and scripts/offline-checkout-t — why: Neither could be executed before hand-in; a later run with a working runner should do both first. (from run_eb0d3af1-998)
- 2026-12-28 · QA keeps finding: commerce:named-plan-cta:checkout:/pricing/ — a checkout link has a missing, unapproved or conflicting plan. Match the control, tier and billing period to the approved contract. Do not default to another — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_67e5d930-cb7-infra-qa)
- 2026-12-28 · QA keeps finding: real-use-run:write-bars: no tool surface [data-capability="write-bars"] on /, in Chromium — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_67e5d930-cb7-infra-qa)
- 2026-12-22 · QA keeps finding: commerce:site-payment-unwired:pro:/pricing/ — the pricing page sells the "pro" plan but has no checkout link for it: give that plan's call to action <a href="/api/pay/checkout?plan=pro" data-shipsite-ch — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_34b85354-2e9-infra-qa)
- 2026-12-22 · QA keeps finding: commerce:site-payment-redirect: Preview payment binding remains unconfirmed. Trace worker.mjs and imports to /api/pay/checkout and /api/pay/status. Both must use Waffo with PAYMENT_TEST_MERCHANT_ID and  — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_34b85354-2e9-infra-qa)
- 2026-12-21 · QA keeps finding: monetization:contract-invalid:contract_violation: tier "studio" does not close the margin: $19.99 a month − 1200 generation × $0.008 = $9.60 of provider cost at full use − $0.88 of the payment fee (Stri — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_c8f74f7d-f28-infra-qa)
- 2026-12-18 · QA keeps finding: site-outcome:checkout-manage-missing: the site sells a subscription and its pricing page offers no way to manage or cancel it, on the page or in its menus (a control marked data-shipsite-billing-portal  — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_e9f5faf8-b2c-infra-qa)
- 2026-12-17 · 首页契约要点：空态工具为单列满宽（出结果才分栏，不留空列）；步骤编号用真实 ol 序号，禁自定义 CSS counter；主按钮 hover 加深到 #d9a520、按压 #b8860b+2px 下沉；字段描边 #6a8a92 保 3:1；hairline 分隔线全站禁用；空态不预置结果或下载控件；select 箭头行内 SVG 绘制。 — why: render t1 实测四条 blocking + 本轮复核再发现空列与计数器 0 两处；首页 renders_left=0 不能重画，规则全靠契约传给工程侧。 (from run_66f7f03e-61c-design)
- 2026-12-07 · 首页渲染测得四条 blocking 已转为契约规则（未重渲染验证，首页 renders_left=0）：字段描边 #6a8a92 保 3:1；主按钮 hover 加深到 #e6b73a、按压加深到 #c9962b+2px 下沉（滤镜提亮量不到可测 ΔE）；working 态需 role=status 百分比+role=progressbar；error 时刻画在首屏（字段下方彩色提示+恢复动作）。工程侧照契约落地并由 build che — why: render t1 render measured_broken 实测四条；首页不能重画，只能靠契约 CSS 传递。 (from run_28c02eca-936-design)
- 2026-12-06 · rap-lyrics 遗留：rap-verse-generator 的 jtbd 与 PRD 承诺逐字一致（296 字符），校验器同时要求 jtbd≤240，两者矛盾；修复点在构建阶段的 lib/site-config.json——把 runtimeRequirements.toolPromises[0] 与 jtbd 一起改写成 ≤240 的同一句话，多余细节移入页面文案，工具的 inputs/acceptance 不动。 — why: check_design 2026-12-06 连续两轮：jtbd 缩短判 promise-uncovered，逐字引用判 overlong；findings 明确指示改 lib/site-config.json，非契约字段。 (from run_f36ce4ce-a66-design)
- 2026-12-06 · 首页 draft 首次渲染遗留：手机 390 页面曾 432px 溢出；修复规则已写入 visual_recipe.css（max-width:100%、overflow-wrap:anywhere、900px 以下结果区 order:1 置前），但首页不能重画（renders_left 0），工程侧按契约 CSS 落地。 — why: render t1.14 measured_broken 六条 blocking，本轮已全部转为文档规则，未重渲染验证。 (from run_1f9055f8-342-design)

## Lessons
- 2026-12-29 · 写词工具的结果态：标题与「复制 / 下载 .txt / 新版本」一排放在钩子和歌词上方，而不是歌词下方。 — why: 首页首屏渲染实测：动作行放在 16 行歌词后面时，桌面 1090px、手机 1411px 才出现，主按钮落到首屏之外，被 tool-states:fold-action 阻断。 (from run_6d1141d4-98d-design)
- 2026-12-22 · 复制和下载放在可滚动歌词之前，手机出词后把输入收成可展开摘要。 — why: 首次绘制复制按钮起点在桌面908像素、手机870像素，均超出首屏。 (from run_efb84ad0-578-design)
- 2026-12-17 · Studio tier at $19.99/month must stay at ≤1,139 (site uses 1,100) generations a month: $19.99 − 1,100×$0.008 ($8.80) − $0.88 Stripe fee = 51.6% gross margin; 1,200 fails the 50% target. Never raise the allowance back abo — why: monetization:contract-invalid blocking finding (run_f8bddbe9-553-infra-qa); fixed in this run by changing content/pricing.json 1,200→1,100 songs while keeping $19.99. (from run_29ab122e-97f)
- 2026-12-17 · Pricing copy must come from the frozen pricing contract list exactly: Free $0; Pro $9.99/month; Pro $89.99/year (billed yearly); Studio $19.99/month. Credit Pack and the $2.19 Pro first-month intro are owner/offer ideas  — why: run on this site: build check failed pricing_off_contract against Credit Pack $4.99, Studio yearly $16.67/$199.99 and $2.19 intro; content/pricing.json rewritten to the contract only. (from run_f8bddbe9-553)
- 2026-12-07 · The home hero is Section id="hero" className="home-hero" in components/native/HomePage.tsx (styled by .home-hero rules in app/globals.css); the .hero-head rules there were dead CSS with no markup — owner hero-height edit — why: Repair orq_r1vkzplq1n first edited .hero-head and measured null; the real block's height comes from Section's .ss-section padding plus .home-hero overrides. (from run_4db923d5-300)
- 2026-12-07 · Analytics install lives in components/AnalyticsTags.tsx (layout-mounted, production-only via isPreviewDeployment(), reads lib/site-config.json analyticsTags); vendor bootstrap code goes in the effect, never as script tex — why: Next run adding or changing an analytics tag (Shipsite updates analyticsTags itself) must not relearn where the loader lives or reintroduce a hard-coded id or script-text bootstrap. (from run_f66542a4-de2)
- 2026-12-07 · 本站契约已被 check_design 干净通过：tool_specs 的 acceptance 必须用 {kind:...} 断言数组且 given 值 1-2000 字符（空串判不可执行）；select 的 options 用 {value,label}；组件节需以英文 Components 标题逐项写 primary/secondary/not-ready 按钮、upload area、input、select、slider；ty — why: check_design 三轮修复得出；下次改契约直接按此格式，避免重跑。 (from run_28c02eca-936-design)
- 2026-12-06 · 校验器对中文对比段落格式极敏感：「明显不如」行必须用短格式「明显不如：无（依据：brief 图 N；对比表 Tx）」才通过；设计文档校验还需结果入场动画（data-state 入场 + prefers-reduced-motion）、每个控件的 :hover/:focus-visible/:active，以及 arrival 态不得出现 Copy/Download 结果控件。 — why: turn 1 首次 check_design 与 render 各因这些点被打回；turn 2 补写后干净通过。 (from run_1f9055f8-342-design)
