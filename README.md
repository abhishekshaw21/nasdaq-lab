# Nasdaq Lab

[Open Nasdaq Lab](https://abhishekshaw21.github.io/nasdaq-lab/)

Explore the Nasdaq-100, compare QQQ, QLD and TQQQ, and simulate switching between these funds and cash. The app runs in your browser using a bundled price snapshot. It neither sends brokerage orders nor requires an AI service.

| Example allocation | Amount | Share of total |
| --- | ---: | ---: |
| QQQ | ₹70,000 | 14% |
| QLD | ₹10,000 | 2% |
| TQQQ | ₹10,000 | 2% |
| Cash | ₹10,000 | 2% |
| Outside the experiment | ₹4,00,000 | 80% |
| **Total** | **₹5,00,000** | **100%** |

## Publish on GitHub Pages

Each push to `main` runs the calculation tests and publishes a single HTML file with the committed market snapshot. The date at the top shows the last available US close. The public site has no live feed.

For a one-time update, open [Publish Nasdaq Lab](https://github.com/abhishekshaw21/nasdaq-lab/actions/workflows/pages.yml), select **Run workflow** on `main` and check **Fetch fresh market closes for this deployment**. A failed refresh leaves the current site online. This option updates only that deployment. To keep prices across future pushes, run `python3 server.py --fetch` locally and commit the updated `prices.json`.

## Run locally

Open **Open Nasdaq Lab.command** on your Mac, then use the app at http://127.0.0.1:8763. The launcher opens the default browser and keeps a local Terminal process running. If a copy is already running, it opens that copy. Use Control-C in its Terminal to stop it. The local service binds to this computer only.

The alternative command is `python3 server.py` in this folder. Python 3.9 or later, a timezone database and curl are required. No third-party Python packages, subscriptions, brokerage access or AI credentials are needed. The offline HTML file opens on its own, without refresh. To export a new standalone copy, run `python3 server.py --export`. This writes Nasdaq-Lab-Offline.html beside this directory.

## Using the app

1. Set the full portfolio and four experiment balances in INR. The ₹5 lakh example includes a ₹1 lakh experiment split into ₹70,000 QQQ, ₹10,000 QLD, ₹10,000 TQQQ and ₹10,000 cash. Only this experiment is available for rebalancing. Backtest shows an additional combined scenario holding the remaining ₹4 lakh constant in INR. The remaining assets never fund trades or reserves. Set the cash currency, assumed yield, reporting currency and switching cost in the same dialog.
2. Choose a strategy in **Allocation**. **Edit portfolio** lets you set a fund limit, cash yield, SIP and tax rate. The 3× limit allows TQQQ. Lowering the limit restricts permitted ETFs but cannot prevent large losses.
3. Compare the current mix and the target before drift and costs. The amounts are hypothetical. No orders are created or executed.
4. In **Backtest**, compare the selected strategy with any other strategy or with the original mix held without rebalancing. The five- and ten-year periods overlap. In **History**, choose a date or download the decision log as a CSV.
5. Your settings stay in browser storage. If a saved rule was archived, the app shows a notice and previews the default 70% QQQ mix with the saved balances. Use **Reset saved inputs** to return to the defaults.

## Monthly contributions and taxes

**Edit portfolio** sets the monthly SIP (₹5,000 by default), the assumed tax on gains (31.2%) and the switch fee (0.10%). Set the SIP or tax to zero to switch it off. Each new contribution enters at the first trading close of the month after the starting month and monthly thereafter. New money comes from outside the portfolio.

The three active rules use the entered holdings at their opening market value as the starting cost basis. Fresh contributions offset required sales. The two passive mixes start already allocated and never sell to restore weights. Any lower fund limit redirects excess leverage to the highest permitted ETF.

The model taxes each positive ETF sale gain immediately using FIFO purchase costs in INR. Losses do not produce refunds or offset other transactions. Trading fees apply to the amount of existing capital moved. The simulation excludes separate taxes on dividends and cash interest, loss carry-forwards, and holding-period or tax-band differences. The tax rate is a scenario input and cannot determine an individual's actual liability.

**Held value** includes interim taxes and fees. **After sale** additionally deducts tax on gains remaining in the ETFs and the selling fee on their market value. **Net XIRR** uses dated cash flows and after-sale proceeds on a 365-day basis. **Worst fall** and calendar returns exclude deposits and the optional final sale. USD reporting converts contributions and taxes on their own dates.

## Five strategies

[Compare the five strategies](https://abhishekshaw21.github.io/nasdaq-lab/#strategies) and expand **How it works** for each one. The first two split the opening amount and each SIP in the same proportions, then let market weights drift. The three active rules check cash monthly. Weekly rebound also reviews its ETF at the end of each trading week. All changes take effect at the next trading close.

| Strategy | ETF selection | Cash target |
| --- | --- | --- |
| 70% QQQ mix (default) | 70% QQQ, 10% QLD, 10% TQQQ | 10% of deposits |
| 70% cash mix | 10% QQQ, 10% QLD, 10% TQQQ | 70% of deposits |
| Adaptive rebound | Monthly rebound check after 10% and 20% declines | 10%, 25%, 50% or 100% |
| Weekly rebound | Weekly rebound check after 15% and 25% declines | 0% or 100% |
| QLD or cash | QLD whenever invested, subject to the fund limit | 0% or 100% |

The rebound rules use QQQ until the Nasdaq-100 is above its 20-session average. Above that average they check the deepest fall from the previous closing high since that high. Below the first threshold the fund stays QQQ. At the first threshold the fund switches to QLD, and at the second to TQQQ. A recovery to the high resets the decline.

All three active strategies move to 100% cash if the month-end Nasdaq-100 is at or below its 200-session average and 21-session annualized volatility is at least 25%. Weekly rebound and QLD or cash invest fully when either condition clears at month-end.

**Adaptive rebound** varies cash at other times using the same market signals and an estimated P/E.

| Month-end condition | Cash target within experiment |
| --- | ---: |
| Above average, volatility below 25% and no elevated P/E signal | 10% |
| Above average with volatility at least 25% or estimated P/E at least 32 | 25% |
| At or below average with volatility below 25% | 50% |
| At or below average with volatility at least 25% | 100% |

A missing P/E skips the valuation trigger. The model reprices eligible December P/E values with constant earnings after a three-month delay. Thresholds are illustrative. A full exit ends when either exit condition clears at month-end. The model can miss rebounds and cannot prevent losses between reviews. Uninvested cash follows your selected currency and yield. The experiment never draws on the outside portfolio.

In **History**, select a cash target change to inspect that date. The CSV includes the signal and cash target. The fund signal and cash signal can have different dates.

## How the shortlist was selected

Run `node screen.cjs > results.csv` for the research comparison. It uses the same engine and bundled prices as the site with the example ₹1 lakh, ₹5,000 monthly SIP, 31.2% realized-gain tax, 0.10% switch fee, zero INR cash yield and 3× fund limit. The fixed reserve in the research library uses the example's 10% cash weight. The output contains both reference mixes and 212 fund settings crossed with six cash policies. Several combinations give identical results. The console reports the best qualifying rule in each group.

We retained both no-rebalancing mixes by design. For the other three slots we tested 61 overlapping five-year periods starting a month apart, plus the full ten years through 29 December 2026. We screened for drawdowns no worse than 25%, 35% and 50% in every period, then ranked by the lowest five-year after-sale XIRR, breaking ties by median five-year XIRR. The cutoffs were chosen during exploration to show different historical risk levels. These are not guarantees. Selection uses hindsight and the overlapping periods are not independent validation.

| Screen | Eligible configurations | Selected rule and cash policy | Minimum 5y XIRR | Median 5y XIRR |
| --- | ---: | --- | ---: | ---: |
| 25% | 8 | Adaptive rebound (`bounce`, `adaptive`) | 11.32% | 15.75% |
| 35% | 42 | Weekly rebound (`s62`, `exit`) | 16.98% | 24.59% |
| 50% | 716 | QLD or cash (`QLD`, `exit`) | 20.51% | 29.31% |

These are the original selection results. Changes to portfolio inputs or the price snapshot update the backtests without automatically changing which strategies are offered.

## Market data

Select Refresh closes on the local server for an on-demand end-of-day update. There is no streaming or background trading. Prices are from the Yahoo Finance chart endpoint for ^NDX, QQQ, QLD, TQQQ and INR=X. Adjusted prices measure fund performance. No portfolio amounts leave the browser. Yahoo's endpoint can change, rate-limit or revise data. The refresh rejects gaps in saved dates, missing ETF prices, abrupt anomalies and incomplete responses. It uses a conservative 6 p.m. New York cutoff. On failure it keeps the previous snapshot. Weekday freshness warnings may also appear on market holidays.

P/E uses annual trailing December values from https://siblisresearch.com/data/nasdaq-100-pe-ratio/ and is independent of price refresh. It ends in 2025 and is not a verified point-in-time feed. Missing P/E values disable the valuation trigger for that review. Read Method in the app for assumptions, data limitations and costs. Cash interest is a chosen constant. Withholding, FX spreads and remittance fees are excluded. Examples are historical simulations.

## Files

- server.py serves the app, validates and caches prices, and exports a standalone file.
- index.html is a template. Use the launcher or offline export rather than opening the template directly.
- engine.js computes scheduled signals and simulates holdings and cash.
- app.js and style.css provide the interface. prices.json holds the saved market snapshot.
- The strategies list in app.js controls the visible choices. The full research library remains in rules.json and engine.js for future experiments. It includes all 212 fund settings and six cash policies. Fund schedules are calculated on demand.
- Run `node test.cjs` for deterministic calculation checks with Node.js 18 or newer. Node.js is only needed for these optional checks.

## Nasdaq-100 tab

Open http://127.0.0.1:8763/#nasdaq or choose Nasdaq-100 in the offline file. The company map uses the 28 December 2026 QQQ stock weights published by Stock Market Watch at https://stockmarketwatch.com/indices/nasdaq100/companies. It combines the two Alphabet classes and scales tile area to the displayed holdings, which sum to 99.79% of fund assets after rounding. This fixed fund snapshot approximates index exposure. It is independent of date controls, quote refreshes and strategy signals.

The chart compares three separate investments using the same initial amount as the experiment. Each uses the ETF's adjusted close relative to the first close, with USD/INR conversion in rupee mode. The default window is ten years. Weekends and holidays move inward to the first and last available trading days. Growth, drawdown and summary statistics are recalculated from scratch for that interval. Arrow keys or a pointer inspect daily chart values.

## Allocation history

The first tab is Nasdaq-100. Allocation compares the four entered balances with the scheduled target and shows gross hypothetical trades, the amount to move and the estimated cost. The History tab opens on the most recent simulated trade. It is also available at http://127.0.0.1:8763/#history.

Choose a day on the stacked allocation chart, enter a date or step between trades. The chart shows closing weights, so daily price changes can move them away from the prior target. The net changes reconcile the opening and closing balances after flows and costs. The decision log can list reviews and endpoints, trades only or every trading day. Its CSV includes all dates in the selected filter. History starts with the opening allocation and excludes the hypothetical final sale. The CSV shows deposits, taxable gains, fees and taxes separately. The timeline is a hypothetical replay, independent of any actual brokerage history.
