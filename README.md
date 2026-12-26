# LitFarms Product Tracker

![LitFarms Product Tracker interface](screenshots/flower-desktop.png)

A dynamic, real-time product listing web application for LitFarms THC Compliant flower and official LIT merchandise. This application provides a modern, responsive interface for viewing and monitoring product availability with advanced filtering, certificate of analysis (COA) data, and notification capabilities.

This is an independent, unofficial project and is not affiliated with, endorsed by, or sponsored by LitFarms. It is based on the original [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) project; see [Credits](#credits).

**Live site:** [syntaxshrapnel.github.io/litfarms-tracker](https://syntaxshrapnel.github.io/litfarms-tracker/) — `index.html` is the Flower page and `merch.html` is the Merchandise page.

- **Flower page** (`index.html`): THC Compliant flower only, filtered from `https://litfarms.com/products.json`. Page title: `LitFarms | Unofficial Product Tracker`.
- **Merchandise page** (`merch.html`): Official LIT apparel and accessories from `https://litfarms.com/collections/lit-merchandise/products.json`. Page title: `LitFarms | Unofficial Product Tracker — Merchandise`.
- Both pages share the same tiled top bar, the **Lit Farms** logo with a white **Product Tracker** tag, the **Next Check in** timer, the settings and cart buttons, the floating cart, and the footer
- Filters and settings save as you change them and stay after a page refresh. Only the search boxes clear on refresh

## Features

### Product Display
- Live product data from LitFarms, cached locally for fast loads
- THC Compliant flower products only; non-flower products are excluded even if they carry the tag
- Responsive grid layout
- Tiled top bar: the very top bar (logo, Flower and Merchandise buttons, timer, settings and cart icons) uses the same tiled monogram background as the footer and the Group Tiers headers, with a slow drift
- Product cards with dynamic images and a type label: Indica, Hybrid, Sativa, or Unknown Type, color coded with LitFarms' strain colors (Hybrid green `#a8e600`, Indica lavender `#d7c8ff`, Sativa orange `#ff8a00`)
- Tier tabs (Essential, Preferred, Supreme, and 28G Smalls) on every product that list only the tiers that are available, even when there is just one. Tabs wrap to a second line on narrow cards so every tier name stays readable. Tabs and cart tier badges use the LitFarms tier colors: Preferred blue `#0057ff`, Supreme red `#ed1c24`, 28G Smalls indigo `#5865f2`, and Essential gray `#bdbdbd`
- 28G Smalls tier, on by default: 28G Smalls variants sit in their own 28G Smalls tier (with the LitFarms "Big value" tagline) instead of being grouped under Essential, Preferred, or Supreme. Turn **28G Smalls as a Tier** off in the **View Options** dropdown to put them back in their base tiers. Cart tier badges follow the same choice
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
- Tier tabs and weight choices: the tier tabs list only the tiers that are available for the product under the current filters (for example, **In Stock Only** hides out-of-stock tiers and weights). Under them, two or more weights are buttons, a single weight shows as a plain label (for example 28G under Essential), and no weight label is shown when 28G Smalls is the active tier because the tab already gives the weight. Each choice updates the price, stock state, image, and price per gram at once
- Description and Details: a **Description** label sits above the description, and a **Details** grid lists only the facts that are not shown elsewhere: total cannabinoids from the COA and price per gram. Strain type, tier, weight, and stock state each appear once, on the image badge, the active tier tab, the weight choices, and the stock label beside the price
- Cannabinoid Profile: a **Cannabinoid Profile** label sits above the chart panel, in line with the Description and Details labels. The panel shows the values read from the linked COA PDF: the tested cannabinoids as a ranked bar chart (highest at the top), all 11 tested cannabinoids (CBC, CBD, CBDA, CBDV, CBG, CBGA, CBN, Δ8-THC, Δ9-THC, THCA, THCV) with values reported as ND (not detected) at the bottom as 0%, and the lab name, detected count, and batch number at the top (for example `Badger Labs · 3/11 detected · Batch DEC1526A-POT`). The **View actual COA PDF** link sits on the right of the label row and opens the PDF in Google's PDF viewer (`docs.google.com/viewer`)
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
- The same top bar as the flower page: the **Next Check in** timer checks the merchandise list on the shared schedule, and the settings gear opens the same Settings panel (appearance, performance mode, update frequency, Force Refresh Products, and notifications). There is no separate performance button on this page
- Theme-matched dropdowns for sorting and product options. Left and Right arrow keys change the selected value
- Category and sort order stay selected
- Shared cart with checkout on litfarms.com
- The same footer, with the **Back to top** button and disclaimer

### Notification System
- Real-time product monitoring
- Customizable update frequency
- Smart notification filtering:
  - Multi-select tier filtering (Essential, Preferred, Supreme, 28G Smalls). A 28G Smalls variant matches both the 28G Smalls tier and its base tier
  - Multi-select weight filtering (28G, 28G Smalls, 3.5G)
  - Specific product tracking
- Notification types:
  - New products
  - Stock changes (including price updates)
  - Product removals
  - New variant additions
- Detailed notifications including:
  - Price changes
  - Stock status changes
  - New variant introductions
  - Product removals
- Multiple notification methods:
  - Mobile app notifications via Ntfy
  - Email notifications
  - In-browser notifications in a panel at the bottom-left corner of both pages
- In-browser notification panel:
  - Turn **In-Browser Notifications** on or off in **Settings → Notifications → Notification Methods**. It is on by default, and turning it off also clears any visible notifications
  - On page load, when the saved cache is more than 60 seconds old, fresh data is compared with the cache and the panel lists what changed since your last visit: new products, new variants, stock changes, and price changes
  - When the refresh timer reaches 0:00, the panel shows what the check found, or **No changes** when nothing changed, or **Check failed** when LitFarms cannot be reached
  - Flower changes show the tier and weight of each variant; merchandise changes show the option name (for example a color or size)
  - The panel follows the same Notification Events switches as app and email notifications, and flower changes also follow the Flower Filters and Specific Products settings. Merchandise has no tier or weight filters. Removed products are not shown in the panel
  - Notifications stay until you close them with the X button. When a new notification arrives, older product updates fold into a short header; click the header or its arrow to open the update again. A visible **No changes** or **Check failed** notice is removed when the next notification arrives. The open stack is kept in the tab, so it stays visible after a reload or a switch between Flower and Merchandise until each notice is closed with X
  - On phones and small tablets (940 px and narrower), the panel is a small menu. A round bell button in the bottom-left corner holds the notice count and opens the menu above it with the same pop-up animation as the cart. When a new notice arrives while the menu is closed, the bell bumps, the count pops, and a ring pulses out. Tap outside the menu, press Escape, or tap the bell again to close it. On wide screens the panel stays in the bottom-left corner as before
- Granular notification settings:
  - Select specific products to monitor
  - Filter by product tiers
  - Filter by product weights
  - Choose notification types (new/stock/removed)

### Interface and Settings
- **Settings tabs**: General, Appearance, Notifications, and Help. Changes save as you go on every tab, and the **Save Settings** button saves and closes the panel
- **General** tab: **Update Frequency** (1 to 240 minutes), **Force Refresh Products**, **Performance Mode**, and **Reset All Settings** (click twice to confirm; the cart and saved product data stay)
- **Appearance** tab: a live preview of the page plus all appearance controls
  - **Colors**: 20 color presets as a swatch grid with Dark, White, and Light groups and a check mark on the current color. Colors changes only the colors. Dark colors: Classic Red (default), Classic Blue, Classic Green, Classic Violet, Deep Navy, Ultraviolet, Amber Glow, Rose Noir, Ocean Deep, Sunset, and Black Gold. White colors: White · Red, White · Blue, White · Green, and White · Violet. Light colors: Frost, Warm Sand, Cool Mint, Soft Blush, and Mono White. The dark colors use tinted dark surfaces with a matching accent. The white and light colors turn the page, cards, filters, popups, settings, cart, and notifications light; the tiled top bar, footer, and tier headers stay dark. The tier group accent line on the left always keeps its tier color in every preset. The preset list and the swatch colors live in `appearance.js`
  - **Theme**: Classic (default), Modern, Flat, and Neon as description cards. Theme changes the overall look, not the colors, so it works with every Colors preset. Classic keeps the current design. Modern uses clean sans titles, rounded cards, and pill controls. Flat uses a solid dark top bar and footer, tier-colored tier headers with the tiled LIT monogram, square corners, and no shadows. Neon adds a stronger accent glow. Settings from before this option keep the style of their old preset (for example, Flat White starts as Mono White with the Flat theme)
  - **Filter Bar Location**: Classic (default top bar and filter bar), Left Sidebar (filters in a fixed left column under the top bar), and Right Sidebar (brand, navigation, countdown, settings, cart button, and filters in a fixed right column), shown as small layout diagrams. The sidebar locations apply from 941 px and wider and switch to the Classic location on phones and small tablets. Every Colors preset and every Theme works with every filter bar location
  - **Reset appearance to defaults** sets Colors to Classic Red, Theme to Classic, and Filter Bar Location to Classic
- **Notifications** tab: one place for all alert settings
  - **Notification Methods**: In-Browser, App (Ntfy), and Email switches
  - **App & Email Setup**: a fold-out section that opens when App or Email notifications are turned on. It holds the Ntfy topic with **Generate**, email address, an **Advanced server** fold-out for a self-hosted Ntfy server, **Test Notifications**, and a **Setup Guide** button that opens the Help tab
  - **Notification Events**: New Products, Stock & Price Changes, and Removed Products. Removed products go to app and email only
  - **Flower Filters**: Tiers and Weights as checkable chips with a check mark when selected and a one-line summary of the current choice (for example, "Alerts cover: Preferred, Supreme."). The chips use theme colors, so the selected state stays clear and readable in every Colors preset and Theme. These filters pick which flower can trigger alerts and do not change the products shown on the page
  - **Specific Products**: search and check exact products. When at least one is checked, alerts cover only those products and ignore the tier and weight filters
- **Help** tab: fold-out guides for **How alerts work**, **Ntfy app and email setup**, **In-browser notifications**, **Filters and specific products**, **Troubleshooting**, and **Data and privacy**, with links to the Ntfy apps and the app version
- Subtle UI motion: card spotlight that follows the mouse, tinted card hover borders, a moving light line on the header, light sweep and lift on primary buttons, small lifts on tabs and chips, icon moves, drifting tile backgrounds, the tier panel slide, and the top bar and filter bar slide when a popup opens or closes
- Bouncy brand animation: only the **Lit Farms** words in the logo move. They spring in a short wave when you hover over the logo (Lit lifts, Farms dips) and spring back when the pointer leaves. The **Product Tracker** tag stays still, and its two words are the same white. Farms keeps its red accent through the animation. The bounce is off under reduced-motion and Performance Mode
- **Performance mode** in Settings turns off hover effects, background motion, smooth scrolling, popup and bar slide transitions, and page transitions on both pages. Functional loading spinners keep spinning
- The next check is timed from the moment the last fetch finished, and that time is stored with the other settings. Settings, the countdown, and an open Settings panel also stay in sync across open tabs
- Page changes between Flower and Merchandise use a swipe and fade transition in the direction of travel

## Setup

### Basic Usage
1. Serve this folder with any static file server, for example `python3 -m http.server 3000`
2. Open `http://localhost:3000/index.html` for the flower page or `http://localhost:3000/merch.html` for the merchandise page. An internet connection is needed to load products, images, and COA PDFs from LitFarms
3. Use the filters at the top to find specific products
4. Click on a product image to open its popup and view the **Description**, the **Details** grid, the **Cannabinoid Profile** chart, and the COA PDF link
5. Use the "Add to Cart" button on in-stock items to add them to your cart; checkout finishes on litfarms.com

### GitHub Pages
This folder is ready to publish as a GitHub Pages site. All links and asset paths are relative, so the pages and local assets load from the `/litfarms-tracker/` subfolder. The empty `.nojekyll` file stops GitHub Pages from running Jekyll on the files.

When you change `style.css`, `app.js`, `appearance.js`, `coa.js`, or `assets/litfarms-monogram-tile.png`, also change the `?v=3.8.0` version text on the links and scripts in `index.html` and `merch.html`, and on the tile URL in `style.css`. GitHub Pages caches files for 10 minutes, and the new version text makes browsers load the new files at once.

To publish from a fork or a copy of this repository:
1. Open the repository on GitHub and go to **Settings → Pages**
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**
3. Select branch **main** and folder **/ (root)**, then click **Save**
4. After the first build finishes, open `https://<user>.github.io/<repository>/`. For this repository the address is `https://syntaxshrapnel.github.io/litfarms-tracker/`

### Setting Up Notifications

In-browser notifications work with no setup on both pages. The steps below set up app and email notifications.

#### Mobile App Notifications
1. Download the Ntfy app:
   - [iOS App Store](https://apps.apple.com/us/app/ntfy/id1625396347)
   - [Google Play Store](https://play.google.com/store/apps/details?id=io.heckel.ntfy)
2. Click the settings gear icon in the top bar of either page
3. Enable "App Notifications (Ntfy)"
4. Generate a unique topic name or enter your own
5. In the Ntfy app:
   - Tap "Add subscription"
   - Enter your topic name exactly as shown in the settings
   - Save the subscription
6. Use "Test Notifications" in the settings to check the setup

#### Email Notifications
1. Click the settings gear icon in the top bar of either page
2. Enable "Email Notifications"
3. Enter your email address
4. Use "Test Notifications" to check the setup

### Customizing Notifications
1. Open settings (gear icon) and select the **Notifications** tab
2. Select desired tiers (All Tiers, Essential, Preferred, Supreme, or 28G Smalls)
3. Select desired weights (All Weights, 28G, 28G Smalls, or 3.5G)
4. Choose notification types:
   - New Products
   - Stock & Price Changes
   - Removed Products (app and email notifications only; the in-browser panel never lists removed products)
5. Optionally select specific products to track:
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
- Products and merchandise data come from Shopify public product JSON endpoints (`litfarms.com/products.json` and `litfarms.com/collections/lit-merchandise/products.json`). Each page checks its own list at the update frequency. A successful fetch stores its time with the cached data and schedules the next check from that moment, so cache times and the countdown stay in step
- `coa.js` fetches the linked COA PDF when a product popup opens, extracts the tested cannabinoid values and the lab name in the browser (from the PDF letterhead, legal text, or form fields), and caches the parsed result in local storage. COA links are opened through `https://docs.google.com/viewer?url=<encoded PDF URL>&embedded=true`
- Tile artwork: `assets/litfarms-monogram-tile.png` (747×750, transparent) is a seamless 3×3 lattice of quatrefoil cells with the L, I, and T monograms. It is used for the top bar (header), the Group Tiers headers, and the footer background, shown at 300×300 px. The drift layer overhangs the element by 320 px and shifts by exactly one tile width and height per loop, so the pattern tiles without seams and the loop restart is invisible. The loop takes 38 seconds on the top bar, 30 seconds on the Group Tiers headers, and 46 seconds on the footer
- Group Tiers and 28G Smalls as a Tier are on by default. The flower filter state (including both choices), merchandise category and sort, settings, the shared next-check time, and open or closed Group Tiers panels are stored in local storage (`litFarmsSettingsV2`, `litFarmsFilterStateV2`, `litFarmsMerchFiltersV1`, `litFarmsNextCheckAt`, `litFarmsCollapsedTiersV1`, `virtualCart`) along with cached product and COA data. The search boxes (flower, merchandise, and the product list search inside Settings → Notifications) are not stored. The visible in-browser notification stack is stored in session storage (`litFarmsBrowserNotificationsV1`), so it stays visible across reloads and page switches in the same tab until each notice is closed with X
- Custom dropdowns replace the native select popups: the open menu is placed before the active option is highlighted, so opening a dropdown never scrolls the page. Left and Right arrow keys change the value of single-choice dropdowns, even while they are closed
- Real-time product monitoring with a configurable check interval (1 to 240 minutes)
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
- All settings, filters, cart items, and cached data are stored locally in your browser
- Notifications are sent through encrypted channels
- Email addresses are only used for notifications
- This is an independent, unofficial project and is not affiliated with, endorsed by, or sponsored by LitFarms

## Screenshots

### Flower Page
![Default flower page with Group Tiers on, the 28G Smalls panel first, the tiled top bar, the compact timer, the one-row filter bar with View Options, the darker tier panels, and the floating cart](screenshots/flower-desktop.png)

![Flower page in grid view, with Group Tiers turned off in View Options](screenshots/flower-grid.png)

![Group Tiers view with the Essential panel collapsed and the Preferred products inside the Preferred panel](screenshots/flower-grouped-collapsed.png)

![Open strain type dropdown with Sativa and Hybrid selected and centered dropdown text](screenshots/flower-dropdown.png)

### Product Popup and COA
![Banana Cream Pie popup with the 28G Smalls tier tab, price and In Stock row, Description label, Details grid with total cannabinoids and price per gram, View on LitFarms header link, Cannabinoid Profile label above the chart panel, COA PDF link, and centered image](screenshots/flower-details.png)

![Popup scrolled down with the product image still centered on the left](screenshots/flower-popup-mid.png)

![Bear Force One popup with Essential, Preferred, Supreme, and 28G Smalls tier tabs, 28G and 3.5G weight choices (shown with In Stock Only off), the View on LitFarms link, and the cannabinoid chart](screenshots/flower-popup-tiers.png)

![Footer at the end of the page with the tiled monogram background, Back to top button, and the independence disclaimer](screenshots/flower-footer.png)

### Mobile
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
![Settings modal on the Appearance tab with the live preview and the Colors swatches](screenshots/settings-desktop.png)

![Appearance tab scrolled down to the Light colors, Theme cards, and Filter Bar Location cards](screenshots/settings-appearance.png)

## Credits

- **Original project:** [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) by [@litfarms](https://github.com/litfarms). This tracker is an independent, heavily modified version of that project. The original repository's concept, layout, and data sources laid the foundation for this version.
- **Product data, images, logos, and COA documents:** belong to LitFarms and their respective owners. This project is unofficial and is not affiliated with, endorsed by, or sponsored by LitFarms.
- **Fonts:** [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) and [Inter](https://fonts.google.com/specimen/Inter) from Google Fonts.

## Contributing

Feel free to submit issues and enhancement requests!
