# LitFarms Product Tracker

![LitFarms Product Tracker interface](screenshots/flower-desktop.png)

A dynamic, real-time product listing web application for LitFarms THC Compliant flower and official LIT merchandise. This application provides a modern, responsive interface for viewing and monitoring product availability with advanced filtering, certificate of analysis (COA) data, and notification capabilities.

This is an independent, unofficial project and is not affiliated with, endorsed by, or sponsored by LitFarms. It is based on the original [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) project; see [Credits](#credits).

**Live site:** [syntaxshrapnel.github.io/litfarms-tracker](https://syntaxshrapnel.github.io/litfarms-tracker/) — `index.html` is the Flower page and `merch.html` is the Merchandise page.

- **Flower page** (`index.html`): THC Compliant flower only, filtered from `https://litfarms.com/products.json`. Page title: `LitFarms | Unofficial Product Tracker`.
- **Merchandise page** (`merch.html`): Official LIT apparel and accessories from `https://litfarms.com/collections/lit-merchandise/products.json`. Page title: `LitFarms | Unofficial Product Tracker — Merchandise`.
- Both pages share the same tiled top bar, the **Lit Farms** logo with a white **Product Tracker** tag, the **Next Check in** timer, the settings and cart buttons, and the footer
- Filters and settings save as you change them and stay after a page refresh. Only the search boxes clear on refresh

## Features

### Product Display
- Live product data from LitFarms, cached locally for fast loads
- THC Compliant flower products only; non-flower products are excluded even if they carry the tag
- Responsive grid layout
- Tiled top bar: the very top bar (logo, Flower and Merchandise buttons, timer, settings and cart icons) uses the same tiled monogram background as the footer and the Group Tiers headers, with a slow drift
- Product cards with dynamic images and a type label: Indica, Hybrid, Sativa, or Unknown Type, color coded with LitFarms' strain colors (Hybrid green `#a8e600`, Indica lavender `#d7c8ff`, Sativa orange `#ff8a00`)
- Tier tabs (Essential, Preferred, Supreme) on every product that list only the tiers that are available, even when there is just one. Tabs and cart tier badges use the LitFarms tier colors: Preferred blue `#0057ff`, Supreme red `#ed1c24`, and Essential gray `#bdbdbd`
- Weight choices (28G, 28G Smalls, 3.5G) with live price, image, and stock updates
- Detailed pricing by tier and weight
- Stock status indicators with "In Stock" and "Out of Stock" states
- Add to Cart functionality for in-stock items
- Refresh countdown in the header. The timer shows the colored dot and the time; hovering over it slides the **Next Check in** label in on the left of the time, and the label slides out when the pointer leaves. Both pages share one countdown, so it keeps running when you switch pages
- Footer that always reaches the end of the page, even when the product list is short, with a **Back to top** button and an independence disclaimer

### Product Popup and COA
- Product popup styled like the cart popup. It shows the image, name, tier tabs and weight choices, stock, a **Description** label above the description, a **Details** grid with 6 items in a 2x3 layout (strain type, total cannabinoids, tier, weight, availability, price per gram), the cannabinoid chart, and the add-to-cart button
- Clicking a product thumbnail opens the same popup; clicking the image inside the popup opens the lightbox
- On desktop, the product image stays centered vertically on the left while the popup content scrolls
- Product names and cards do not link to the LitFarms website. The popup header has a **View on LitFarms** link next to the close button that opens the product page for the selected variant in a new tab
- Cannabinoid profile graph in the popup. CBGA, CBDA, THCA, and other tested values are read from the linked COA PDF and shown as a ranked bar chart (highest at the top)
- The 11 tested cannabinoids (CBC, CBD, CBDA, CBDV, CBG, CBGA, CBN, Δ8-THC, Δ9-THC, THCA, THCV) are all listed; values reported as ND (not detected) appear at the bottom as 0%
- The lab name, detected count, and batch number at the top of the cannabinoid profile (for example `Badger Labs · 3/11 detected · Batch DEC1526A-POT`) are read from the COA PDF itself, not hardcoded
- The **View actual COA PDF** link in the same header opens the PDF in Google's PDF viewer (`docs.google.com/viewer`)
- If a COA cannot be read, the popup shows an "Unavailable" state with a **Try again** button

### Group Tiers
- Group Tiers view, on by default, that separates products into Essential, Preferred, and Supreme accordion panels with product counts
- The **Group Tiers** toggle sits directly before **In Stock Only** in the filter bar. Turn it off to see the flat product grid
- Each panel header uses LitFarms-style seamless tiled monogram artwork (`assets/litfarms-monogram-tile.png`, a repeating quatrefoil lattice with L, I, and T monograms and a slow diagonal drift) at a darker strength than the top bar and footer, so the top bar and footer stand out more. A colored left bar marks the tier
- The tier name sits in large italic display type on the left with its tagline below it (Everyday quality, Elevated selection, Top shelf). The product count and circular arrow button sit on the right. All text and buttons in each header are centered vertically
- The products of each tier sit inside the same panel below its header
- Click a panel header to open or close it: the products slide down quickly when the panel opens and slide up and fade out when it closes (about 0.2 seconds). The arrow turns at the same time
- Open and closed panels are saved in local storage, so they stay the same after a refresh
- Combines with search, tier, strain type, weight, in-stock, and On Sale filters
- Price sorts order products inside each section (lowest first or highest first); name and date sorts keep the grid order

### Advanced Filtering
- Filter bar order: search, tier, strain type, weight, sort, **Group Tiers**, **In Stock Only**, **On Sale Only**
- Search products by name; the search box clears on a page refresh
- Filter by tier (Essential, Preferred, Supreme), strain type (Sativa, Indica, Hybrid, Unknown Type), and weight (28G, 28G Smalls, 3.5G) with multi-select dropdowns, so several values can be combined
- Sort by:
  - Name (A-Z, Z-A)
  - Date (Newest, Oldest)
  - Price (Low to High, High to Low)
- Toggle between in-stock items and all items
- **On Sale Only** toggle
- **Group Tiers** toggle (on by default)
- Dropdown text is centered vertically in every dropdown box
- Left and Right arrow keys work on all single-choice dropdowns (sort, accent color, and product options). With the dropdown closed they pick the previous or next value right away; with the menu open they move the highlight. Multi-select dropdowns (tier, strain type, weight) ignore Left and Right and use Up and Down to move and Enter or Space to choose
- Always-visible filter bar that stretches to the screen edges and keeps every control in one row whenever it fits:
  - Wide screens (1230 px and up): all controls sit in one row, and the search box takes the leftover width
  - 1001 to 1229 px: search and the four dropdowns on the first row, the three toggle buttons together on the second row
  - Medium-small screens (821 to 1000 px): search on its own row, the four dropdowns in one row, and the three toggle buttons in one row
  - Small screens (820 px and narrower): search on its own row, the four dropdowns in two rows of two, then Group Tiers and In Stock Only side by side, and On Sale Only on the last row
- Back to top button on the filter bar. It animates in after you scroll past two rows of products and animates out when you return to the top. When the bar uses two rows, the button sits at the right side of the second row. On screens where the filter bar scrolls away (940 px and narrower), the button floats at the bottom right of the screen while it is shown
- Saved filters from older versions switch Group Tiers on one time, then keep your own choice
- Direct add-to-cart with a local cart and checkout on litfarms.com

### Merchandise Page
- Category tabs for Shop All, Tees, Hoodies, Outerwear, Headwear, and Accessories
- Search, sorting, product options (color, size, style), variant-aware pricing, images, and stock
- Product popup with image, name, options, product details (type, options, availability), price, stock, description with a **Description** label, add-to-cart button, and a **View on LitFarms** link in the popup header next to the close button
- The same top bar as the flower page: the **Next Check in** timer checks the merchandise list on the shared schedule, and the settings gear opens the same Settings panel (appearance, performance mode, update frequency, Force Refresh Products, and notifications). There is no separate performance button on this page.
- Theme-matched dropdowns for sorting and product options. Left and Right arrow keys change the selected value
- Category and sort order stay selected
- Shared cart with checkout on litfarms.com
- The same footer, with the **Back to top** button and disclaimer

### Notification System
- Real-time product monitoring
- Customizable update frequency
- Smart notification filtering:
  - Multi-select tier filtering (Essential, Preferred, Supreme)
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
- Granular notification settings:
  - Select specific products to monitor
  - Filter by product tiers
  - Filter by product weights
  - Choose notification types (new/stock/removed)

### Interface and Settings
- Dark storefront UI with a red accent by default and an optional blue accent
- Settings for theme accent color, performance mode, update frequency, Force Refresh Products, notifications, and stock alerts
- The **Save Settings** button saves and closes the panel
- Subtle UI motion: card spotlight that follows the mouse, tinted card hover borders, a moving light line on the header, light sweep and lift on primary buttons, small lifts on tabs and chips, icon moves, drifting tile backgrounds, and the tier panel slide
- Bouncy brand animation: only the **Lit Farms** words in the logo move. They spring in a short wave when you hover over the logo (Lit lifts, Farms dips) and spring back when the pointer leaves. The **Product Tracker** tag stays still, and its two words are the same white. Farms keeps its red accent through the animation. The bounce is off under reduced-motion and Performance Mode
- **Performance mode** in Settings turns off hover effects, background motion, smooth scrolling, and page transitions on both pages. Functional loading spinners keep spinning
- The next check is timed from the moment the last fetch finished, and that time is stored with the other settings. Settings, the countdown, and an open Settings panel also stay in sync across open tabs
- Page changes between Flower and Merchandise use a swipe and fade transition in the direction of travel

## Setup

### Basic Usage
1. Serve this folder with any static file server, for example `python3 -m http.server 3000`
2. Open `http://localhost:3000/index.html` for the flower page or `http://localhost:3000/merch.html` for the merchandise page. An internet connection is needed to load products, images, and COA PDFs from LitFarms
3. Use the filters at the top to find specific products
4. Click on a product image to open its popup and view details, the Description, the Details grid, the cannabinoid profile, and the COA link
5. Use the "Add to Cart" button on in-stock items to add them to your cart; checkout finishes on litfarms.com

### GitHub Pages
This folder is ready to publish as a GitHub Pages site. All links and asset paths are relative, so the pages and local assets load from the `/litfarms-tracker/` subfolder. The empty `.nojekyll` file stops GitHub Pages from running Jekyll on the files.

To publish from a fork or a copy of this repository:
1. Open the repository on GitHub and go to **Settings → Pages**
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**
3. Select branch **main** and folder **/ (root)**, then click **Save**
4. After the first build finishes, open `https://<user>.github.io/<repository>/`. For this repository the address is `https://syntaxshrapnel.github.io/litfarms-tracker/`

### Setting Up Notifications

#### Mobile App Notifications
1. Download the Ntfy app:
   - [iOS App Store](https://apps.apple.com/us/app/ntfy/id1625396347)
   - [Google Play Store](https://play.google.com/store/apps/details?id=io.heckel.ntfy)
2. Click the settings gear icon in the top bar of either page
3. Enable "App Notifications"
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
1. Open settings (gear icon)
2. Select desired tiers (Essential, Preferred, Supreme, or All)
3. Select desired weights (28G, 28G Smalls, 3.5G, or All)
4. Choose notification types:
   - New products
   - Stock changes
   - Removed products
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
- Group Tiers is on by default. The flower filter state, merchandise category and sort, settings, the shared next-check time, and open or closed Group Tiers panels are stored in local storage (`litFarmsSettingsV2`, `litFarmsFilterStateV2`, `litFarmsMerchFiltersV1`, `litFarmsNextCheckAt`, `litFarmsCollapsedTiersV1`, `virtualCart`) along with cached product and COA data. The search boxes (flower, merchandise, and the product list search inside Settings → Products) are not stored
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
![Default flower page with Group Tiers on, the tiled top bar, the compact timer, the one-row filter bar, and the darker tier panels](screenshots/flower-desktop.png)

![Flower page in grid view, with Group Tiers turned off](screenshots/flower-grid.png)

![Group Tiers view with the Essential panel collapsed and the Preferred products inside the Preferred panel](screenshots/flower-grouped-collapsed.png)

![Open strain type dropdown with Sativa and Hybrid selected and centered dropdown text](screenshots/flower-dropdown.png)

### Product Popup and COA
![Banana Cream Pie popup with the Description label, 6-item Details grid, View on LitFarms header link, COA PDF link, lab status line, cannabinoid chart, and centered image](screenshots/flower-details.png)

![Popup scrolled halfway with the product image still centered on the left](screenshots/flower-popup-mid.png)

![Apple Mochi popup with Preferred and Supreme tier tabs, the View on LitFarms link, and the cannabinoid chart](screenshots/flower-popup-tiers.png)

![Footer at the end of the page with the tiled monogram background, Back to top button, and the independence disclaimer](screenshots/flower-footer.png)

### Mobile
![Default flower page on mobile with the tiled top bar and stacked filter bar](screenshots/flower-mobile.png)

![Mobile filter bar with the strain type dropdown open](screenshots/flower-mobile-filters.png)

![Group Tiers panels on mobile with the Essential panel collapsed and the Preferred panel open](screenshots/flower-mobile-grouped.png)

![Product popup on mobile with the compact thumbnail, Description label, Details grid, and chart](screenshots/flower-mobile-popup.png)

![Cart popup on mobile](screenshots/flower-mobile-cart.png)

### Merchandise Page
![Merchandise page with the same timer and settings gear in the top bar and the filter bar](screenshots/merch-desktop.png)

![Merchandise product popup with the Description label, Details, and the View on LitFarms link](screenshots/merch-popup.png)

![Merchandise page on mobile](screenshots/merch-mobile.png)

### Settings
![Settings on the General tab with the accent color dropdown open and Performance Mode below it](screenshots/settings-desktop.png)

## Credits

- **Original project:** [litfarms/litfarms.github.io](https://github.com/litfarms/litfarms.github.io) by [@litfarms](https://github.com/litfarms). This tracker is an independent, heavily modified version of that project. The original repository's concept, layout, and data sources laid the foundation for this version.
- **Product data, images, logos, and COA documents:** belong to LitFarms and their respective owners. This project is unofficial and is not affiliated with, endorsed by, or sponsored by LitFarms.
- **Fonts:** [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) and [Inter](https://fonts.google.com/specimen/Inter) from Google Fonts.

## Contributing

Feel free to submit issues and enhancement requests!
