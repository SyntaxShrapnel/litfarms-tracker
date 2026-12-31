# LitFarms Product Tracker

A live product listing and tracker for LitFarms THC Compliant flower and official LIT merchandise. This is an independent, unofficial project based on the original [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) project; it is not affiliated with, endorsed by, or sponsored by LitFarms. See [Credits](#credits).

**Live site:** [syntaxshrapnel.github.io/litfarms-tracker](https://syntaxshrapnel.github.io/litfarms-tracker/) — `index.html` is the Flower page and `merch.html` is the Merchandise page.

## Features

The original feature list is kept below and updated to match this version. Items marked **Changed** call out a difference from the original project.

### Product Display
- **Changed:** Live product data from LitFarms, saved in the browser between visits. Both pages refresh on the same shared hourly schedule, with a countdown to the next check in the top bar. (The original list said "real-time product updates".)
- Responsive grid layout
- **Changed:** Product cards with dynamic images, a strain type label, tier tabs, and weight choices. Strain types are Indica, Hybrid, Sativa, and Unknown Type in LitFarms strain colors. Tier tabs use LitFarms tier colors and list only the tiers available under the current filters
- **Changed:** Detailed pricing by tier and weight. The weights are 28G, 28G Smalls, and 3.5G. By default, 28G Smalls variants sit in their own **28G Smalls** tier; turn **28G Smalls as a Tier** off in **View Options** to put them back in their base tier
- **Changed:** Stock status indicators use **In Stock** and **Out of Stock** text labels with colored dots (the original list used badges)
- **Changed:** Add to Cart for in-stock items adds to a local cart shared by both pages. A floating cart summary on wide screens and a round cart button on phones open the cart; checkout finishes on litfarms.com

### Advanced Filtering
- Search products by name; the search box clears on a page refresh
- **Changed:** Filter by tier (Essential, Preferred, Supreme, 28G Smalls) with a multi-select dropdown. When **28G Smalls as a Tier** is on, Tier = Essential leaves out 28G Smalls variants; use Tier = 28G Smalls or Weight = 28G Smalls with All Tiers to see them
- **Changed:** Filter by strain type (Sativa, Indica, Hybrid, Unknown Type) with a multi-select dropdown (the original list had Sativa, Indica, Hybrid)
- **Changed:** Filter by weight (28G, 28G Smalls, 3.5G) with a multi-select dropdown (the original list had 28g, 3.5g, 7g)
- Sort by:
  - Name (A-Z, Z-A)
  - Date (Newest, Oldest)
  - Price (Low to High, High to Low)
  - Price sorts pick the variant that matches the card's place in the list: the cheapest price for Low to High and the most expensive for High to Low
- **Changed:** Toggle between in-stock items and all items with **In Stock Only** in the **View Options** dropdown (on by default). **View Options** also has **Group Tiers**, **On Sale Only**, and **28G Smalls as a Tier**
- **Changed:** Filters and settings stay saved across visits; the search boxes clear on refresh

### Notification System
- **Changed:** Product monitoring runs on a shared hourly GitHub schedule. GitHub can start scheduled runs late or skip them, so checks are best-effort, not guaranteed. Open pages still refresh at the shared refresh time each hour
- **Changed:** Customizable update frequency was removed. Both pages use the same shared refresh countdown
- **Changed:** Smart notification filtering for Ntfy alerts only (filters do not change the products shown on the page):
  - Multi-select tier filtering (Essential, Preferred, Supreme, 28G Smalls). A 28G Smalls variant matches both the 28G Smalls tier and its base tier
  - Multi-select weight filtering (28G, 28G Smalls, 3.5G)
  - Specific product tracking. When one or more products are checked, Ntfy alerts cover only those products and ignore the tier and weight filters
- **Changed:** Notification types (grouped in Settings as **New Products**, **Stock & Price Changes**, and **Removed Products**; new variants appear as new sizes or new options):
  - New products
  - Stock changes (including price updates)
  - Product removals
  - New variant additions
- Detailed notifications include price changes, stock status changes, new variant introductions, and product removals
- **Changed:** Notification methods are the Ntfy mobile app and Ntfy email. A channel turns on when its topic or email address is set, with no separate method switches. Each channel has its own **New Products**, **Stock & Price Changes**, and **Removed Products** switches and a test button
- **Changed:** Granular notification settings live in **Settings → Notifications → Ntfy** under four tabs: **Ntfy App**, **Ntfy Email**, **Flower Filters**, and **Specific Products**. The **Ntfy App** tab has an **Advanced server** fold-out for a self-hosted Ntfy server

## Added Since the Original

These features are not part of the original project.

### Pages and Appearance
- Separate **Flower** and **Merchandise** pages with a shared top bar, settings, cart, countdown, footer, and animated page switch
- The Flower page shows only THC Compliant flower. The Merchandise page has category tabs (Shop All, Tees, Hoodies, Outerwear, Headwear, Accessories), search, sort, product options, variant pricing, images, and stock
- **Group Tiers** view (on by default): 28G Smalls, Essential, Preferred, and Supreme panels with taglines, product counts, tiled monogram headers, animated open and close, and saved open or closed panels. Closed panels open while searching. Price sorts also reorder the panels; Name and Date sorts keep the panel order
- **View Options** dropdown with **Group Tiers**, **In Stock Only**, **On Sale Only**, and **28G Smalls as a Tier**
- **Settings → Appearance** with a live preview, 20 color presets in Dark, White, and Light groups, four themes (Classic, Modern, Flat, Neon), and three filter bar locations (Classic, Left Sidebar, Right Sidebar). The sidebars switch to Classic on phones and small tablets
- Tiled monogram artwork on the top bar, footer, and tier headers; logo bounce and subtle UI motion; **Performance Mode** turns off motion and transitions; reduced-motion support
- Floating cart summary with item count and total on wide screens, round cart button on phones, cart fly animation, quantity controls, and a **Back to top** button

### Product Popup, COA, and History
- Product popup with tabs: **Description**, **COA**, **Price History**, **Stock History**, and **Ntfy Settings**. It opens on the last tab used during the visit; a page reload starts on Description. Arrow keys, Home, and End move between tabs
- **Description** tab with a **Details** grid that lists total cannabinoids and price per gram
- **COA** tab with a **Cannabinoid Profile** bar chart of the tested cannabinoids, lab name, detected count, batch number, and a **View actual COA PDF** link. It shows a retry state when the COA cannot be read
- **Price History** tab with **30D**, **90D**, and **1Y** ranges, a size label, a price chart with a target line and hover details, and **Low**, **High**, and **Last** cards
- **Stock History** tab with the same ranges, a size label, a stock chart with out-of-stock bands and change dots, **Now**, **Out of stock**, and **Stock changes** cards, and a list of recent stock activity
- History follows the selected variant. A 28G Smalls variant keeps its base tier, so Essential, Preferred, and Supreme 28G Smalls each have their own history. The popup keeps the exact 28G Smalls variant from the card, and switching from 28G Smalls to a base tier keeps the 28g weight when that tier lists it (for example, Supreme 28G instead of 3.5G)
- **Ntfy Settings** tab with a target price and status pill (**Off**, **Armed**, or **Alert sent**), **Back-in-stock alert** and **Price drop alert** switches for the selected size, and Ntfy channel status
- Price targets and per-size alerts stay in this browser only. When a Ntfy channel is set up, they send one alert for each event while the flower page is open

### In-Browser Notifications
- Notification panel on both pages, shown as a menu behind a round bell button on phones and small tablets. Notices stay until closed, survive reloads and page switches in the same tab, and new notices fold older updates
- **Settings → Notifications → In-Browser** has **Show in-browser notifications**, **Clean read mode**, and the **New Products**, **Stock & Price Changes**, and **Removed Products** switches. The event switches are dimmed and disabled while Clean read mode is on
- **Clean read mode** is on by default and shows every change in **Added**, **Changed**, and **Removed** sections with plain-language tags such as **New size**, **Back in stock**, **Sold out**, **Price drop**, and **Price up**. Turn it off to use the individual event switches
- Visit notice after an hour away: changes since the last visit, **No changes since your last visit**, or **Check failed**. Refresh-time notices show new changes, no changes, or a failed check
- **Settings** has four tabs: **General** (Force Refresh Products, Performance Mode, Reset All Settings), **Appearance**, **Notifications**, and **Help** (guides for alerts, Ntfy setup, in-browser notifications, filters, troubleshooting, and data and privacy)
- Theme-matched product popup with **View on LitFarms** link, image lightbox, centered image while content scrolls, bars that slide away behind popup overlays, and a **Description** and fixed-option **Details** grid on merchandise items

## Using the Tracker

1. Open the [live site](https://syntaxshrapnel.github.io/litfarms-tracker/). Use **Flower** or **Merchandise** in the top bar to switch pages.
2. Use the search box, dropdowns, and **View Options** to filter and sort. Click a product image or **Details** to open its popup.
3. On flower products, use the popup tabs for the description, COA, price history, stock history, and size alerts. Use **Add to Cart** on in-stock items; checkout finishes on litfarms.com.

### Setting Up Ntfy Alerts

In-browser notifications work with no setup. Ntfy app and email alerts turn on when you add a topic or email address in **Settings → Notifications → Ntfy**.

**Mobile app**
1. Install the Ntfy app: [iOS App Store](https://apps.apple.com/us/app/ntfy/id1625396347) or [Google Play Store](https://play.google.com/store/apps/details?id=io.heckel.ntfy).
2. Open **Settings → Notifications → Ntfy → Ntfy App**. Click **Generate**, or enter your own topic.
3. In the Ntfy app, tap **Add subscription**, enter the same topic, and save it.
4. Click **Test App Alert** in the Ntfy App tab to check the setup.

**Email**
1. Open **Settings → Notifications → Ntfy → Ntfy Email** and enter your email address.
2. Click **Test Email Alert** to check the setup.

Use **Flower Filters** to choose tiers and weights for Ntfy alerts, and **Specific Products** to track exact products. Each Ntfy channel has its own event switches. Use the **Ntfy Settings** tab in a flower popup for a target price or per-size alerts.

## Technical Details

- Pure HTML, CSS, and JavaScript; no build step or framework
- Fonts: Barlow Condensed and Inter from Google Fonts
- Products and merchandise come from LitFarms' public product data. Data refreshes on the shared hourly schedule and is cached in the browser
- Product history and change notices come from periodic checks; GitHub can delay or skip scheduled runs

## Browser Compatibility

Works in current Chrome, Firefox, Safari, Edge, and mobile browsers.

## Privacy

- No user data is collected
- Settings, filters, cart items, alert switches, price targets, and cached data stay in your browser
- Ntfy topics and email addresses are used only to send the alerts you set up

## Screenshots

Click an image to open the full-size screenshot. All screenshots use live product data.

<details>
<summary><strong>Flower page and popup — desktop</strong> (8 screenshots)</summary>

| Default view | Flat grid view |
| --- | --- |
| [![Flower page with Group Tiers, 28G Smalls first, filter bar, and floating cart](screenshots/flower-desktop.png)](screenshots/flower-desktop.png) | [![Flower page in flat grid view](screenshots/flower-grid.png)](screenshots/flower-grid.png) |

| Group Tiers collapsed | Strain type filter |
| --- | --- |
| [![Group Tiers with Essential collapsed and Preferred open](screenshots/flower-grouped-collapsed.png)](screenshots/flower-grouped-collapsed.png) | [![Strain type filter open with Sativa and Hybrid selected](screenshots/flower-dropdown.png)](screenshots/flower-dropdown.png) |

| Product popup, Description tab | Product popup, COA tab |
| --- | --- |
| [![Banana Cream Pie popup on the Description tab](screenshots/flower-details.png)](screenshots/flower-details.png) | [![Blue Zushi popup on the COA tab with tier and weight choices](screenshots/flower-popup-tiers.png)](screenshots/flower-popup-tiers.png) |

| Product popup, Ntfy Settings tab | Footer |
| --- | --- |
| [![Popup scrolled on the Ntfy Settings tab with the image centered](screenshots/flower-popup-mid.png)](screenshots/flower-popup-mid.png) | [![Page footer with tiled background, Back to top button, and disclaimer](screenshots/flower-footer.png)](screenshots/flower-footer.png) |

</details>

<details>
<summary><strong>Flower page — mobile</strong> (5 screenshots)</summary>

| Default view | Strain type filter | Group Tiers collapsed |
| --- | --- | --- |
| [![Flower page on mobile](screenshots/flower-mobile.png)](screenshots/flower-mobile.png) | [![Mobile strain type filter open](screenshots/flower-mobile-filters.png)](screenshots/flower-mobile-filters.png) | [![Group Tiers on mobile with Essential collapsed and Preferred open](screenshots/flower-mobile-grouped.png)](screenshots/flower-mobile-grouped.png) |
| [![Flower popup on mobile on the Description tab](screenshots/flower-mobile-popup.png)](screenshots/flower-mobile-popup.png) | [![Mobile cart with a 28G Smalls item](screenshots/flower-mobile-cart.png)](screenshots/flower-mobile-cart.png) | |

</details>

<details>
<summary><strong>Merchandise page</strong> (3 screenshots)</summary>

| Desktop | Product popup | Mobile |
| --- | --- | --- |
| [![Merchandise page with category tabs and product grid](screenshots/merch-desktop.png)](screenshots/merch-desktop.png) | [![LIT Beanie - White popup with color selector and details](screenshots/merch-popup.png)](screenshots/merch-popup.png) | [![Merchandise page on mobile](screenshots/merch-mobile.png)](screenshots/merch-mobile.png) |

</details>

<details>
<summary><strong>Settings</strong> (2 screenshots)</summary>

| Appearance tab | Appearance tab, scrolled down |
| --- | --- |
| [![Settings Appearance tab with live preview and color swatches](screenshots/settings-desktop.png)](screenshots/settings-desktop.png) | [![Appearance tab scrolled to Theme and Filter Bar Location cards](screenshots/settings-appearance.png)](screenshots/settings-appearance.png) |

</details>

## Credits

- **Original project:** [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) by [@litfarms](https://github.com/litfarms). This tracker is an independent, heavily modified version of that project.
- **Product data, images, logos, and COA documents:** belong to LitFarms and their respective owners.
- **Fonts:** [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) and [Inter](https://fonts.google.com/specimen/Inter) from Google Fonts.

## Contributing

Feel free to submit issues and enhancement requests.
