// Metric pop-ups, the same on every page: point at a metric name (or tap it on a phone) to see what it means,
// how it is counted and where it comes from. Works on table headers, KPI cards and tiles, metric pickers, summary
// labels and anything that carries data-m="<label>". Wording follows the Metric guide page and the TTLS rules (dbt_ttls).
(function () {
  // [label test, what it means, how it is counted, source]. First match wins, so the specific ones come first.
  var RULES = [
    // the top of a record and its Best for tab (plus.js, part 5)
    [/^gmv on record$/, 'Redeemed GMV over every day in the data.', 'Video plus LIVE, all dates. The columns are GMV by week', 'ttgo.video_content, ttgo.live_content'],
    [/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec) forecast$/, 'Where this month’s GMV is heading.', 'Month so far plus the recent pace for the days left. The tick marks the level’s benchmark', 'Month-end forecast against the level benchmarks'],
    [/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec) gmv$/, 'Redeemed GMV of the month.', 'Sum of the month’s days. The tick marks the level’s benchmark', 'ttgo.video_content, ttgo.live_content'],
    [/^strongest day$/, 'The weekday that brings the most GMV.', 'GMV summed by weekday since the creator was linked', 'Worked out in the page'],
    [/^(multi-merchant|mostly one|one-merchant)( seller| merchant)?$|^seller type$/, 'How many merchants the creator’s GMV comes from.', 'One-merchant = one merchant. Mostly one = the biggest brings 80% or more. Multi-merchant = several, none brings 80%. Every sale on record counts', 'Worked out in the page'],
    [/^best for$/, 'The merchant categories that bring most of the creator’s GMV.', 'GMV in the category ÷ all GMV on record. In lists a second category is named from 20%', 'Worked out in the page'],
    [/^merchant category$/, 'The merchant’s kind, such as coffee and tea or hotels.', 'Read from the merchant’s name by keyword rules. No rule fits = Other', 'Worked out in the page'],
    [/^category rank$/, 'Place among all creators with GMV in the category.', 'Creators ranked by GMV on record in the category', 'Worked out in the page'],
    [/^top merchant$/, 'The merchant with the most GMV in the category.', 'This creator’s merchants ranked by GMV', 'Worked out in the page'],
    [/^(gmv|merchants) in category$/, 'The creator’s sales in this category, all dates.', 'Redeemed GMV, or the count of merchants sold, in the category', 'Worked out in the page'],
    [/^sold by$/, 'Creators with redeemed GMV here, all dates.', 'The bar: the three biggest sellers, the rest in grey', 'Worked out in the page'],
    [/^seller mix$/, 'How much of the GMV comes from each seller type.', 'Dark = multi-merchant sellers, mid = mostly one, light = one-merchant', 'Worked out in the page'],
    [/^in its category$/, 'Place among the places or brands of the same category.', 'Ranked by GMV on record. The bar is how far up the list it sits', 'Worked out in the page'],
    // the creator list and the merchant list (plus.js, part 6), and their tabs
    [/^status$/, 'Where the creator stands in the dates picked.', 'First that fits: not linked, hit benchmark, sold, active with no sale, dormant (nothing for 14 days or more), quiet', 'Worked out in the page'],
    [/^by day$/, 'GMV day by day in the dates picked.', 'One point a day, on the row’s own scale', 'Worked out in the page'],
    [/^last (post|live)$/, 'Days since the newest post or LIVE session.', 'Last day of the dates picked, minus the day of the newest one', 'ttgo.video_content, ttgo.live_content'],
    [/^format$/, 'How it sells: a place through videos, a brand through LIVE.', 'Video = a place creators tag. LIVE = a brand sold in LIVE sessions', 'Worked out in the page'],
    [/^top product$/, 'The brand’s product with the most GMV in the dates picked.', 'Products ranked by GMV', 'ttgo.live_product'],
    [/^lead creator$/, 'The creator with the most GMV here in the dates picked.', 'Creators ranked by their GMV at this place or brand', 'Worked out in the page'],
    [/level mix/, 'GMV split by the level of the creators who sold it.', 'GMV of each creator level ÷ GMV of the row', 'Worked out in the page'],
    [/gmv \/ active|gmv per active/, 'GMV for each active creator.', 'Redeemed GMV ÷ creators with a new post, a LIVE session or a sale', 'Worked out in the page'],
    [/gmv \/ (live )?hour/, 'LIVE GMV for each hour on LIVE.', 'LIVE GMV ÷ hours on LIVE', 'ttgo.live_content'],
    [/gmv \/ post/, 'GMV for each new post.', 'GMV ÷ new posts in the dates picked', 'Worked out in the page'],
    [/gmv \/ session|gmv per session/, 'LIVE GMV for each LIVE session.', 'LIVE GMV ÷ sessions held', 'ttgo.live_content'],
    [/gmv \/ selling/, 'GMV for each place or brand that sold.', 'GMV ÷ places and brands with at least one sale', 'Worked out in the page'],
    [/promoted (covered|brands live)/, 'Promoted places and brands that got a new post or a LIVE session.', 'Promoted ones with a post or a session ÷ all promoted', 'TikTok direction list, ttgo.video_content, ttgo.live_content'],
    [/(merchants|brands) with sales/, 'Places or brands with at least one sale in the dates picked.', 'GMV > 0', 'Worked out in the page'],
    [/^posts \/ live$/, 'How much was made for it: posts for a place, LIVE sessions for a brand.', 'New posts in the dates picked, or LIVE sessions that sold the brand', 'ttgo.video_content, ttgo.live_content'],
    [/^sold( %)?$/, 'Creators with at least one order in the dates picked.', 'Orders > 0. % is of the linked creators of the level', 'Worked out in the page'],
    [/^posted( %)?$/, 'Creators with a new post in the dates picked.', 'New posts > 0. % is of the linked creators of the level', 'ttgo.video_content'],
    [/of them active/, 'Of the creators who joined this month, those already active.', 'Joined this month, with a new valid post', 'Worked out in the page'],
    [/^valid( %)?$/, 'LIVE sessions of 2 hours or more.', 'Sessions with the valid flag. % is of all sessions', 'ttgo.live_content'],
    [/^purchase$/, 'Share of the people who entered the LIVE room and bought.', 'LIVE orders ÷ people who entered', 'ttgo.live_content'],
    [/^live creators$/, 'Linked creators who do LIVE.', 'Creators with LIVE sessions on record', 'ttgo.live_content'],
    [/no live 14\+ days/, 'Does LIVE, but held no session for 14 days or more.', 'Days since the last session ≥ 14', 'ttgo.live_content'],
    [/^start of month$/, 'Creators at this level on day 1 of the month.', 'Linked before the month, level on its first day', 'Level history'],
    [/^came in$/, 'Creators who moved into this level during the month.', 'Level changes into the level, up or down', 'Level history'],
    [/last active/, 'The last day the creator posted or went LIVE.', 'Latest day with a new post or a LIVE session', 'ttgo.video_content, ttgo.live_content'],
    [/active days/, 'Days with a new post or a LIVE session.', 'Count of days in the window shown', 'ttgo.video_content, ttgo.live_content'],
    [/went live/, 'Creators with at least one LIVE session in the dates picked.', 'Sessions > 0', 'ttgo.live_content'],
    [/likely up|likely holds|at risk of dropping/, 'Where the creator’s level is heading at month end.', 'Likely up = 65% chance or more to reach the next level’s benchmark. At risk = under 35% chance to keep the current one', 'Month-end forecast against the level benchmarks'],
    [/no sale yet/, 'Posted or went LIVE in the last 30 days, no sale.', 'Automatic label from the last 30 days', 'Worked out in the page'],
    [/top area/, 'The area with the most GMV in the dates picked.', 'Areas ranked by GMV; the share is the area ÷ all GMV', 'Worked out in the page'],
    [/areas with sales/, 'Areas with GMV in the dates picked.', 'GMV > 0', 'Worked out in the page'],
    [/products with sales/, 'Products with at least one sale in the dates picked.', 'GMV > 0', 'ttgo.live_product'],
    [/full month/, 'The whole month named, for comparison.', 'Sum over every day of that month', 'Worked out in the page'],
    [/^fit$|best fit|fit of \d|^match$|creators that fit/, 'How well a creator fits the brief or trend, from 0 to 100.', 'Points for each part of the brief; the Fit column lists them. 70 or more is a strong fit', 'Worked out in the page from the last 28 days'],
    [/shortlisted|^agreed$|taken off the list|^contacted$|^suggested$|contact and status/, 'Where each creator stands for this campaign.', 'Marks set on the list: shortlisted, contacted, agreed, declined, removed', 'Saved in this browser'],
    [/^projected/, 'Where the count ends the month at the pace so far.', 'So far ÷ days gone × days in the month', 'Sample data for now'],
    [/^last 28 days$/, 'Posts and LIVE sessions in the last 28 days.', 'Count over 28 days', 'ttgo.video_content, ttgo.live_content'],
    [/in onboarding|leads not contacted|agreement signed|waiting for the first sale|same step for|days at this step/, 'Steps a new merchant goes through: lead, contacted, agreement signed, products set up, creators linked, selling.', 'Merchants at each step', 'Sample data for now'],
    [/trends tracked|rising or new|fastest riser|most viewed/, 'Public trends followed on social platforms.', 'Views now against the days before', 'Sample data for now'],
    [/sources working|days kept|^rows, last|^last run$/, 'Health of the sources read for public trends.', 'Rows read per source and day', 'Sample data for now'],
    [/creators live|in a studio|busiest (day|hour)|booked|free slots|next free slot/, 'Planned LIVE sessions and studio use.', 'Sessions and studio hours on the calendar', 'Sample data for now'],
    [/people active|fte cas|^interns$|open creators owned|switched off/, 'Team members and the creators they own.', 'Counted from the team list', 'Sample data for now'],
    [/auto joined|^matched$|^waiting$|invited, waiting|not logged|total creator data|record completeness|partner new creators|posted a video/, 'Acquisition follow-up: new creators checked against the daily Total Creator Data upload.', 'Auto joined = invited and now Linked. Matched = found in our onboardings. Waiting = not confirmed yet', 'Sample data for now'],
    [/gmv at risk/, 'Last month’s GMV made by creators who have gone quiet.', 'No new post and no LIVE for 14 days or more', 'GMV of the whole month before'],
    [/run rate/, 'Where the month ends if the pace so far continues.', 'Month to date ÷ days gone × days in the month', 'Worked out in the page'],
    [/at stake/, 'Estimated GMV that acting on the finding could add or keep.', 'Problem finder: the creator’s weakest step raised to the typical value of their level. Focus list: estimate over 30 days', 'Worked out in the page'],
    [/effect on gmv/, 'GMV gained or lost because this part moved.', 'The GMV change split over the parts that make it up', 'Worked out in the page'],
    [/share of change/, 'How much of the total change this part explains.', 'Change of the part ÷ total change', 'Worked out in the page'],
    [/expected to date/, 'Where the number should stand today to end the month on target.', 'Target × days gone ÷ days in the month. Creator counts: target × the share reached by this day last month', 'Targets set on the Set monthly targets page'],
    [/actual to date|^actual$/, 'The real number from day 1 of the month to the last day of data.', 'Sum over those days', 'Worked out in the page'],
    [/needed (per|\/) ?day|still needed|^gap$|to move up|more sold creators needed/, 'What is still missing to reach the target.', 'Target minus actual. Per day = that gap ÷ days left', 'Worked out in the page'],
    [/uplift/, 'How much more each sold creator must make to reach the level target.', 'Required GMV per sold creator ÷ GMV per sold creator now', 'Level targets'],
    [/sold now/, 'Creators of the level with at least one order so far this month.', 'Orders > 0', 'ttgo.video_sales.orders'],
    [/onboarded/, 'Creators linked in the month.', 'Link date inside the month', 'master_pool.creator_management.linked_date'],
    [/posting \/ live/, 'New posts for the video lines; valid LIVE rooms (2 hours or more) for LIVE.', 'Posts by post date; rooms with the valid flag', 'ttgo.video_content, ttgo.live_content'],
    [/^counted$/, 'Creators counted toward the target so far.', 'New creators of the line and level', 'master_pool.creator_management'],
    [/moved (up|down)/, 'Creators whose level went up or down in the month.', 'Previous level against new level', 'ttgo.creator_level_log'],
    [/net movement/, 'Creators who moved up minus creators who moved down.', 'Ups minus downs in the month', 'ttgo.creator_level_log'],
    [/active rate/, 'Share of linked creators who are active.', 'Active creators ÷ linked creators', 'Same rule as the TTLS Creator Active count'],
    [/above % of peers/, 'Share of same-level creators this creator beats on the metric.', 'Rank among creators of the same level', 'Worked out in the page'],
    [/median/, 'The middle value of the group: half is above it, half below.', 'Values sorted, the one in the middle', 'Worked out in the page'],
    [/creators with a gap|biggest problem|typical gap|of typical|main problem/, 'Where a creator falls short of the typical creator of the same level.', 'Each step (posts, views, clicks, orders, order value) against the level’s median', 'Worked out in the page'],
    [/grew vs fell/, 'Creators whose GMV went up against creators whose GMV went down.', 'GMV now against the comparison period', 'Worked out in the page'],
    [/^signs$|^risk$/, 'Signs that a creator who sells is going quiet.', 'Points: no post or LIVE for 14 days or more = 3, for 7 to 13 days = 2; GMV of the last 7 days under half of the 7 before = 2; content of the last 14 days under half of the 14 before = 1. High = 4 or more', 'Worked out in the page'],
    [/creators flagged|in the top 20|biggest group|win-back cases/, 'Creators with one main finding and a next step.', 'Each creator gets the finding with the most GMV at stake', 'Worked out in the page'],
    [/strongest link|weakest link|^second$|^link$|in the sample|top quarter against bottom|high vs low|(lowest|highest) quarter/, 'How closely a trait goes together with GMV.', 'Rank correlation with 30-day GMV. Quarters compare the median GMV of the top and bottom 25%', 'Worked out in the page'],
    [/top 10 share/, 'Share of product GMV made by the 10 best sellers.', 'GMV of the top 10 ÷ all product GMV', 'ttgo.live_product'],
    [/^gain$/, 'GMV now minus GMV in the comparison period.', 'Now minus previous', 'Worked out in the page'],
    [/top creator share|their share|depend on one creator|^top creator$/, 'How much of a place’s GMV comes from its biggest creator. A high share means the place depends on one creator.', 'GMV of the top creator ÷ GMV of the place', 'Worked out in the page'],
    [/creators active|no creator active|creators there/, 'Creators with a post or a sale at the place in the dates picked.', 'Distinct creators', 'ttgo.video_content, ttgo.video_sales'],
    [/month passed|day of month/, 'How much of the month has gone.', 'Days with data ÷ days in the month', 'Worked out in the page'],
    [/spend against the cap/, 'Payout spend against the month’s budget cap.', 'Spend month to date ÷ cap', 'Business targets'],
    [/already hit|^behind$|no sales yet/, 'Creators by progress on their own GMV target.', 'Hit = target reached. On pace = the run rate reaches it. Behind = selling, run rate below it. No sales yet = no GMV', 'Creator targets'],
    [/top 10%|top quarter|bottom quarter|^position$/, 'Where a creator stands among creators of the same level.', 'Top quarter = above 75% of peers. Top 10% = above 90%', 'Worked out in the page'],
    [/^health$|^falling$|^growing$|^steady$|^slipping$|^stopped$|star and (rising|growing)|new sellers/, 'Automatic status from recent GMV against the period before.', 'GMV of the last 30 days against the 30 days before', 'Worked out in the page'],
    [/^mined$|hot leads?|^hot$|invites? sent|^invited$|^joined|^confirmed$|mined → joined|creators brought/, 'Steps of the acquisition funnel: found (mined), marked hot, invited, joined, confirmed.', 'Count of leads at each step', 'Sample data for now'],
    [/^l[0-4]$|l3 and l4/, 'Creators at this level.', 'Level at the end of the dates picked', 'ttgo.creator_level_log.new_level'],
    [/high[- ]view/, 'Posts the QC app marks as high-view.', 'High-views flag on the post', 'qc.posts.high_views'],
    [/average score/, 'Average review score of the reviewed posts, out of 15.', 'Sum of scores ÷ reviewed posts', 'qc.posts.qc_total_score'],
    [/most common problem/, 'The problem reviewers ticked most often.', 'Count of each problem over the reviewed posts', 'qc.posts.qc_issue'],
    [/last review/, 'The latest day a reviewer saved a result.', 'Latest save time', 'qc.posts.qc_updated_at'],
    [/review|very good|fair or poor|\bqc\b|quality score/, 'Content review of posts: Very Good, Good, Fair or Poor.', 'Reviewer score per post, out of 15: hook, selling point, product, call to action, engaging, video quality. Posts nobody reviewed are left out', 'qc.posts'],
    [/creators with posts/, 'Creators with at least one post in the month.', 'Distinct creators', 'qc.posts.creator_id'],
    [/met every target|^result$/, 'Did the creator meet every target in the SPK this month?', 'Met = every check passes. No target = the SPK sets none', 'ops.vip_contract, ops.creator_month'],
    [/^vip, |^vip creators?$|vip contract/, 'Creators with an active VIP contract (SPK).', 'Active contracts in the VIP list', 'ops.vip_contract'],
    [/with a deal/, 'Creators with bound cash or a salary on record.', 'Bound cash or salary above 0', 'master_pool.creator_deal'],
    [/link status/, 'Linked, Invited or Unlinked, as on the roster.', 'Roster value', 'master_pool.creator_management.link_status'],
    [/on the roster/, 'Every creator registered under the agency, whatever the link status.', 'Distinct usernames', 'master_pool.creator_management'],
    [/^active, last 7 days|^activity$/, 'How recently the creator posted or went LIVE: Active = in the last 7 days, Quiet = 8 to 13 days, Dormant = 14 days or more, New = linked in the last 14 days with nothing yet.', 'Days from the last post or LIVE to the last day of data', 'ttgo.video_content.post_date, ttgo.live_content.live_date'],
    [/week starting/, 'The week the creators were linked, Monday to Sunday.', 'Link date', 'master_pool.creator_management.linked_date'],
    [/^within \d+ days$/, 'Share of the week’s newly linked creators with a first valid post inside that many days.', 'Counted only once every creator of the week has had that many days', 'master_pool.creator_management.linked_date, ttgo.video_content.post_date'],
    [/days since/, 'Days since the creator was linked.', 'Last day of data minus the link date', 'master_pool.creator_management.linked_date'],
    [/no valid post/, 'Linked creators with no valid post since linking.', 'Creators linked 7 days or more ago, no valid post yet', 'master_pool.creator_management, ttgo.video_content'],
    [/videos? with a sale|sold (posts?|videos?)/, 'Videos with at least one order.', 'Videos with sales above 0', 'campaign_specialist.raw.pay_gmv, ttgo.creator_performance_video.total_sold_post'],
    [/^campaigns?$/, 'Merchant campaigns in the campaign app’s export.', 'One per campaign name', 'campaign_specialist.raw.campaign'],
    [/^videos$/, 'Videos posted for the campaign.', 'Count of videos', 'campaign_specialist.raw.video_id'],
    [/^creators$/, 'Creators counted in this row or on this screen.', 'Distinct creators', 'Worked out in the page'],
    [/^programs?$/, 'Leaderboard programs that start in the month.', 'Count of programs by start date', 'leaderboard.activations'],
    [/past due/, 'Cards whose due date has passed and that are not in Done.', 'Due date before today', 'tracker.workspace'],
    [/^amount$/, 'What the line pays.', 'VIP: from the payout rules. Prize: the amount in the program rule', 'ops.vip_contract, leaderboard.activation_leaderboard.prize_amount'],
    [/^category$/, 'The creator’s content category on the roster.', 'Roster value', 'master_pool.category_map.category_name'],
    [/^data to$/, 'The last day the post-level data covers.', 'Latest report date', 'analytics.stg_video_daily.report_date'],
    [/^built$/, 'When the app’s data files were last built.', 'Time of the last build', 'build/build_core.py'],
    [/roster last edited/, 'The last time someone changed a creator on the roster.', 'Latest update time', 'master_pool.creator_management.updated_at'],
    [/leaderboard periods to/, 'The end of the newest leaderboard period copied.', 'Latest period end', 'leaderboard.activation_periods.period_end'],
    [/rows on the vps/, 'Size of the table on the server.', 'The database’s own estimate, not an exact count', 'pg_class.reltuples'],
    [/rows copied|^rows$/, 'Rows of the table held on this computer.', 'Exact count at the last sync', 'ops.sync_log'],
    [/^difference$/, 'App total minus the source total.', 'A gap above 0.1% is marked', 'Worked out in the page'],
    [/gmv from new posts|new[- ]post gmv/, 'Share of video GMV made by videos posted this month.', 'GMV of new posts ÷ video GMV', 'ttgo.creator_performance_video.total_sales_new_post'],
    [/gmv.*(minimum|min\b)|gmv target/, 'The redeemed GMV a VIP creator must reach in the month, from the SPK.', 'Redeemed GMV, video plus LIVE, against the contract minimum', 'ops.vip_contract.gmv_min, ops.creator_month.redemption'],
    [/gmv per (selling |active |sold )?creator/, 'Average GMV of the creators counted.', 'Redeemed GMV ÷ creators', 'Worked out in the page'],
    [/gmv per (post|room|session|hour)/, 'Average GMV of one post, LIVE session or LIVE hour.', 'Redeemed GMV ÷ posts, sessions or hours', 'Worked out in the page'],
    [/gmv per rp|per rp 1 spent/, 'GMV made for every rupiah paid out.', 'Redeemed GMV ÷ payout', 'Worked out in the page'],
    [/sales gmv|^sales\b|sales value/, 'Money from all orders, used or not yet.', 'Sum of sales', 'ttgo.video_sales.sales_value, ttgo.live_content.sales_value'],
    [/redeemed orders|orders redeemed/, 'Vouchers that were actually used.', 'Sum of redeemed orders', 'ttgo.video_sales.redeemed_orders, ttgo.live_content.redeemed_orders'],
    [/redemption|redeemed|\bgmv\b/, 'Money from vouchers that were actually used. The main GMV in this app.', 'Sum of redeemed amounts', 'ttgo.video_sales.redemption_amount, ttgo.live_content.redemption_amount'],
    [/\baov\b|order value/, 'Average order value.', 'Sales GMV ÷ orders', 'Worked out in the page'],
    [/\borders?\b/, 'Vouchers bought.', 'Sum of orders', 'ttgo.video_sales.orders, ttgo.live_content.orders'],
    [/\bctr\b/, 'Share of views that clicked the product.', 'Clicks ÷ views', 'ttgo.creator_performance_video.avg_ctr, weighted by views'],
    [/\bcvr\b/, 'Share of clicks that bought.', 'Orders ÷ clicks', 'ttgo.creator_performance_video.avg_cvr, weighted by clicks'],
    [/\bgpm\b/, 'Sales per 1,000 viewers.', 'Sales ÷ viewers × 1,000', 'ttgo.creator_performance_livestream.avg_sales_value_per_mille'],
    [/viewers|entering|purchase rate/, 'People who saw the LIVE room, entered it, and bought.', 'Entered ÷ viewers, orders ÷ entered', 'ttgo.live_content.viewers, room_entering_rate'],
    [/\bviews?\b/, 'Video views in the dates picked, new and older videos.', 'Sum of views', 'ttgo.video_content.video_views'],
    [/completion|like rate|comment rate|duration/, 'How well people watch and react.', 'Weighted by views', 'ttgo.creator_performance_video.avg_video_completion_rate, avg_like_rate, avg_comment_rate, avg_duration'],
    [/first valid post within|new active/, 'Share of newly linked creators who published a valid post soon after linking.', 'Creators with a valid post within the days shown ÷ creators linked long enough to judge', 'master_pool.creator_management.linked_date, ops.creator_post_day'],
    [/first valid post/, 'The day of the creator’s first valid post after linking.', 'Earliest valid post on or after the link date', 'ttgo.video_content.post_date, status'],
    [/invalid/, 'Posts TikTok marked as not valid. They do not count toward targets.', 'Status = Invalid posts, counted on the post date', 'ttgo.video_content.status'],
    [/valid (live |ls )?(sessions?|rooms?)|live valid|valid live|quality sessions?/, 'LIVE sessions of 2 hours or more.', 'Count of sessions with the valid flag', 'ttgo.live_content.is_valid_session'],
    [/valid posts?/, 'Posts TikTok counts as valid.', 'Status = Valid posts, counted on the post date', 'ttgo.video_content.status, post_date'],
    [/sold posts?/, 'Posts with at least one order.', 'Sum of sold posts', 'ttgo.creator_performance_video.total_sold_post'],
    [/new posts?|\bposts?\b/, 'Videos posted inside the dates picked.', 'Count of posts by post date', 'ttgo.video_content.post_id, post_date'],
    [/live hours|\bhours\b/, 'Time on LIVE.', 'Seconds ÷ 3,600', 'ttgo.live_content.live_duration_seconds'],
    [/sessions?|rooms?/, 'LIVE sessions held.', 'Count of sessions', 'ttgo.live_content.room_id'],
    [/top live/, 'LIVE creators at or above the Top LIVE bar for redeemed GMV in the month.', 'Month-to-date LIVE GMV against the bar in the targets, at the fixed IDR per USD rate', 'ttgo.live_content.redemption_amount'],
    [/sold creators?|selling creators?|creators sold|creators selling/, 'Creators with at least one order in the dates picked.', 'Orders > 0', 'ttgo.video_sales.orders, ttgo.live_content.orders'],
    [/active creators?|^active\b/, 'Linked creators with a new valid post in the dates picked, or a valid LIVE session.', 'New valid posts > 0, or valid LIVE sessions > 0', 'Same rule as the TTLS Creator Active count'],
    [/dormant/, 'Linked, but no new post and no LIVE for 14 days or more.', 'Days since the last post or LIVE ≥ 14', 'ttgo.video_content.post_date, ttgo.live_content.live_date'],
    [/quiet/, 'No new post and no LIVE for 8 to 13 days.', 'Days since the last post or LIVE', 'ttgo.video_content.post_date, ttgo.live_content.live_date'],
    [/link ends?|ending|expir/, 'The day the creator’s link to the agency ends.', 'Link end date, against the last data day', 'master_pool.creator_management.unlinked_date'],
    [/renew/, 'Where the renewal talk with the creator stands.', 'Latest status in the renewal list', 'creator_databank.renewal_outreach'],
    [/not linked yet/, 'Linked after the last day of the dates shown.', 'Link date later than the end date', 'master_pool.creator_management.linked_date'],
    [/not linked/, 'The link ended, or the invitation was never accepted. Old videos can still sell: that money stays in every total, but the creator is not counted as linked.', 'Roster link status is not Linked', 'master_pool.creator_management.link_status'],
    [/linked|bound creators?/, 'Creators linked to the agency now. A creator whose link ended is not counted, even while old videos still sell.', 'Roster link status = Linked', 'master_pool.creator_management.link_status'],
    [/follower/, 'Followers on TikTok, as recorded in the roster.', 'Latest roster value', 'master_pool.creator_management.followers, follower_tier'],
    [/agenc/, 'The agency the creator is registered under.', 'Roster value', 'master_pool.agency_map.agency_name'],
    [/level moves?|level change/, 'Level up or down in the dates picked.', 'Previous level against new level', 'ttgo.creator_level_log'],
    [/benchmark/, 'The GMV a level usually makes, used as the bar for that level.', 'From the data of the benchmark window picked', 'Worked out in the page'],
    [/\blevel\b|\blv\b/, 'The creator’s level at the end of the dates picked.', 'Latest entry on or before that day', 'ttgo.creator_level_log.new_level'],
    [/promoted|tiktok direction|top poi/, 'On TikTok’s list for the month.', 'Match by place id or brand', 'ttgo.product_strategy'],
    [/selling (places|pois|merchants)|merchants selling|places selling|^with sales$/, 'Places with at least one sale in the dates picked.', 'Places with sales > 0', 'ttgo.video_content.location_id, ttgo.video_sales'],
    [/merchants?|places?|pois?\b|brands?/, 'A place creators tag in videos, or a brand sold on LIVE.', 'A Dining place is its brand; other places are the location', 'ttgo.video_content.location_name, merchant; ttgo.live_product.merchant'],
    [/^chance$|chance to (reach|pass)|on course to pass|forecast|month[- ]end/, 'Estimate of where the month ends.', 'So far, plus a forecast of each day left from the last 4 to 8 weeks', 'Worked out in the page'],
    [/pace|achiev|vs target|target/, 'Progress against the month’s target.', 'On pace = actual at least target × share of the month gone', 'Targets set on the Set monthly targets page'],
    [/industry share|own[- ]industry/, 'Share of the creator’s GMV that comes from their own industry.', 'Own-industry GMV ÷ all GMV. Shown for information unless the payout rules require it', 'ops.creator_month'],
    [/monthly fee|^fee\b/, 'The fixed monthly fee in the creator’s SPK.', 'Paid when every target is met', 'ops.vip_contract.fee'],
    [/transport/, 'Transport allowance in the SPK.', 'Paid with the fee. When targets are not met, still paid to Lv.3, Lv.4 and creators without a GMV target', 'ops.vip_contract.transport'],
    [/on hold|^hold\b/, 'Amounts kept out of this payout until someone releases them.', 'Sum of Due for creators marked Hold', 'ops.vip_decision.hold'],
    [/^due\b/, 'What the contract says the creator earned this month, before holds.', 'From the payout rules: fee and transport by result', 'ops.vip_contract, ops.vip_rules'],
    [/^paid( so far)?$/, 'Payments recorded against the month.', 'Sum of the payments entered on each creator’s Payments tab', 'ops.vip_payment'],
    [/left to pay/, 'What is still owed for the month.', 'Payout minus the payments recorded', 'ops.vip_payment'],
    [/payout|to pay|paid/, 'What is paid for the month.', 'Due, minus amounts on hold', 'ops.vip_contract, ops.vip_decision, leaderboard.activation_leaderboard'],
    [/bound cash/, 'Amount agreed when the creator linked to the agency.', 'Roster value', 'master_pool.creator_deal.bound_cash'],
    [/salary/, 'Monthly amount agreed with the creator.', 'Roster value', 'master_pool.creator_deal.salary'],
    [/prize/, 'What a leaderboard winner gets.', 'Set in the program rule; fixed when the period is frozen', 'leaderboard.activation_leaderboard.prize_amount'],
    [/winners?/, 'Creators inside the prize slots of a program period.', 'Winner flag of the frozen period', 'leaderboard.activation_leaderboard.is_winner'],
    [/frozen/, 'A period is frozen once it ends: its standings no longer change.', 'Frozen flag of the period', 'leaderboard.activation_periods.is_frozen'],
    [/\brank\b|#/, 'Position in the program period.', 'By the program’s ranking rule', 'leaderboard.activation_leaderboard.rank_no'],
    [/result|met every target|\bmet\b/, 'Did the creator meet every target in the SPK this month?', 'Met = every check passes. No target = the SPK sets none', 'ops.vip_contract, ops.creator_month'],
    [/\bqc\b|quality score|reviewed|very good|\bpoor\b/, 'Content quality review of posts.', 'Reviewer score per post: hook, USP, product, call to action, engaging, quality', 'qc.posts'],
    [/creators in the pool/, 'Creators linked to the agency now.', 'Roster link status = Linked, after the filters at the top', 'master_pool.creator_management.link_status'],
    [/^previous$/, 'The same number in the comparison period.', 'The period picked under Compare with', 'Worked out in the page'],
    [/^now$/, 'The number in the dates picked.', 'Sum over the dates picked', 'Worked out in the page'],
    [/^change$|^move$/, 'Now against the comparison period.', 'Now ÷ previous, minus 1', 'Worked out in the page'],
    [/^vs /, 'Change against the period or value named.', 'Now ÷ that value, minus 1', 'Worked out in the page'],
    [/^w\d/, 'One week of the month: W1 = day 1 to 7, W2 = 8 to 14, W3 = 15 to 21, W4 = 22 to 28, W5 = the rest.', 'Sum inside the week', 'Worked out in the page'],
    [/month to date|^so far$/, 'From day 1 of the month to the last day of data.', 'Sum over those days', 'Worked out in the page'],
    [/^share$/, 'Part of the total.', 'Row ÷ total', 'Worked out in the page'],
    [/\btotal$/, 'The sum of the rows or columns shown.', 'Sum', 'Worked out in the page']
  ];
  var tip = document.createElement('div'), cur = null, timer = 0;
  tip.className = 'mtip'; tip.hidden = true; tip.setAttribute('role', 'tooltip'); tip.id = 'mtip';
  function ready() { if (!tip.parentNode && document.body) document.body.appendChild(tip); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  // where a metric name can sit: table heads, KPI cards and tiles (their name is the .l or .lab line), metric pickers, bar and row labels
  var SEL = '[data-m], th, .kpi, .sx-kpi, .dv-t, .dv-g, .lab, .sum > span, .l, .nm, .ms-l, .ms-h, .mg-h, .sx-pills > button, .wf-x > span, .sg-t > span';
  // the label an element stands for: its own data-m, a card's label line, or its text
  function labelOf(el) {
    if (el.dataset.m) return el.dataset.m;
    var l = el.querySelector('.l, .lab') || el;
    return (l.textContent || '').replace(/[↑↓▲▼]/g, '').replace(/\s+/g, ' ').trim();
  }
  function find(node) {
    var el = node && node.closest && node.closest(SEL);
    if (!el || el.closest('.mtip')) return null;
    var label = labelOf(el); if (!label || label.length > 80) return null;
    var k = label.toLowerCase(), note = el.getAttribute('data-note') || el.getAttribute('title') || '';
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(k)) return {el: el, label: label, r: RULES[i], note: note};
    return note ? {el: el, label: label, r: null, note: note} : null;
  }
  function show(t) {
    ready();
    // a tap or click can redraw the page before this runs: point at the same name in the new page
    if (!t.el.isConnected) t.el = [].find.call(document.querySelectorAll(SEL), function (e) { return labelOf(e) === t.label; }) || t.el;
    if (!t.el.isConnected) return;
    cur = t.el;
    // the browser's own title bubble would repeat the note: keep it in the pop-up only
    if (t.el.hasAttribute('title')) { t.el.setAttribute('data-note', t.el.getAttribute('title')); t.el.removeAttribute('title'); }
    tip.innerHTML = '<b>' + esc(t.label) + '</b>' + (t.r ? '<p>' + esc(t.r[1]) + '</p><dl><dt>Counted</dt><dd>' + esc(t.r[2]) + '</dd><dt>Source</dt><dd>' + esc(t.r[3]) + '</dd></dl>' : '') +
      (t.note && (!t.r || t.note !== t.r[1]) ? '<p class="n">' + esc(t.note) + '</p>' : '');
    tip.hidden = false; t.el.setAttribute('aria-describedby', 'mtip');
    var r = t.el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    var x = Math.max(8, Math.min(r.left, vw - w - 8)), y = r.bottom + 8;
    if (y + h > vh - 8) y = Math.max(8, r.top - h - 8);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hide() { clearTimeout(timer); if (cur) cur.removeAttribute('aria-describedby'); cur = null; tip.hidden = true; }
  var touch = matchMedia('(hover: none)').matches;
  if (!touch) {
    document.addEventListener('mouseover', function (e) {
      var t = find(e.target);
      if (!t) { var n = e.target.closest && e.target.closest('th, .sum > span'); if (n) n.style.cursor = 'auto'; if (cur && !(e.target.closest && e.target.closest('.mtip'))) hide(); return; }
      if (t.el === cur) return;
      clearTimeout(timer); timer = setTimeout(function () { show(t); }, 280);
    });
    document.addEventListener('mouseleave', hide);
  }
  // keyboard: the pop-up follows the focus. Not on a phone, where the tap below would close what the focus just opened
  if (!touch) document.addEventListener('focusin', function (e) { var t = find(e.target); if (t) show(t); else hide(); });
  // phone: a tap on the name opens it, a second tap or a tap anywhere else closes it
  document.addEventListener('click', function (e) {
    if (!touch) { hide(); return; }
    var t = find(e.target), same = t && cur && !tip.hidden && (t.el === cur || labelOf(cur) === t.label);
    if (t && !same) show(t); else hide();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  addEventListener('scroll', hide, true); addEventListener('resize', hide);
  window.OPS_TIP_RULES = RULES; // the self-check below and the Data map read it
})();
