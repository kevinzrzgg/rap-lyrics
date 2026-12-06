# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-06 · 首页 draft 首次渲染遗留：手机 390 页面曾 432px 溢出；修复规则已写入 visual_recipe.css（max-width:100%、overflow-wrap:anywhere、900px 以下结果区 order:1 置前），但首页不能重画（renders_left 0），工程侧按契约 CSS 落地。 — why: render t1.14 measured_broken 六条 blocking，本轮已全部转为文档规则，未重渲染验证。 (from run_1f9055f8-342-design)

## Lessons
- 2026-12-06 · 校验器对中文对比段落格式极敏感：「明显不如」行必须用短格式「明显不如：无（依据：brief 图 N；对比表 Tx）」才通过；设计文档校验还需结果入场动画（data-state 入场 + prefers-reduced-motion）、每个控件的 :hover/:focus-visible/:active，以及 arrival 态不得出现 Copy/Download 结果控件。 — why: turn 1 首次 check_design 与 render 各因这些点被打回；turn 2 补写后干净通过。 (from run_1f9055f8-342-design)
