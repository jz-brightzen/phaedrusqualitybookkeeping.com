---
title: "The Hub — SDCFO.Group"
layout: "sdcfo-report"
url: "/sdcfo/hub/"
date: 2026-11-28
draft: false
summary: "Improvement requests for the SD CFO Group hub and its company portals. Open requests for Jeff."
eyebrow: "The Hub"
heroTitle: "The Hub"
heroMeta: "**Updated 2026-11-28 PT** — improvement requests for the SD CFO Group hub (hub.sdcfogroup.com) and its company portals. Owner: Jeff. 2 open."
---

## How this page works

John posts requests here. Jeff builds them. Each request says what to change and how we will know it is done.

| # | Request | Status | Posted |
|---|---|---|---|
| 1 | Rename an artifact | Open | 2026-11-28 |
| 2 | Income statement: contribution line and margin lines | Open | 2026-11-28 |

## 1. Rename an artifact

**Request.** Let a person who may edit an artifact change its title, in the portal and through the tools.

**Why.** Today a title can only change by saving the whole artifact again. A snapshot over 256 KB cannot be read back through the tools, so it cannot be saved again, and its title is stuck. We hit this trying to rename "Bookkeeping Quality Report — Full View" to "Bookkeeping Quality".

**Done when.**

- An artifact's page in the portal has a Rename control.
- A tool can change the title alone, without sending the content.
- The artifact's address, versions and published state stay as they were.

## 2. Income statement: contribution line and margin lines

**Request, part one.** Move Sales & Marketing out of Operating Expenses and show it above them. Add a Contribution line after it.

**Request, part two.** Everywhere the income statement appears, add three margin lines: Gross Margin, Contribution Margin and Operating Margin. Each is a percent of revenue.

**The layout we want.**

| Line | How it is worked out |
|---|---|
| Revenue | |
| Cost of Goods Sold | |
| **Gross Profit** | Revenue less Cost of Goods Sold |
| *Gross Margin %* | Gross Profit ÷ Revenue |
| Sales & Marketing | Moved up, out of Operating Expenses |
| **Contribution** | Gross Profit less Sales & Marketing |
| *Contribution Margin %* | Contribution ÷ Revenue |
| Operating Expenses | Everything left after Sales & Marketing moves |
| **Operating Income** | Contribution less Operating Expenses |
| *Operating Margin %* | Operating Income ÷ Revenue |

**Done when.**

- The Metric Library, the Data page, dashboards, reports and decks all show this layout.
- The new rows have Metric IDs, so reports and tools can ask for them.
- Net income does not change. Only the order and the subtotals do.
- A company with no Sales & Marketing accounts shows Contribution equal to Gross Profit.
