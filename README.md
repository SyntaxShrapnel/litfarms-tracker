# LitFarms Product Tracker

![LitFarms Product Tracker interface](screenshots/flower-desktop.png)

A dynamic, real-time product listing web application for LitFarms THC Compliant flower and official LIT merchandise. This application provides a modern, responsive interface for viewing and monitoring product availability with advanced filtering, certificate of analysis (COA) data, and notification capabilities.

This is an independent, unofficial project and is not affiliated with, endorsed by, or sponsored by LitFarms. It is based on the original [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) project; see [Credits](#credits).

**Live site:** [syntaxshrapnel.github.io/litfarms-tracker](https://syntaxshrapnel.github.io/litfarms-tracker/) — `index.html` is the Flower page and `merch.html` is the Merchandise page.

- **Flower page** (`index.html`): THC Compliant flower only, filtered from `https://litfarms.com/products.json`. Page title: `LitFarms | Unofficial Product Tracker`.
- **Merchandise page** (`merch.html`): Official LIT apparel and accessories from `https://litfarms.com/collections/lit-merchandise/products.json`. Page title: `LitFarms | Unofficial Product Tracker — Merchandise`.
- Both pages share the same tiled top bar, the **Lit Farms** logo with a white **Product Tracker** tag, the **Next Check in** timer, the settings and cart buttons, the floating cart, and the footer
- Filters and other settings save as you change them and stay after a page refresh; Appearance choices apply when you click **Save Settings**. Only the search boxes clear on refresh

## Features

### Product Display
- Live product data from LitFarms, cached locally for fast loads
- THC Compliant flower products only; non-flower products are excluded even if they carry the tag
- Responsive grid layout
- Tiled top bar: the very top bar (logo, Flower and Merchandise buttons, timer, settings and cart icons) uses the same tiled monogram background as the footer and the Group Tiers headers, with a slow drift
- Product cards with dynamic images and a type label: Indica, Hybrid, Sativa, or Unknown Type, color coded with LitFarms' strain colors (Hybrid green `#a8e600`, Indica lavender `#d7c8ff`, Sativa orange `#ff8a00`)
- Tier tabs (Essential, Preferred, Supreme, and 28G Smalls) on every product that list only the tiers that are available, even when there is just one. Tabs wrap to a second line on narrow cards so every tier name stays readable. Tabs and cart tier badges use the LitFarms tier colors: Preferred blue `#0057ff`, Supreme red `#ed1c24`, 28G Smalls indigo `#5865f2`, and Essential gray `#bdbdbd`
- 28G Smalls tier, on by default: 28G Smalls variants sit in their own 28G Smalls tier (with the LitFarms "Big value" tagline) instead of being grouped under Essential, Preferred, or Supreme. Turn **28G Smalls as a Tier** off in the **View Options** dropdown to put them back in their base tiers. Cart tier badges follow the same choice. Price History, Stock History, targets, and per-size alerts follow the variant's base tier, so 28G Smalls under Essential, Preferred, and Supreme each keep their own history
- Weight choices (28G, 28G Smalls, 3.5G) with live price, image, and stock updates
- Detailed pricing by tier and weight
- Stock status indicators with "In Stock" and "Out of Stock" states
- Add to Cart functionality for in-stock items
- Floating cart in the bottom-right corner: on wide screens (941 px and wider) it shows a small cart summary with the item count, up to three items, and the total; on tablets and phones (940 px and narrower) it becomes a round cart icon. Both open the cart popup. When you add an item, a small copy of the product flies from the Add to Cart button to the cart, then the cart bumps, the count pops, and a ring pulses out
- Refresh countdown in the header. The timer shows the colored dot and the time; hovering over it slides the **Next Check in** label in on the left of the time, and the label slides out when the pointer leaves. Both pages share one countdown, so it keeps running when you switch pages
- Footer that always reaches the end of the page, even when the product list is short, with a **Back to top** button and an independence disclaimer

### Product Popup and COA
- Product popup styled like the cart popup. The product image sits on the left with its strain type badge. On the right are the tier tabs, the weight choices, and the price and stock row
- Price and stock row: the price is the largest text in that area, with the **In Stock** or **Out of Stock** label and dot to its right. The label is green for in-stock items and red for out-of-stock items. On screens 420 px wide and narrower the price scales down a little so the stock label stays on the same line down to 360 px wide; on narrower screens the stock label wraps below the price
- Tier tabs and weight choices: the tier tabs list only the tiers that are available for the product under the current filters (for example, **In Stock Only** hides out-of-stock tiers and weights). Under them, two or more weights are buttons, a single weight shows as a plain label (for example 28G under Essential), and no weight label is shown when 28G Smalls is the active tier because the tab already gives the weight. Each choice updates the price, stock state, image, and price per gram at once. Price History and Stock History follow the selected variant: a 28g (Smalls) variant keeps its base tier, so Supreme 28g (Smalls) has its own history, separate from Essential and Preferred 28g (Smalls). The popup keeps the exact 28G Smalls base-tier variant that the card picked, and switching from 28G Smalls to a base tier keeps the 28g weight when that tier lists it (for example Supreme 28G instead of 3.5G)
- Flower popup tabs: the right side of the flower popup has a tab bar with **Description**, **COA**, **Price History**, **Stock History**, and **Ntfy Settings**. The popup opens on the last tab you used during the visit; a page reload starts again on **Description**. Click a tab, or use the Left and Right arrow keys, **Home**, and **End** while a tab has focus, to switch tabs
- Description tab: the description text sits above a **Details** heading and a **Details** grid that lists only the facts that are not shown elsewhere: total cannabinoids from the COA and price per gram. Strain type, tier, weight, and stock state each appear once, on the image badge, the active tier tab, the weight choices, and the stock label beside the price
- COA tab: the **Cannabinoid Profile** panel shows the values read from the linked COA PDF: the tested cannabinoids as a ranked bar chart (highest at the top), all 11 tested cannabinoids (CBC, CBD, CBDA, CBDV, CBG, CBGA, CBN, Δ8-THC, Δ9-THC, THCA, THCV) with values reported as ND (not detected) at the bottom as 0%, and the lab name, detected count, and batch number at the top (for example `Badger Labs · 3/11 detected · Batch DEC1526A-POT`). The **View actual COA PDF** link sits on the right of the heading and opens the PDF in Google's PDF viewer (`docs.google.com/viewer`). A product with no COA link shows **No COA is linked for this product.**
- Price History tab: the **30D**, **90D**, and **1Y** range buttons (90D by default) and the time the history file last changed sit above a size label for the selected tier and weight (for example **Supreme 28G**) and a smooth price line chart. The chart has a soft fill under the line, a dashed target line when a target is set, and a hover guide with the date and price. Below the chart are three cards: **Low**, **High**, and **Last** (with the date of each extreme and **Latest** for the last price), then a target row that shows the target or offers a link to **Ntfy Settings**. If no history file exists yet, the panel says so; if the file cannot be loaded, it shows **Price history is unavailable right now.** with a **Try again** button
- Stock History tab: the same range buttons (shared with the Price History tab) sit above the same size label and a smooth stock chart with a line at 100% when the size is in stock and 0% when it is out of stock, red bands for out-of-stock periods, and a dot for each stock change. Hover over the chart to see the date and stock state. Below the chart are three cards: **Now** (current state and the date it started), **Out of stock** (share of tracked time out of stock), and **Stock changes** (count in the range), then a legend and a **Recent stock activity** list of up to four changes
- Ntfy Settings tab: **Target price** shows the selected size, its current price and stock state, and a status pill (**Off**, **Armed**, or **Alert sent**). Enter a price and click **Set Target** (**Update Target** after the first save) or **Clear**. **Alerts for this size** has a **Back-in-stock alert** switch and a **Price drop alert** switch. **Ntfy channels** shows whether App and Email notifications are set up, notes that alerts send while the page is open, and has an **Open Ntfy Settings** button that closes the popup and opens Settings on Notifications → Ntfy
- Target price alerts: a target set in the Ntfy Settings tab stays in this browser only and never goes to GitHub. When app or email notifications are set up in Settings, an in-stock price at or below the target sends one alert through Ntfy while the flower page is open, and the status pill changes to **Alert sent**. Saving the same target again does not send the alert again. The alert arms again when the price rises above the target or when you set a new target. A note under the form tells you when notifications are not set up yet
- Back-in-stock and price drop alerts: turn on **Back-in-stock alert** or **Price drop alert** for the selected size in the Ntfy Settings tab. Turning a switch on saves the current stock state and price as the starting point, so only later changes send an alert. A back-in-stock alert sends when an out-of-stock size returns; a price drop alert sends when the price goes below the last saved price. Each change sends one alert, and the switches stay in this browser only, never on GitHub
- Footer: the **Add to Cart** button adds the selected variant to the local cart, with a note that checkout finishes on litfarms.com. For an out-of-stock item the button is disabled
- Popup bars: on screens 821 px and wider, the top bar slides up out of view above the dark overlay when a popup opens and slides back down when it closes. The filter bar does the same on screens 941 px and wider, where it is pinned to the top. With the Left Sidebar and Right Sidebar filter bar locations, the side rail slides out of view instead. On narrower screens the bars are not pinned to the top, so they stay in place. The page behind an open popup does not scroll
- Clicking a product thumbnail opens the same popup; clicking the image inside the popup opens the lightbox
- On desktop, the product image stays centered vertically on the left while the popup content scrolls
- The **View on LitFarms** link in the popup header, next to the close button, opens the product page for the selected variant in a new tab
- If a COA cannot be read, the popup shows an "Unavailable" state with a **Try again** button

### Group Tiers
- Group Tiers view, on by default, that separates products into 28G Smalls, Essential, Preferred, and Supreme accordion panels with product counts. 28G Smalls is the first panel
- **Group Tiers** sits in the **View Options** dropdown at the end of the filter bar. Turn it off there to see the flat product grid
- Each panel header uses LitFarms-style seamless tiled monogram artwork (`assets/litfarms-monogram-tile.png`, a repeating quatrefoil lattice with L, I, and T monograms and a slow diagonal drift) at a darker strength than the top bar and footer, so the top bar and footer stand out more. A colored left bar marks the tier
- The Supreme panel header uses the tile artwork in Supreme red (`#ed1c24`) over a red-tinted header, so the tiles match the Supreme tier group
- The tier name sits in large italic display type on the left with its tagline below it (Everyday quality, Elevated selection, Top shelf, Big value). The product count and circular arrow button sit on the right. All text and buttons in each header are centered vertically
- The products of each tier sit inside the same panel below its header
- Click a panel header to open or close it: the products slide down quickly when the panel opens and slide up and fade out when it closes (about 0.2 seconds). The arrow turns at the same time
- Open and closed panels are saved in local storage, so they stay the same after a refresh
- While a search is active, closed panels open so every matching product is visible. The saved open or closed choice comes back when the search is cleared
- Combines with search, tier, strain type, weight, in-stock, and On Sale filters
- Price sorts order products inside each section (lowest first or highest first) and also order the sections by price: High to Low puts the highest priced tier first, and Low to High puts the lowest priced tier first. Name and date sorts keep the section order (28G Smalls, Essential, Preferred, Supreme)

### Advanced Filtering
- Filter bar order: search, tier, strain type, weight, sort, **View Options**
- Search products by name; the search box clears on a page refresh
- Filter by tier (Essential, Preferred, Supreme, 28G Smalls), strain type (Sativa, Indica, Hybrid, Unknown Type), and weight (28G, 28G Smalls, 3.5G) with multi-select dropdowns, so several values can be combined
- When **28G Smalls as a Tier** is on, the tier filter also treats 28G Smalls as its own tier, so Tier = Essential leaves out 28G Smalls variants. Use Tier = 28G Smalls, or Weight = 28G Smalls with All Tiers, to see them
- Sort by:
  - Name (A-Z, Z-A)
  - Date (Newest, Oldest)
  - Price (Low to High, High to Low)
- Price sorts pick the variant that puts each product in the right place: the cheapest price for Low to High and the most expensive price for High to Low, across every tier and weight that passes the current filters. The product card switches its tier and weight to that variant, so the listed order always matches the prices on screen, also with Group Tiers off. When a product has an in-stock variant, the sort and the card use in-stock variants only
- **View Options** dropdown with four switches: **Group Tiers** (on by default), **In Stock Only** (on by default), **On Sale Only** (off by default), and **28G Smalls as a Tier** (on by default). You can flip several switches in one visit. The trigger lights up when any switch differs from the default view
- Dropdown text is centered vertically in every dropdown box
- Left and Right arrow keys work on all single-choice dropdowns (sort and product options). With the dropdown closed they pick the previous or next value right away; with the menu open they move the highlight. Multi-select dropdowns (tier, strain type, weight) ignore Left and Right and use Up and Down to move and Enter or Space to choose. The View Options menu uses Up and Down to move, Enter or Space to switch an option, and Escape to close
- Classic filter bar location: an always-visible filter bar that stretches to the screen edges and keeps every control in one row whenever it fits. In the Left Sidebar and Right Sidebar locations (941 px and wider), the same controls stack in a fixed side rail:
  - Wide screens (1001 px and up): search, the four filter dropdowns, and **View Options** sit in one row, and the search box takes the leftover width. The back-to-top button holds a slot at the right end
  - 821 to 1000 px: search sits on its own row, and the four filter dropdowns and **View Options** share the next row. The back-to-top button sits at the right end down to 941 px; below that the bar scrolls away and the button floats at the bottom right next to the floating cart icon
  - Small screens (820 px and narrower): search on its own row, the four filter dropdowns in two rows of two, then **View Options** across the full width below them
- Back to top button on the filter bar. It animates in after you scroll past two rows of products and animates out when you return to the top. With the Left Sidebar or Right Sidebar filter bar location, it appears at the bottom of the side rail. On screens where the filter bar scrolls away (940 px and narrower), the button floats at the bottom right of the screen next to the floating cart icon while it is shown
- Saved filters from older versions switch Group Tiers and 28G Smalls as a Tier on, then keep your own choices
- Direct add-to-cart with a local cart and checkout on litfarms.com

### Merchandise Page
- Category tabs for Shop All, Tees, Hoodies, Outerwear, Headwear, and Accessories
- Search, sorting, product options (color, size, style), variant-aware pricing, images, and stock
- Product popup with the image, name, option selectors, price and stock row, **Description** label, and, when the product has a fixed option, a **Details** grid that lists fixed options only (for example Size: One size). Option selectors and the stock label are not repeated in Details
- The popup footer has the **Add to Cart** button, and the popup header has a **View on LitFarms** link next to the close button
- The same top bar as the flower page: the **Next Check in** timer checks the merchandise list on the shared schedule, and the settings gear opens the same Settings panel (appearance, performance mode, Force Refresh Products, and notifications). There is no separate performance button on this page
- Theme-matched dropdowns for sorting and product options. Left and Right arrow keys change the selected value
- Category and sort order stay selected
- Shared cart with checkout on litfarms.com
- The same footer, with the **Back to top** button and disclaimer

### Notification System
- Product monitoring on a shared hourly GitHub schedule; GitHub can start scheduled runs late or skip them, so checks are best-effort
- Synced refresh countdown for every visitor on both pages, based on the UTC refresh times in the product history file
- Ntfy-only smart filtering (Flower Filters and Specific Products affect Ntfy app and email alerts only, never the in-browser panel):
  - Multi-select tier filtering (Essential, Preferred, Supreme, 28G Smalls). A 28G Smalls variant matches both the 28G Smalls tier and its base tier
  - Multi-select weight filtering (28G, 28G Smalls, 3.5G)
  - Specific product tracking
- Notification types:
  - New products
  - Stock changes (including price updates)
  - Product removals
  - New variant additions
- Separate Ntfy alert types, each with its own New Products, Stock & Price Changes, and Removed Products switches: **Ntfy App** and **Ntfy Email**
- In-browser alerts: a panel at the bottom-left corner of both pages, with its own New Products, Stock & Price Changes, and Removed Products switches and a **Clean read mode** override
- Ntfy channels turn on dynamically from setup, with no separate method switches: adding an Ntfy topic turns **Ntfy App** alerts on, and adding an email address turns **Ntfy Email** alerts on. Remove the topic or address to turn that channel off. Each channel has its own test button (**Test App Alert** in Ntfy App, **Test Email Alert** in Ntfy Email)
- In-browser notification panel:
  - Turn **Show in-browser notifications** on or off in **Settings → Notifications → In-Browser**. It is on by default, and turning it off also clears any visible notifications
  - **Clean read mode** is on by default. It overrides the in-browser New Products, Stock & Price Changes, and Removed Products switches and shows every change (in-browser alerts always include new products, stock and price changes, and removals while it is on). Turn Clean read mode off to use the three event switches instead
  - On page load, the panel lists the unseen changes from the GitHub product history file since your last visit, even when the saved products are still fresh. When an hour or more has passed since your last visit to that page, the panel always shows a notice: the changes since your last visit, **No changes since your last visit**, or **Check failed** when GitHub cannot be reached. **No changes** notices are about the GitHub product history file and show when that file last changed, because GitHub can delay or skip scheduled checks. When the saved products are from before the last shared refresh time, the page also fetches fresh data
  - When the refresh timer reaches 0:00, the panel shows the changes from the GitHub product history file, or **No changes** when the history file has no new changes, or **Check failed** when LitFarms or GitHub cannot be reached
  - Summary line: `2 added · 3 changed · 1 removed` (only the parts that changed are listed)
  - Clean read mode shows **Added**, **Changed**, and **Removed** sections. Each changed size has a short tag (**New size**, **New option**, **Back in stock**, **Sold out**, **Price drop**, or **Price up**) and one plain sentence, for example: "Back in stock: 28G is back in stock. Price is $99.99." or "Price drop: 28G went from $119.99 → $99.99 Save $20.00." Flower changes use the tier and weight; a 28g (Smalls) variant uses its base tier (for example `Supreme 28G SMALLS`). Merchandise changes use the option name (for example a color or size)
  - In **Added**, a new flower product lists only the sizes that are in stock. A new product with no stock shows **All sizes are out of stock.** Out-of-stock sizes and options show only under **Changed**, when they just went out of stock compared with the last check
  - With Clean read mode off, the panel shows **New products** with each size and price, **Stock & price changes** grouped as New sizes/New options, Back in stock, Out of stock, and Price changes, and **Removed products**. Every change is listed in full; nothing is shortened with a "+N more" line
  - The panel shows the full list from the top down: its top and bottom edges never cut off a notice, and a tall notice keeps its header in view at the top of the panel. Scroll inside the panel with the mouse wheel or a finger drag to read the rest of a tall notice. Expanding a folded notice scrolls it into view
  - Notifications stay until you close them with the X button. When a new notification arrives, older product updates fold into a short header; click the header or its arrow to open the update again. A visible **No changes**, **No changes since your last visit**, or **Check failed** notice is removed when the next notification arrives. The open stack is kept in the tab, so it stays visible after a reload or a switch between Flower and Merchandise until each notice is closed with X
  - On phones and small tablets (940 px and narrower), the panel is a small menu. A round bell button in the bottom-left corner holds the notice count and opens the menu above it with the same pop-up animation as the cart. When a new notice arrives while the menu is closed, the bell bumps, the count pops, and a ring pulses out. Tap outside the menu, press Escape, or tap the bell again to close it. On wide screens the panel stays in the bottom-left corner as before
- Target price alerts (flower only, browser only): a target set in the **Ntfy Settings** tab of a flower popup is saved in this browser's local storage (`litFarmsPriceTargetsV1`), never on GitHub. When fresh flower data shows an in-stock size at or below its target, the page sends one alert through your Ntfy app or email settings and shows a toast. The alert arms again when the price rises above the target or when you set a new target. Alerts run only while the flower page is open
- Per-size alerts (flower only, browser only): the **Back-in-stock alert** and **Price drop alert** switches in the **Ntfy Settings** tab are saved in this browser's local storage (`litFarmsNtfyWatchesV1`), never on GitHub. Turning a switch on saves the current stock state and price for that size, so only later changes alert. The page checks for changes with fresh flower data while the flower page is open and sends one alert through your Ntfy app or email settings for each change
- Granular Ntfy notification settings (Settings → Notifications → Ntfy):
  - **Ntfy App** and **Ntfy Email** tabs: topic (with **Generate**) or email address, status line, test button, and the three event switches. The **Advanced server** fold-out in the **Ntfy App** tab sets a self-hosted Ntfy server for both channels
  - **Flower Filters** tab: select specific products to monitor, filter by product tiers, and filter by product weights; these apply only to Ntfy alerts
  - **Specific Products** tab: search and check exact products to track for Ntfy alerts

### Interface and Settings
- **Settings tabs**: General, Appearance, Notifications, and Help. Other settings save as you go. Appearance choices stay in a draft until you click **Save Settings**, which applies them and closes the panel. Closing Settings without saving keeps the current page colors and layout
- **Settings window**: a larger panel (up to 960 px wide and 820 px tall), with two columns on the Appearance tab: the live preview stays pinned in view on the left while the appearance controls scroll on the right
- **General** tab: **Force Refresh Products**, **Performance Mode**, and **Reset All Settings** (click twice to confirm; the cart and saved product data stay)
- **Appearance** tab: a live preview of the page plus all appearance controls. The preview mimics the selected Filter Bar Location, Theme, and Colors (top bar and filter bar, left or right sidebar, cards, tier header, and cart) using the draft choices only, so the page itself does not change until **Save Settings**
  - **Colors**: 20 color presets as a swatch grid with Dark, White, and Light groups and a check mark on the current color. Colors changes only the colors. Dark colors: Classic Red (default), Classic Blue, Classic Green, Classic Violet, Deep Navy, Ultraviolet, Amber Glow, Rose Noir, Ocean Deep, Sunset, and Black Gold. White colors: White · Red, White · Blue, White · Green, and White · Violet. Light colors: Frost, Warm Sand, Cool Mint, Soft Blush, and Mono White. The dark colors use tinted dark surfaces with a matching accent. The white and light colors turn the page, cards, filters, popups, settings, cart, and notifications light; the tiled top bar, footer, and tier headers stay dark. The tier group accent line on the left always keeps its tier color in every preset. The preset list and the swatch colors live in `appearance.js`
  - **Theme**: Classic (default), Modern, Flat, and Neon as description cards. Theme changes the overall look, not the colors, so it works with every Colors preset. Classic keeps the current design. Modern uses clean sans titles, rounded cards, and pill controls. Flat uses a solid dark top bar and footer, tier-colored tier headers with the tiled LIT monogram, square corners, and no shadows. Neon adds a stronger accent glow. Settings from before this option keep the style of their old preset (for example, Flat White starts as Mono White with the Flat theme)
  - **Filter Bar Location**: Classic (default top bar and filter bar), Left Sidebar (filters in a fixed left column under the top bar), and Right Sidebar (brand, navigation, countdown, settings, cart button, and filters in a fixed right column), shown as small layout diagrams. The sidebar locations apply from 941 px and wider and switch to the Classic location on phones and small tablets. Every Colors preset and every Theme works with every filter bar location
- **Notifications** tab: one place for all alert settings. A two-part switcher at the top selects **In-Browser** or **Ntfy**, and each option shows an **On** or **Off** state pill
  - **In-Browser** panel: **Show in-browser notifications** switch and **Clean read mode** switch (on by default). While Clean read mode is on, the **Notification Events** switches below it (New Products, Stock & Price Changes, Removed Products) are dimmed and disabled because Clean read mode overrides them
  - **Ntfy** panel: a note that Ntfy alerts go to the phone app or email and that the filters and product picks apply only to Ntfy alerts. Four tabs: **Ntfy App**, **Ntfy Email**, **Flower Filters**, and **Specific Products**
  - **Ntfy App** and **Ntfy Email** tabs: status line (on or off, based on setup), Ntfy topic with **Generate** or email address, event switches (New Products, Stock & Price Changes, Removed Products), a test button (**Test App Alert** or **Test Email Alert**), and a **Setup Guide** button that opens the Help tab. The **Advanced server** fold-out in the **Ntfy App** tab sets a self-hosted Ntfy server for both channels. There are no method switches: a topic turns App alerts on and an email turns Email alerts on
  - **Flower Filters** tab: Tiers and Weights as checkable chips with a check mark when selected and a one-line summary of the current choice (for example, "Alerts cover: Preferred, Supreme."). The chips use theme colors, so the selected state stays clear and readable in every Colors preset and Theme. These filters pick which flower can trigger Ntfy alerts and do not change the products shown on the page or the in-browser panel
  - **Specific Products** tab: search and check exact products. When at least one is checked, Ntfy alerts cover only those products and ignore the tier and weight filters. In-browser notifications are not affected
- **Help** tab: fold-out guides for **How alerts work**, **Ntfy app and email setup**, **In-browser notifications**, **Filters and specific products**, **Troubleshooting**, and **Data and privacy**, with links to the Ntfy apps and the app version
- Subtle UI motion: card spotlight that follows the mouse, tinted card hover borders, a moving light line on the header, light sweep and lift on primary buttons, small lifts on tabs and chips, icon moves, drifting tile backgrounds, the tier panel slide, and the top bar and filter bar slide when a popup opens or closes
- Bouncy brand animation: only the **Lit Farms** words in the logo move. They spring in a short wave when you hover over the logo (Lit lifts, Farms dips) and spring back when the pointer leaves. The **Product Tracker** tag stays still, and its two words are the same white. Farms keeps its red accent through the animation. The bounce is off under reduced-motion and Performance Mode
- **Performance Mode** in Settings turns off hover effects, background motion, smooth scrolling, popup and bar slide transitions, and page transitions on both pages. Functional loading spinners keep spinning
- The countdown uses the same UTC refresh times for every visitor and both pages: GitHub tries the check every hour at :07 UTC (with retry slots at :17 and :27 UTC when no check has succeeded yet), and pages refresh at :39 UTC (saved as `refreshMinutes` in the product history file). GitHub can start scheduled runs late or skip them, so a history check can be late or missed; the page refresh still fetches fresh LitFarms products at each refresh time. At each refresh time the page reads new changes from the product history file. Settings and an open Settings panel stay in sync across open tabs
- Page changes between Flower and Merchandise use a swipe and fade transition in the direction of travel

## Setup

### Basic Usage
1. Serve this folder with any static file server, for example `python3 -m http.server 3000`
2. Open `http://localhost:3000/index.html` for the flower page or `http://localhost:3000/merch.html` for the merchandise page. An internet connection is needed to load products, images, and COA PDFs from LitFarms
3. Use the filters at the top to find specific products
4. Click on a product image to open its popup. On flower products, the popup has **Description**, **COA**, **Price History**, **Stock History**, and **Ntfy Settings** tabs. The **Details** grid sits in the **Description** tab, and the **Cannabinoid Profile** chart and COA PDF link sit in the **COA** tab. In the **Ntfy Settings** tab, enter a target price or turn on a per-size alert to get an alert when that size drops to your price
5. Use the "Add to Cart" button on in-stock items to add them to your cart; checkout finishes on litfarms.com

### GitHub Pages
This folder is ready to publish as a GitHub Pages site. All links and asset paths are relative, so the pages and local assets load from the `/litfarms-tracker/` subfolder. The empty `.nojekyll` file stops GitHub Pages from running Jekyll on the files.

When you change `style.css`, `app.js`, `appearance.js`, `coa.js`, or `assets/litfarms-monogram-tile.png`, also change the `?v=3.13.3` version text on the links and scripts in `index.html` and `merch.html`, and on the tile URL in `style.css`. GitHub Pages caches files for 10 minutes, and the new version text makes browsers load the new files at once.

To publish from a fork or a copy of this repository:
1. Open the repository on GitHub and go to **Settings → Pages**
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**
3. Select branch **main** and folder **/ (root)**, then click **Save**
4. After the first build finishes, open `https://<user>.github.io/<repository>/`. For this repository the address is `https://syntaxshrapnel.github.io/litfarms-tracker/`

### Product History and GitHub Check
- The **Product history** workflow (`.github/workflows/price-history.yml`) checks LitFarms with GitHub only. It needs no outside timer, no personal token, and no third-party service. GitHub Actions is free for public repositories
- The workflow uses the schedule trigger only, so no runner stays on between checks. Each run does one check at most and then exits. The schedule has three slots each hour: :07, :17, and :27 UTC. A scheduled run first lists this workflow's successful runs in the current UTC hour and exits at once when one already exists. If none exists yet, the run reads LitFarms and saves the history file, so the later slots act as retries when an earlier slot has not succeeded yet. A manual run (**Actions → Product history → Run workflow**) and a push that changes the workflow or script always do a check. The `product-history` concurrency group cancels an older run in the group when a new trigger arrives, so a stuck check cannot block the next slot; a canceled check leaves no partial file because the save is one atomic push
- **The hourly check is best-effort, not guaranteed.** GitHub's schedule trigger can start a run late (from minutes to hours) or skip it, and it has skipped whole hours on this repository. When a slot is skipped, no history point or change update is saved for that hour; the next successful check records what changed since the last one. Open pages still refresh at :39 UTC with fresh LitFarms product data. To run a check at once, use **Actions → Product history → Run workflow**
- Open pages refresh once an hour at :39 UTC, after the check and its retry slots have had time to finish. A push to `main` that changes the workflow or the script runs one check at once. To stop the scheduled checks, disable the workflow under **Actions → Product history**. Enable it again to let the schedule, manual runs, and pushes that change the workflow or script start checks
- Each check reads the public LitFarms flower and merchandise product lists and keeps only THC Compliant flower. It saves the result as `product-history.json` on the `lit-tracker-history` branch, not on `main`, so GitHub Pages does not rebuild. That branch holds only `product-history.json`. The job uses the workflow's `GITHUB_TOKEN` (`permissions: contents: write` and `actions: read`) and needs no repository secrets
- The `lit-tracker-history` branch and file appear after the first run. When this workflow reaches `main` by a push or merge, that push starts the first run. On the first run after the upgrade, the workflow reads the old `price-history.json`, writes `product-history.json` with the same chart history and no change updates yet, and removes the old file. You can also open **Actions → Product history** and click **Run workflow** to run a check by hand
- The pages read the file from `https://raw.githubusercontent.com/<owner>/<repository>/lit-tracker-history/product-history.json` (with a cache-busting query so the GitHub raw cache does not serve an older copy) and keep it in memory until the next shared refresh time. On GitHub Pages project sites (`<owner>.github.io/<repository>/`), `<owner>` and `<repository>` come from the page address, so a fork reads its own `lit-tracker-history` branch; for a fork, turn on Actions in the fork so the workflow can create that branch. On custom domains and local copies, the pages read the `SyntaxShrapnel/litfarms-tracker` branch
- The file holds everything the site needs for charts and change notices: `v` (2), `start`, `updated`, `changeId`, `refreshMinutes`, `products` (flower price and stock points), `names` (flower handle titles), `merch` (current merchandise products and options for diffing), and `updates` (the change updates). Each update has `id`, `at`, `kind` (`flower` or `merch`), and `added`, `changed`, and `removed` lists. The lists hold product titles, handles, line keys, option labels, prices in cents, stock states, and old values, so the panel and Ntfy alerts can show every change without comparing products in the browser. Updates stay for 7 days (up to 500). Each browser saves the last change `id` it showed for each page in `litFarmsProductChangeSeenV1`: newer ids are shown once, then marked as seen. A brand-new browser saves the current `changeId` as the starting point, so old changes stay quiet; a browser from before these keys uses its saved product time as the last visit and gets the updates recorded after it. The last visit time for each page is saved in `litFarmsLastVisitV1`; a visit an hour or more after that time always shows a notice on load, even when nothing changed
- The file keeps one price point per day plus one point for each price change, and one stock event each time the stock state changes. Each line gets at most one point per hour: if the job runs again in the same hour, it updates that hour's point instead of adding another. Runs with no changes skip the commit, and a run whose clock is behind the newest saved point changes nothing. Points older than 365 days are removed, with one older anchor point kept so the chart starts at the right price. A full year of history for the current product list is about 1.4 MB
- The file holds public product names, prices, and stock states only. Price targets, per-size alert switches, Ntfy topics, email addresses, and other browser data never go to GitHub. The pages accept only known product handles, line keys, and update fields and check every value before they draw a chart or show a notice
- To try the script on your computer, run `node scripts/price-history.mjs --output product-history.json`. Optional flags: `--history <file>` to continue from an old file (v1 price-history files are converted), `--source <url or file>` and `--merch-source <url or file>` to change the product list sources, and `--now <ISO date>` to set the run time

### Setting Up Notifications

In-browser notifications work with no setup on both pages. Ntfy app and email alerts turn on by setup: there are no separate method switches to enable.

#### Mobile App Notifications
1. Download the Ntfy app:
   - [iOS App Store](https://apps.apple.com/us/app/ntfy/id1625396347)
   - [Google Play Store](https://play.google.com/store/apps/details?id=io.heckel.ntfy)
2. Click the settings gear icon in the top bar of either page
3. Open **Notifications → Ntfy → Ntfy App**. The status line shows that App alerts are off until a topic is set
4. Click **Generate** to make a unique topic name, or enter your own. App alerts turn on as soon as a topic is present
5. In the Ntfy app:
   - Tap "Add subscription"
   - Enter your topic name exactly as shown in the settings
   - Save the subscription
6. Click **Test App Alert** in the Ntfy App tab to check the setup

#### Email Notifications
1. Click the settings gear icon in the top bar of either page
2. Open **Notifications → Ntfy → Ntfy Email**. The status line shows that Email alerts are off until an email address is set
3. Enter your email address. Email alerts turn on as soon as an address is present
4. Click **Test Email Alert** to check the setup

### Customizing Notifications
1. Open settings (gear icon) and select the **Notifications** tab
2. For **In-Browser** alerts, open the **In-Browser** panel. **Clean read mode** is on by default and overrides the event switches with plain **Added**, **Changed**, and **Removed** sections. Turn Clean read mode off to pick **New Products**, **Stock & Price Changes**, and **Removed Products** yourself
3. For **Ntfy** alerts, open the **Ntfy** panel and choose **Ntfy App** or **Ntfy Email**. Each channel has its own **New Products**, **Stock & Price Changes**, and **Removed Products** switches
4. In the **Flower Filters** tab, select desired tiers (All Tiers, Essential, Preferred, Supreme, or 28G Smalls) and weights (All Weights, 28G, 28G Smalls, or 3.5G). These filters and the product picks below apply only to Ntfy alerts
5. In the **Specific Products** tab, optionally select specific products to track:
   - Use the search box to find products
   - Check/uncheck products to monitor
   - Use "Deselect All" to clear selections

### Performance Mode
1. Open Settings with the gear icon in the top bar of either page
2. On the **General** tab, turn **Performance Mode** on or off in the **Performance** section. The setting applies to both pages

## Technical Details

- Pure HTML, CSS, and JavaScript implementation
- No build step or framework
- Fonts: Barlow Condensed and Inter from Google Fonts
- Products and merchandise data come from Shopify public product JSON endpoints (`litfarms.com/products.json` and `litfarms.com/collections/lit-merchandise/products.json`). Pages refresh at the shared UTC refresh time (:39 every hour) and save the fetch time with the cached data. A saved copy older than the last refresh time is refreshed on page load
- Product history: `scripts/price-history.mjs` (Node, no dependencies) runs in the scheduled GitHub Actions workflow and writes `product-history.json` to the `lit-tracker-history` branch. The format is `{v: 2, start, updated, changeId, refreshMinutes, products: {handle: {"Tier|weight": {p: [[hour, priceCents], ...], s: [[hour, 1|0], ...]}}}, names: {handle: title}, merch: {handle: {title, variants: {id: {label, priceCents, available}}}}, updates: [{id, at, kind, added, changed, removed}]}`, where `hour` counts hours from `start`. `changeId` is the id of the newest update. Line keys use the variant's own tier and weight, including the base tier for 28g (Smalls) variants (for example `Supreme|28g (Smalls)`); older `28G Smalls|28g (Smalls)` lines move to the base tier they tracked on the next check (the base tier in the newest saved change update, or the first 28g (Smalls) variant when no update records it). The script keeps the same tier and weight rules as the page, adds at most one price point per hour, removes points older than 365 days (with one older anchor point kept), keeps updates for 7 days, and writes the same bytes when nothing changed. The pages validate the file (known handles, line keys, and update fields, integer values, size and count caps) and keep it in memory until the next shared refresh time
- `coa.js` fetches the linked COA PDF when a product popup opens, extracts the tested cannabinoid values and the lab name in the browser (from the PDF letterhead, legal text, or form fields), and caches the parsed result in local storage. COA links are opened through `https://docs.google.com/viewer?url=<encoded PDF URL>&embedded=true`
- Tile artwork: `assets/litfarms-monogram-tile.png` (747×750, transparent) is a seamless 3×3 lattice of quatrefoil cells with the L, I, and T monograms. It is used for the top bar (header), the Group Tiers headers, and the footer background, shown at 300×300 px. The drift layer overhangs the element by 320 px and shifts by exactly one tile width and height per loop, so the pattern tiles without seams and the loop restart is invisible. The loop takes 38 seconds on the top bar, 30 seconds on the Group Tiers headers, and 46 seconds on the footer
- Group Tiers and 28G Smalls as a Tier are on by default. The flower filter state (including both choices), merchandise category and sort, settings, the last seen change ids, the last visit times, and open or closed Group Tiers panels are stored in local storage (`litFarmsSettingsV2`, `litFarmsFilterStateV2`, `litFarmsMerchFiltersV1`, `litFarmsProductChangeSeenV1`, `litFarmsLastVisitV1`, `litFarmsCollapsedTiersV1`, `virtualCart`, `litFarmsPriceTargetsV1`, `litFarmsNtfyWatchesV1`) along with cached product and COA data. `litFarmsLastVisitV1` holds the last visit time for the Flower page and the Merchandise page, so a visit an hour or more after the saved time shows a visit notice on load. `litFarmsPriceTargetsV1` holds the flower price targets, each with its handle, tier, weight, target in cents, and whether the alert is armed. `litFarmsNtfyWatchesV1` holds the per-size back-in-stock and price drop switches, each with its handle, tier, weight, the saved stock state, and the saved price. The search boxes (flower, merchandise, and the product list search inside Settings → Notifications → Ntfy → Specific Products) are not stored. The visible in-browser notification stack is stored in session storage (`litFarmsBrowserNotificationsV1`), so it stays visible across reloads and page switches in the same tab until each notice is closed with X
- Custom dropdowns replace the native select popups: the open menu is placed before the active option is highlighted, so opening a dropdown never scrolls the page. Left and Right arrow keys change the value of single-choice dropdowns, even while they are closed
- Product monitoring on a shared GitHub schedule (best-effort) with synced refresh times
- Virtual cart system with checkout at `https://litfarms.com/cart/<variantId>:<quantity>,...`
- Responsive design for all screen sizes

## Browser Compatibility

The application is compatible with all modern browsers:
- Chrome
- Firefox
- Safari
- Edge
- Mobile browsers

## Privacy

- No user data is collected
- All settings, filters, cart items, last visit times, and cached data are stored locally in your browser
- Price targets and per-size alert switches stay in your browser too. The `lit-tracker-history` branch on GitHub holds only public LitFarms product names, prices, stock states, and change history; it has no Ntfy topic, email address, target, alert switch, or other browser data
- Notifications are sent through encrypted channels
- Email addresses are only used for notifications
- This is an independent, unofficial project and is not affiliated with, endorsed by, or sponsored by LitFarms

## Screenshots

When a UI design change is pushed, retake the affected screenshots in this section and replace the files in `screenshots/` in the same push. Update the alt text to match, and remove any out-of-date note below once its screenshot is replaced.

### Flower Page
![Default flower page with Group Tiers on, the 28G Smalls panel first, the tiled top bar, the compact timer, the one-row filter bar with View Options, the darker tier panels, and the floating cart](screenshots/flower-desktop.png)

![Flower page in grid view, with Group Tiers turned off in View Options](screenshots/flower-grid.png)

![Group Tiers view with the Essential panel collapsed and the Preferred products inside the Preferred panel](screenshots/flower-grouped-collapsed.png)

![Open strain type dropdown with Sativa and Hybrid selected and centered dropdown text](screenshots/flower-dropdown.png)

### Product Popup and COA
> Note: The popup screenshots in this section were taken before the flower popup tab update. The flower popup now opens with Description, COA, Price History, Stock History, and Ntfy Settings tabs, and the Details grid sits in the Description tab.

![Banana Cream Pie popup with the 28G Smalls tier tab, price and In Stock row, Description label, Details grid with total cannabinoids and price per gram, View on LitFarms header link, Cannabinoid Profile label above the chart panel, COA PDF link, and centered image](screenshots/flower-details.png)

![Popup scrolled down with the product image still centered on the left](screenshots/flower-popup-mid.png)

![Bear Force One popup with Essential, Preferred, Supreme, and 28G Smalls tier tabs, 28G and 3.5G weight choices (shown with In Stock Only off), the View on LitFarms link, and the cannabinoid chart](screenshots/flower-popup-tiers.png)

![Footer at the end of the page with the tiled monogram background, Back to top button, and the independence disclaimer](screenshots/flower-footer.png)

### Mobile
> Note: The flower popup screenshot here was taken before the flower popup tab update.

![Default flower page on mobile with the tiled top bar, stacked filter bar, 28G Smalls first, and the round cart button](screenshots/flower-mobile.png)

![Mobile filter bar with the strain type dropdown open](screenshots/flower-mobile-filters.png)

![Group Tiers panels on mobile with the Essential panel collapsed and the Preferred panel open](screenshots/flower-mobile-grouped.png)

![Product popup on mobile with the compact thumbnail, 28G Smalls tier tab, price and In Stock row, Description label, Details grid, and Cannabinoid Profile panel](screenshots/flower-mobile-popup.png)

![Cart popup on mobile with the 28G Smalls tier badge](screenshots/flower-mobile-cart.png)

### Merchandise Page
![Merchandise page with the same timer and settings gear in the top bar and the filter bar](screenshots/merch-desktop.png)

![Merchandise product popup with the option selector, price and In Stock row, Description label, fixed option in Details, and the View on LitFarms link](screenshots/merch-popup.png)

![Merchandise page on mobile](screenshots/merch-mobile.png)

### Settings
> Note: The Settings screenshots below were taken before the larger two-column Appearance preview and the Notifications tab rework.

![Settings modal on the Appearance tab with the live preview and the Colors swatches](screenshots/settings-desktop.png)

![Appearance tab scrolled down to the Light colors, Theme cards, and Filter Bar Location cards](screenshots/settings-appearance.png)

## Credits

- **Original project:** [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) by [@litfarms](https://github.com/litfarms). This tracker is an independent, heavily modified version of that project. The original repository's concept, layout, and data sources laid the foundation for this version.
- **Product data, images, logos, and COA documents:** belong to LitFarms and their respective owners. This project is unofficial and is not affiliated with, endorsed by, or sponsored by LitFarms.
- **Fonts:** [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) and [Inter](https://fonts.google.com/specimen/Inter) from Google Fonts.

## Contributing

Feel free to submit issues and enhancement requests!
