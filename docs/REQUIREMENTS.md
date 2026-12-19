# Phoenix Travel — Website Business Requirements

| | |
|---|---|
| **Document** | Business / client requirements (BRD) |
| **Client** | Phoenix Travel (فونكس ترافل), Marsa Matrouh, Egypt |
| **Client contact** | Moamen Fouda (مؤمن فوده), owner and manager |
| **Version** | 0.2 (draft) |
| **Date** | 2026-12-17 |
| **Status** | Business requirements captured. Client answers to the open questions are applied (see §16). The tech stack is **not decided yet** (see §17). |

> **How to read this document.** Each requirement has an ID (e.g. `SVC-03`) so it can be referenced in tasks, commits and tests.
> - Requirements marked **[Client]** were stated by the client.
> - Requirements marked **[Proposed]** are reasonable defaults added by the analyst to fill gaps. They can be changed and should be confirmed before or during build.
> - Client answers and decisions are recorded in the **Decisions Log (§16)**. Anything still uncertain is listed in §16.1, not guessed silently.
> - Requirements marked **[Decided]** were left to the analyst by the client ("choose the best option").
>
> Keywords: **MUST** = required for launch, **SHOULD** = expected unless there is a good reason, **MAY** = optional or later.

---

## 1. Business Context

### 1.1 The company
Phoenix Travel is a tourism services company based in **Marsa Matrouh** (مرسى مطروح), on Egypt's Mediterranean coast. It is a summer destination known for turquoise water and white beaches. The company is run by Moamen Fouda.

What it sells today (taken from the business card, banner and flyers):
- Summer apartments and chalets (شقق مصيفية / شاليهات)
- Yacht trips (رحلات يخت)
- Desert safari trips (رحلات سفاري)
- Water games / water sports (ألعاب مائية), e.g. parachute (باراشوت), water car, inflatable rides
- Aqua park tickets (e.g. Wawa Land / واوا لاند)
- Transfers / transportation (انتقالات)
- Beach bookings (جميع الشواطئ)

The current booking channel is phone and WhatsApp: **01112404347** (international form **+20 111 240 4347**).

### 1.2 Goals of the website **[Client]**
1. **Attract foreign tourists** to Marsa Matrouh and to Phoenix Travel's services. This is the primary goal.
2. **Showcase** all services with strong visuals (photos and videos).
3. **Let customers book** services online, or contact the company directly when online booking does not fit (yacht).
4. **Build trust** through public customer reviews that the owner moderates.
5. **Give the owner full control** through a private dashboard, with no developer needed for day-to-day changes.

### 1.3 Success criteria **[Proposed]**
- A visitor can find a service, see photos, prices and availability, and submit a booking in under 3 minutes on a phone.
- The owner can add a new service, apartment, room, route or trip without help from a developer.
- Overbooking a stocked hotel room or double-booking an apartment is impossible.
- The site works fully in Arabic and English, and a third language can be added without rewriting the site.

---

## 2. Users and Roles

| Role | Description | Access |
|---|---|---|
| **Visitor / Tourist** | Mostly foreign tourists, plus Egyptian domestic travellers. Mostly on mobile. | Public site: browse, book, contact, write reviews |
| **Admin** | Moamen and 1–2 other people. Every admin has full control. | Hidden dashboard, username + password |

- `USR-01` **[Client]** Visitors MUST be able to browse and book **without creating an account**. There are no customer accounts.
- `USR-02` **[Client]** Only admins can reach the dashboard, through a **hidden URL** plus **login**.
- `USR-03` **[Client]** The system MUST support **several admin accounts** (expected 2–3). An admin account is **only a username and a password**, with no email, roles or other profile data. All admins have the same full access.

---

## 3. Languages and Localization

- `I18N-01` **[Client]** The site MUST be fully bilingual: **Arabic** and **English**. No other language is planned for launch.
- `I18N-02` **[Client]** A **language switch button** MUST be visible on every page (header). Switching keeps the user on the same page.
- `I18N-03` **[Client]** Adding a **third language later** (or more) MUST be possible without restructuring the site. The language list MUST be data-driven or config-driven, not hard-coded per page.
- `I18N-04` **[Proposed]** Arabic MUST render **right-to-left (RTL)** and English **left-to-right (LTR)**. Layouts mirror correctly: icons, arrows, sliders, form alignment.
- `I18N-05` **[Proposed]** All content the admin enters (service names, descriptions, apartment details, about text, etc.) MUST have **one field per language**. The dashboard edits them side by side (tabs per language).
- `I18N-06` **[Proposed]** If a translation is missing, the site falls back to English and the dashboard flags the missing translation.
- `I18N-07` **[Proposed]** URLs carry the language (e.g. `/en/services/safari`, `/ar/services/safari`) for SEO, with `hreflang` tags.
- `I18N-08` **[Proposed]** The default language is chosen from the browser language on first visit. The choice is remembered afterwards.
- `I18N-09` **[Proposed]** Dates, numbers and prices are formatted per language. Western digits are used in both languages for prices and phone numbers, for clarity to foreigners.

---

## 4. Brand Identity (derived from existing material)

Source: the client's Google Drive (shared folder "سياحي"). It holds the logo, business card, wide banner, flyers and roll-up. The website MUST stay consistent with this identity, modernized.

### 4.1 Logo
- A **phoenix** shaped as a swirl. The wings are a **crimson → magenta/plum** gradient; the head and crest are **orange → golden yellow**, like flames.
- Wordmark: **"PHOENIX"** in heavy black slab-serif capitals, **"TRAVEL"** below it in golden yellow.
- Files: `لوجو png` (transparent PNG) and `لوجو صوره` (JPG), both in the design subfolder.
- `BRD-01` **[Client]** No vector logo is available. **Use the transparent PNG** (`لوجو png`). It MAY be traced to SVG later if sharper display is needed.

### 4.2 Colour palette (approximate, sampled from the logo and print designs)
| Token | Approx. | Use |
|---|---|---|
| Phoenix Crimson | `#A3123A` | Primary brand colour, primary buttons |
| Phoenix Plum / Magenta | `#7A1F5C` | Gradients, headings accents |
| Flame Orange | `#F28C1E` | Highlights, badges, secondary CTA |
| Sun Gold | `#FFC20E` | "TRAVEL" wordmark, stars in reviews, accents |
| Ink | `#111111` / dark navy `#1E2230` | Text, dark sections (business card uses dark navy) |
| Sea Turquoise | `#2BB5C8` | Matrouh water. Backgrounds, section tints |
| Sky Blue | `#8FD3F0` | Light backgrounds (business card) |
| Sand | `#F5E6C8` | Warm neutral backgrounds |
| WhatsApp Green | `#25D366` | WhatsApp buttons only |

> Final values are set at the design phase. The rule: **phoenix gradient (crimson → orange → gold) for brand and calls to action; sea turquoise and sand for atmosphere.**

### 4.3 Tone and imagery
- Print material uses playful, festive Egyptian slogans: **"الدلع له ناسه … واحنا أهل الدلع"** ("pampering has its people, and we are those people") and **"عليك تختار وعلينا الانبساط"** ("you choose, we bring the fun").
- `BRD-02` **[Proposed]** Arabic copy may keep this warm, playful tone. English copy should be warm but clear and professional for foreign tourists, not a literal translation.
- Imagery: turquoise sea, white sand, yachts, parachuting, Bedouin campfire and safari, aqua-park slides, sea-view apartments.

### 4.4 Typography **[Proposed]**
- English: a bold display face echoing the slab-serif logo for headings, and a clean sans-serif for body text.
- Arabic: a friendly, bold Arabic display face for headings (the print uses a rounded hand-drawn style), and a highly readable Arabic sans for body text.
- Both families MUST support the needed weights, and Arabic fonts MUST have full Arabic glyph coverage. Final picks happen at the design phase.

### 4.5 Visual quality
- `BRD-03` **[Client]** The front end MUST look **beautiful and modern**. This is a marketing site for foreigners.
- `BRD-04` **[Client]** Hero, slider and other **marketing visuals** do **not** need to be real photos of the company's own services. Use attractive, high-quality **marketing imagery** (licensed stock or AI-generated) that makes visitors want to buy: sea, yachts, safari, beaches, aqua parks, apartments. The existing Drive photos are WhatsApp-compressed. They MAY be used in item galleries, where the admin replaces them with real photos through the dashboard.

---

## 5. Sitemap

```
Public
├── Home
├── Services (all categories)
│   └── <Category> listing         e.g. Hotels, Apartments, Transportation, Yacht, Safari, Water Games, Aqua Park, …(dynamic)
│       └── <Item> detail          e.g. one hotel room type, one apartment, one safari trip
│           └── Booking form → Booking confirmation
├── Reviews (all approved reviews + "write a review")
├── About Us
├── Contact Us
└── Legal [Proposed]: Terms & Booking Policy, Privacy Policy

Admin (hidden URL, login required)
├── Overview / Reports
├── Bookings
├── Services: Categories, Items (rooms, apartments, routes, trips, activities…)
├── Availability & Stock / Calendar
├── Reviews (moderation)
├── Pages: Home content, About, Contact, Legal
├── Media library
├── Settings: languages, contact info, social links, WhatsApp number, payment methods, currency
└── Admin accounts (username + password)
```

---

## 6. Public Pages

### 6.1 Global (every page)
- `GLB-01` **[Client]** Header with logo, navigation (Home, Services, About, Contact, Reviews) and the **language switch**.
- `GLB-02` **[Proposed]** A **floating WhatsApp button** on all pages that opens a chat with the company number and a pre-filled message, including the page the visitor is on.
- `GLB-03` **[Proposed]** Footer with contact info, social media links, quick links to services, and legal links.
- `GLB-04` **[Proposed]** Mobile-first responsive design. Most tourists browse on phones.

### 6.2 Home page **[Client]**
- `HOME-01` A **hero slider** at the very top. Each slide shows a big visual of a service (safari, yacht, apartments, sea and beaches, water games, aqua park) with a headline, short text and a call-to-action button that links to the service.
- `HOME-02` A short **overview** of who Phoenix Travel is and what it offers.
- `HOME-03` A **services section**: cards or shortcuts for every active service category, each linking to its listing.
- `HOME-04` **Contact shortcuts**: WhatsApp, call and contact page buttons.
- `HOME-05` **[Proposed]** Featured items: a few highlighted apartments, trips or offers, chosen by the admin.
- `HOME-06` **[Proposed]** A **testimonials** strip showing approved reviews with star ratings and a link to all reviews.
- `HOME-07` **[Proposed]** "Why Marsa Matrouh / Why Phoenix" section: beaches, turquoise water, local expertise. This is aimed at foreigners who don't know the destination.
- `HOME-08` **[Proposed]** All home sections (slides, texts, featured items, order) are **editable from the dashboard**.

### 6.3 Services page and category listings **[Client]**
- `SVCP-01` A Services page shows **all active categories**, each with an image, name and short description.
- `SVCP-02` Each category has a listing page showing its items as cards: photo, name, key info and starting price.
- `SVCP-03` **[Proposed]** Listings SHOULD have simple filters where relevant: dates and guests for hotels and apartments, vehicle type for transportation, and so on.
- `SVCP-04` Each item has a **detail page** with a photo and video gallery, description, price, location (map where relevant), what's included, availability, and a **Book** button (or a **WhatsApp** button for inquiry-only services, see §7).

### 6.4 About Us **[Client]**
- `ABT-01` A dedicated page: who we are, the story, what we offer, why choose us, and the owner and team (optional).
- `ABT-02` **[Client]** Content MUST be **dynamic**, editable from the dashboard in every language. The analyst fills initial content from known information.

### 6.5 Contact Us **[Client]**
- `CNT-01` A dedicated page with phone, WhatsApp, email, address/area, a **map** of the office location, working hours, and **social media links** (Facebook, Instagram, TikTok, etc.).
- `CNT-02` **[Client]** Content MUST be **dynamic** (editable from the dashboard).
- `CNT-03` **[Proposed]** A contact form (name, email/phone, message). Submissions appear in a dashboard inbox (see ADM-51).
- `CNT-04` **[Client]** The client will send the real social media links, email and address **later**. Until then, the site uses placeholders that the admin fills in from **Settings**. A social icon with no link set MUST be hidden, never shown as a broken link.

### 6.6 Reviews **[Client]**
See §9.

---

## 7. Service Catalogue

### 7.1 Dynamic categories **[Client]**
- `SVC-01` Services MUST be **dynamic**. The admin can **add, edit, hide or delete** service categories and items from the dashboard with no code changes.
- `SVC-02` There are **7 core categories at launch** (§7.3–7.9). More will be added later.
- `SVC-03` **[Proposed]** Different services book in different ways, so every category is assigned a **booking mode** when it is created. The mode decides which fields the items have and how booking works. Adding a new service then means "create a category and pick the mode that fits", with no development work.

| Booking mode | How it works | Used by |
|---|---|---|
| **A. Stock (inventory)** | Many identical units with a quantity. Bookings consume stock per night. | Hotel rooms |
| **B. Unique unit** | Each item is one unique unit with its own calendar. It cannot be double-booked. | Apartments / chalets |
| **C. Route / quote** | Price depends on vehicle type and route (from → to). | Transportation |
| **D. Scheduled activity** | A trip or activity with a time, price per person (or per group) and capacity. | Safari, water games, aqua park |
| **E. Inquiry only (WhatsApp)** | Marketing content only. Booking happens on WhatsApp. | Yacht trips |

### 7.2 Common fields for every item **[Proposed]**
- Name, short description and full description (per language)
- Category, status (active/hidden), display order, "featured" flag
- Photo gallery (ordering, cover image) and **videos** (upload or YouTube link)
- Location: address text and map pin (latitude/longitude)
- Price, currency, and price unit (per night / per week / per person / per trip / per vehicle)
- "Included" and "not included" lists, notes and policies
- SEO fields: slug, meta title and description (per language)

### 7.3 Hotel rooms — Booking mode A (Stock) **[Client]**
- `HTL-00` **Several hotels.** Phoenix Travel will sign contracts with **multiple hotels**. The data model is **Hotel → Room types**. A hotel has a name, location (map), description, photos and videos, star rating (optional) and facilities. Each hotel has **its own rooms**.
- `HTL-0A` **Launch timing.** No hotel contracts exist yet. The client will approach hotels **after** the site is live. The hotel feature MUST be **built and working at launch**, but the Hotels category MAY stay **hidden** until the admin adds the first hotel.
- `HTL-01` The admin can add a **room type in a specific hotel**: room photos and videos, description, price, and **available from → to** dates.
- `HTL-02` Each room type has a **stock quantity** (e.g. "5 rooms available"), because hotels have many near-identical rooms.
- `HTL-03` **Stock management:** a booking requests a number of rooms for a date range. The system MUST refuse a booking that exceeds the remaining stock. *Example from the client:* if 5 are available, a guest can book up to 5, never 6.
- `HTL-04` **[Proposed]** Stock is counted **per night**. A booking for nights N1–N3 reduces availability on each of those nights. The available quantity for a range is the minimum over its nights.
- `HTL-05` **[Proposed]** Price is per room per night. Fields: max guests per room, bed type, room features (sea view, AC, Wi-Fi, …).
- `HTL-06` **[Proposed]** The admin can adjust stock for specific dates (e.g. block rooms sold offline).
- `HTL-07` **[Proposed]** The booking form collects check-in and check-out dates, number of rooms, number of guests, and guest details.

### 7.4 Apartments / chalets — Booking mode B (Unique unit) **[Client]**
- `APT-01` Each apartment is **unique, not stock**. It has its own location, its own photos and videos, its own details and its own price.
- `APT-02` Fields: name or reference (e.g. "Panorama Beach — 5th floor, apt 502"), building or compound, address, **map location**, photos, videos, price, **available from → to**, rooms, beds, bathrooms, max guests, floor, view (sea view / main street), amenities, distance to the beach.
- `APT-03` An apartment MUST NOT be double-booked. Once a period is booked, it is unavailable to others.
- `APT-04` **[Proposed]** Show an **availability calendar** on the apartment page.
- `APT-05` **[Client]** Apartments are rented **per night (per day)**. A week is simply 7 nights. There is no fixed weekly or Friday-to-Friday rental. The customer picks any check-in and check-out dates inside the availability window. Total = sum of the nightly prices.
- `APT-06` **[Proposed]** Summer prices in Matrouh change strongly through the season (the 2026 sheet roughly tripled from June to late August). The admin SHOULD be able to set an optional **price for a date range** that overrides the base nightly price (e.g. 1–31 Aug).
- `APT-07` **[Proposed]** Per-apartment settings: minimum nights (default 1), check-in and check-out times (current practice: hand-over at **9:00 AM**), and an optional deposit amount (current practice: **500 EGP**, see BKG-06).
- Existing apartments to seed (from Drive): **Panorama Beach** (floor 5, apt 502), **Lido Class** (floor 4, apt 7), **Green Building / العمارة الخضرا** (floor 5). Each has photos and a walkthrough video.

### 7.5 Transportation — Booking mode C (Route / quote) **[Client]**
- `TRN-01` The admin defines **vehicle types**. Launch list: **taxi**, **small car**, **Tonaya / تونية (a small microbus)**, **microbus**, **large bus**. The admin can add or remove types.
- `TRN-02` For each vehicle type the admin defines **routes with prices**: **from → to** (e.g. Matrouh city → Agiba Beach, Alexandria → Matrouh, El Alamein Airport → Matrouh) and a **price** per route.
- `TRN-03` Fields per vehicle type: name, photo, number of seats, luggage capacity, description.
- `TRN-04` **[Proposed]** The customer picks the vehicle type, route, date and time, passenger count, pickup address and notes, then books.
- `TRN-05` **[Proposed]** If the customer needs a route that isn't listed, they can send a custom request (WhatsApp or a form), and the admin answers with a quote.
- `TRN-06` **[Proposed]** Option for a one-way or round-trip price.

### 7.6 Yacht trips — Booking mode E (Inquiry only) **[Client]**
- `YCH-01` Yacht trips are shown as **marketing content**: photos, videos, description, what's included (e.g. buffet, parachute, DJ, photography, swimming stop at the best beaches; from the existing yacht flyer), and indicative times or prices if the admin wants to show them.
- `YCH-02` **Booking is through WhatsApp only.** A prominent **"Book on WhatsApp"** button opens WhatsApp with the company number and a **pre-filled message** naming the trip (e.g. "Hello, I'd like to book the Yacht Trip – Sunset Cruise").
- `YCH-03` Reason (client): yacht prices change by the hour or day and change often, so keeping them current in the dashboard is impractical.
- `YCH-04` **[Proposed]** The admin can add or edit yacht trips like any other item. They just have no online booking form.
- `YCH-05` **[Proposed]** Any category or item can be switched to WhatsApp-only booking, not just the yacht (e.g. when an item is temporarily hard to price).

### 7.7 Safari — Booking mode D (Scheduled activity) **[Client]**
- `SAF-01` The admin adds safari trips with a **name, description, time / schedule, price**, photos and videos.
- `SAF-02` **[Proposed]** Fields: duration, meeting or pickup point, **what's included** (from the existing flyer: transport, camp entry fees, beach buggy, Bedouin abu-mardam dinner, water, tea, zarda, tents and Bedouin seating, evening shows, fire show, Africano show, clown and kids' activities), price per adult and per child, and max capacity.
- `SAF-03` **[Proposed]** The customer picks a date (and time slot if there are several) and the number of adults and children, then books.
- Existing reference content: "Rayan Safari / سفاري الريان" folder with a video.

### 7.8 Water games — Booking mode D (Scheduled activity) **[Client]**
- `WTR-00` **[Client]** Water games are **booked online** through the site's booking form, like safari. They are not WhatsApp-only.
- `WTR-01` The admin adds water activities (e.g. **parachute / parasailing**, water car, rotating ride "الدوارة", banana-type rides) with a name, description, price, photos and videos.
- `WTR-02` **[Proposed]** Price per person or per ride, duration, minimum age, location or beach.
- Existing reference content: folder "العاب مائيه" with videos (parachute, water car, rotating ride).

### 7.9 Aqua park — Booking mode D (Scheduled activity / tickets) **[Client]**
- `AQP-00` **[Client]** Aqua park tickets are **booked online** on the site. They are not WhatsApp-only.
- `AQP-01` The admin adds aqua park offers (e.g. **Wawa Land / واوا لاند**) with a name, description, location, ticket price, photos and videos.
- `AQP-02` **[Proposed]** Ticket types (adult / child), date, quantity, and whether transport is included.
- Existing reference content: folder "اكوا بارك واوا لاند".

---

## 8. Booking Flow and Rules

### 8.1 Booking flow (modes A–D) **[Proposed]**
1. The customer picks an item and the options for its mode (dates, quantity, guests, route, time).
2. The system checks availability or stock **in real time** and shows the **total price**.
3. The customer enters their details: **full name** and **phone with country code** (required; marked as WhatsApp or not), plus **email**, **nationality** and notes (all optional).
4. The customer picks a **payment method** (see §10). At launch: **cash**.
5. The customer accepts the booking terms and submits.
6. They see a **confirmation page** with a booking reference (e.g. `PX-2026-00123`), a summary, and a "Contact us on WhatsApp" button.
7. The booking appears in the dashboard as **Pending**, with a badge (see §11.6). An admin contacts the customer and confirms (see BKG-02).

### 8.2 Booking statuses **[Proposed]**
`Pending` → `Confirmed` → `Completed`, or → `Cancelled`, or → `No-show`.
For online payments there is a separate payment status: `Unpaid` / `Paid` / `Refunded` / `Failed`.

### 8.3 Rules **[Proposed]**
- `BKG-01` Stock and availability MUST be checked again when the booking is submitted, so that two people booking at the same moment cannot overbook.
- `BKG-02` **[Decided]** Bookings are **not instant**. Each new booking is **Pending** until an admin confirms it, usually after calling or messaging the customer on WhatsApp. This suits cash payment and a small team. A pending booking **holds** its stock or dates. If no admin confirms it within a configurable time (**default 24 hours**), it expires automatically and releases them. The admin can extend a hold or confirm at any time before expiry.
- `BKG-03` Cancelled bookings release their stock or dates automatically.
- `BKG-04` The admin can create bookings manually (for phone and WhatsApp bookings) so availability stays accurate.
- `BKG-05` Prices are saved on the booking at the moment of booking. Later price changes don't affect existing bookings.
- `BKG-06` **[Decided]** **Deposit and cancellation policy** are set at two levels:
  - Each **category** has a default **policy text** (per language) and an optional **deposit amount** (fixed EGP or % of total).
  - An **item** can override both (e.g. apartments: 500 EGP deposit).
  - The policy and deposit are shown on the item page and in the booking form, and the customer must accept them before submitting.
  - While payment is cash-only, the deposit is **informational**: the admin collects it outside the site and marks it as received on the booking. Online deposit payment comes with PAY-04.
  - Starting default policy text (editable, for the client to approve): *"Free cancellation up to 48 hours before the start date. Later cancellations or no-shows forfeit the deposit."*

---

## 9. Reviews and Comments **[Client]**

- `REV-00` **[Client]** Reviews are **open to anyone**. The author does not need to have booked. Moderation (REV-02) keeps quality.
- `REV-01` Any visitor (tourist or client) can submit a **review**: a **star rating (1–5)** and a **written comment** (e.g. "a respectable, very good company").
- `REV-02` **Moderation:** every new review is **hidden by default**. The admin sees it in the dashboard and decides: **Approve** (it is published) or **Reject** (it never appears).
- `REV-03` Approved reviews appear on the Reviews page and in the home page testimonials.
- `REV-04` **[Proposed]** Fields: name, country (shown with a flag, which builds trust with foreigners), optional email (never shown publicly), rating, comment, optional photo(s), and optionally which service the review is about.
- `REV-05` **[Proposed]** Show the **average rating** and number of reviews.
- `REV-06` **[Proposed]** Spam protection: rate limiting plus a CAPTCHA or honeypot.
- `REV-07` **[Proposed]** The admin MAY reply publicly to a review, MAY feature selected reviews on the home page, and MAY edit or hide an approved review later.
- `REV-08` **[Proposed]** Reviews are shown in the language they were written in. Translation is not required.

---

## 10. Payments **[Client]**

- `PAY-01` **At launch: cash only** (pay on arrival or in person). A booking is created without online payment.
- `PAY-02` The system MUST be **ready for online payment** via **Paymob** (cards / Visa / wallets) and **Fawry** (reference-code payment). Once the client signs up with a provider, the integration only needs to be **switched on and configured**, with no redesign.
- `PAY-03` **[Proposed]** Payment methods are a **pluggable module**: each method (Cash, Paymob, Fawry, future ones) can be enabled or disabled in Settings, has its own credentials, and supports the same flow (start payment → provider callback/webhook → update payment status).
- `PAY-04` **[Proposed]** Support paying the **full amount** or only a **deposit** online (e.g. the 500 EGP apartment deposit), configurable per category.
- `PAY-05` **[Proposed]** Payment provider credentials are stored securely (environment or secret storage), never in the front end.
- `PAY-06` **[Client]** All prices are in **Egyptian Pounds (EGP)** only. Currency conversion (e.g. showing USD) MAY be added later (§15). Prices are stored as EGP amounts, so a display-conversion layer can be added without changing the data.

---

## 11. Admin Dashboard **[Client]**

### 11.1 Access
- `ADM-01` Reached through a **hidden URL** (not linked from the public site) and protected by **username + password**.
- `ADM-02` **[Proposed]** Behind the scenes: strong password hashing, login rate limiting and lockout, and secure session cookies. These are invisible to the admin; login stays username + password only.
- `ADM-05` **[Client]** Admins can **add, edit and remove admin accounts** (username + password) from the dashboard. The expected total is 2–3.
- `ADM-03` **[Proposed]** The dashboard UI is in Arabic and English (the admin chooses). Arabic is the default for the owner.
- `ADM-04` **[Proposed]** The dashboard MUST be usable on a phone; the owner will often manage from mobile.

### 11.2 Services management **[Client]**
- `ADM-10` Create, edit, hide and delete **service categories** (with booking mode, icon or cover, and names and descriptions per language).
- `ADM-11` Create, edit, hide and delete **items** in each category: hotel rooms, apartments, vehicle types and routes, yacht trips, safari trips, water activities, aqua park tickets, and anything added later.
- `ADM-12` Upload and manage **photos and videos** per item (drag-to-reorder, choose a cover).
- `ADM-13` Manage **availability, stock, prices and seasonal periods**.

### 11.3 Bookings
- `ADM-20` A list of all bookings with filters (status, category, date, item) and search (name, phone, reference).
- `ADM-21` Booking details, plus changing the status (confirm, cancel, complete, no-show) and adding internal notes.
- `ADM-22` A **calendar view** of bookings and occupancy (apartments, rooms).
- `ADM-23` **[Proposed]** Create manual bookings (phone and WhatsApp bookings).
- `ADM-24` **[Proposed]** One-click "Message customer on WhatsApp" from a booking.

### 11.4 Reviews
- `ADM-30` A moderation queue: approve, reject, edit, hide, feature, reply.

### 11.5 Content and settings
- `ADM-40` Edit the **Home page** (slider, sections, featured items), **About Us**, **Contact Us** and legal pages, in all languages.
- `ADM-41` **Settings:** company name, logo, phone, **WhatsApp number**, email, address and map, working hours, **social media links**, enabled languages, payment methods, currency, booking policies.
- `ADM-42` **[Proposed]** A media library for all uploaded images and videos.
- `ADM-43` **[Proposed]** Contact form inbox.

### 11.6 Notifications
- `ADM-50` **[Client]** Push notifications (email / WhatsApp / Telegram) are **not required for launch**. They come later (§15).
- `ADM-51` **[Proposed]** For launch: the dashboard shows **counters and badges** for new pending bookings, pending reviews and unread contact messages. These are visible as soon as an admin opens the dashboard.
- `ADM-52` **[Proposed]** The customer gets their confirmation on screen: a booking reference, a summary, and a WhatsApp button to follow up.

### 11.7 Reports **[Client]**
- `RPT-01` The dashboard MUST provide **reports**. Proposed contents:
  - Number of bookings by period, status and category
  - **Revenue** by period and category (confirmed and completed; cash vs. online)
  - Occupancy for apartments and hotel rooms
  - Top-selling services and items
  - Review stats (average rating, pending count)
  - Customer nationalities (useful for the foreign-tourist goal)
- `RPT-02` **[Proposed]** Export to Excel/CSV.
- `RPT-03` **[Proposed]** A dashboard home with KPIs: today's bookings, upcoming check-ins and trips, pending bookings, pending reviews.

### 11.8 Audit **[Proposed]**
- `ADM-60` Log important admin actions (price changes, booking status changes, deletions) with who and when.

---

## 12. Non-Functional Requirements **[Proposed]**

### 12.1 Performance
- `NFR-01` Fast on mobile networks: optimized and responsive images (WebP/AVIF, lazy loading). Videos are streamed or embedded, never auto-downloaded in full. The existing Drive videos are 200+ MB and MUST be compressed or re-encoded before use.
- `NFR-02` Target Core Web Vitals "Good" on mobile (LCP < 2.5 s).

### 12.2 SEO and marketing (key for attracting foreigners)
- `NFR-10` Server-rendered or pre-rendered pages, so search engines can read them.
- `NFR-11` Per-language URLs, `hreflang`, a sitemap.xml, robots.txt, and meta and Open Graph tags (good previews when shared on WhatsApp and Facebook).
- `NFR-12` Structured data (Schema.org): `TravelAgency` / `LocalBusiness`, `Product`/`Offer` or `LodgingBusiness` for items, and `AggregateRating` and `Review` for approved reviews.
- `NFR-13` Google Analytics (or a privacy-friendly alternative) and the Meta Pixel MAY be added for marketing.

### 12.3 Security
- `NFR-20` HTTPS everywhere.
- `NFR-21` Input validation, protection against XSS, CSRF and SQL injection, and rate limiting on public forms.
- `NFR-22` Customer personal data (phone, email) is visible only to admins and never exposed publicly.
- `NFR-23` Regular automatic **backups** of the database and media.

### 12.4 Accessibility and usability
- `NFR-30` WCAG 2.1 AA basics: contrast, alt text, keyboard navigation, labelled form fields.
- `NFR-31` Works on recent Chrome, Safari, Firefox and Edge, on mobile and desktop.

### 12.5 Maintainability
- `NFR-40` The owner manages all content from the dashboard. No developer is needed for routine updates.
- `NFR-41` New languages, payment providers and service categories can be added through configuration or data (see I18N-03, PAY-03, SVC-03).

### 12.6 Legal
- `NFR-50` Terms and booking policy, plus a privacy policy (customer data is collected), in all languages.
- `NFR-51` A cookie notice if analytics or marketing cookies are used.

---

## 13. Existing Content and Assets (seed data)

All of the following comes from the client's Google Drive, account `phoenixtravel90@gmail.com`. It is in the shared folder **"سياحي"**, owned by `mooomamro0@gmail.com`, folder id `1r3ClZgnq_7IkdwQh3r4BkcyCMEfSe77Z`.

| Asset | Location in Drive | Use |
|---|---|---|
| Logo (PNG transparent, JPG) | subfolder `]d.hdkhj` (Arabic "تصميمات" typed on an English keyboard) → `لوجو png`, `لوجو صوره` | Header, favicon, OG image |
| Business card (front/back), wide banner, flyers, roll-up, posts | same subfolder | Brand reference, slogans, service list, what's included in safari and yacht trips |
| Slogan design "عليك تختار و علينا الانبساط" | root of "سياحي" | Tone reference |
| Apartment photos and videos | `بانوراما بيتش ( الدور 5 _ 502 )`, `الليدو كلاس ( الدور 4 _ شقه 7 )`, `العماره اللخضرا ( الدور 5 )` | Seed apartment items |
| 2026 apartment price list | `اسعار شقق 2026` (PDF) | Historical reference only (§13.1) |
| Safari | `سفاري الريان` (video) | Seed safari item |
| Aqua park | `اكوا بارك واوا لاند` (photo, video) | Seed aqua park item |
| Water games | `العاب مائيه` (videos: parachute, water car, rotating ride) | Seed water games items |

> **[Client]** Ignore all other folders in the Drive (`كارما`, `امازون`, `ليزر`, `جبل`) and the loose files in the root. They are not part of this project.

### 13.1 Prices and seed data
- **[Client]** All real prices are entered by the admin from the dashboard. For launch and development, the seed data uses **placeholder prices**; any realistic values are fine.
- The 2026 PDF (title "مصيف مرسى مطروح 2026") priced two-bedroom apartments **per week**, from about **2,800 EGP** in early June to **8,600 EGP** in late August. It also listed a **500 EGP deposit** and a **9:00 AM hand-over**. The site now prices **per night** (APT-05), so this sheet only gives a feel for seasonal price ranges. It is not imported as is.
- Suggested placeholder apartment prices: about **400–1,200 EGP per night**, with a higher August range (APT-06).
- **Hotels:** no seed data. The category is hidden until the first hotel is added (HTL-0A).
- **Transportation:** seed the 5 vehicle types (TRN-01) with a few sample routes and placeholder prices.

### 13.2 Known contact information
- Phone / WhatsApp: **01112404347** (+20 111 240 4347)
- Manager: **Moamen Fouda (أ/ مؤمن فوده)**
- Location: Marsa Matrouh, Egypt. The exact office address and map pin are **coming from the client** (CNT-04).
- Social media links and email: **coming from the client** (CNT-04). Use placeholders until then.
- Print designs carry an "AB" designer mark. It belongs to the print designer and is not part of the brand.

---

## 14. Out of Scope for v1 **[Proposed]**
- Customer accounts and login (guest booking only)
- A native mobile app
- Live chat other than WhatsApp
- Channel-manager sync with Booking.com or Airbnb
- Automatic machine translation of content
- A loyalty program, coupons or discount codes *(MAY come later)*
- Multi-vendor support (third-party owners managing their own listings)
- Admin roles and permissions (all admins have full access, USR-03)
- Push notifications (ADM-50)

---

## 15. Future Enhancements (noted by client)
- **More languages** beyond Arabic and English (I18N-03). Which ones is still to be decided.
- **Currency conversion**, e.g. showing USD (PAY-06).
- **Online payment** via Paymob / Fawry (ready, waiting for client sign-up; PAY-02).
- **Hotels going live** once contracts are signed (HTL-0A).
- **Notifications** to admins (email / WhatsApp) and booking confirmations to customers (ADM-50).
- More service categories (e.g. beach bookings, which already appear on the print material).
- Discount codes and seasonal offers.

---

## 16. Decisions Log (client answers, 2026-12-17)

| # | Question | Decision | Applied in |
|---|---|---|---|
| Q1 | Which languages? | **Arabic + English** at launch. More languages later; the site must make that easy. | I18N-01, I18N-03, §15 |
| Q2 | Currency? | **EGP only.** Currency conversion (e.g. USD) maybe later. | PAY-06, §15 |
| Q3 | Apartment rental unit? | **Per night / per day.** A week = 7 nights. No Friday-to-Friday weeks. | APT-05 |
| Q4 | 2026 prices? | Prices are entered from the dashboard. **Placeholders** are fine for now. | §13.1 |
| Q5 | One hotel or several? | **Several hotels**, each with its own rooms. Hotels are added **after launch**, once contracts are signed. | HTL-00, HTL-0A |
| Q6 | Instant or pending bookings? | Client had no preference. **Decided:** pending until an admin confirms; hold expires after 24 h (configurable). | BKG-02 |
| Q7 | Deposit and cancellation policy? | Client asked for the best option. **Decided:** policy and optional deposit per category, overridable per item, shown before booking; deposit is informational while cash-only. | BKG-06 |
| Q8 | What is "تناية"? | **Tonaya (تونية) = a small microbus.** | TRN-01 |
| Q9 | Water games and aqua park online? | **Online booking on the site**, not WhatsApp. | WTR-00, AQP-00 |
| Q10 | Folders كارما / امازون / ليزر / جبل? | **Ignore them**, as if they don't exist. | §13 |
| Q11 | Social links, email, address? | **Coming soon** from the client. Use dashboard-editable placeholders. | CNT-04, §13.2 |
| Q12 | Hero / marketing photos? | **Marketing imagery** (stock or AI-generated) is fine. It doesn't have to show the company's real services. | BRD-04 |
| Q13 | Vector logo? | Not known. **Use the PNG.** | BRD-01 |
| Q14 | Domain and hosting? | **Later**, at deployment time. | §17 |
| Q15 | Notifications? | Nice to have, **not for launch**. | ADM-50, §15 |
| Q16 | Who uses the dashboard? | **2–3 admin accounts**, **username + password only**, all with full control. | USR-03, ADM-05 |
| Q17 | Who can review? | **Anyone** (no booking needed). Moderated before publishing. | REV-00 |

### 16.2 Schema review decisions (2026-12-19)
Decided by the developer after reviewing the database diagrams. Where these conflict with an earlier line in this document, these win.

| # | Decision | Replaces |
|---|---|---|
| D1 | **No `Language` table.** Interface text (buttons, menus, headings) lives in the frontend as `ar.json` / `en.json` key-value dictionaries. Text the admin types (service names, descriptions) stays in the database as `{ "ar": "…", "en": "…" }`. The language list is a frontend config file. | I18N-03 "data-driven" becomes "config-driven"; ADM-41 "enabled languages" removed |
| D2 | **Dashboard login uses JWT.** A short-lived access token (JWT) plus a refresh token. Login is username + password on the hidden dashboard path. Any admin can create another admin. The database keeps only the hash of each refresh token, so logout and "sign out everywhere after a password change" work. | ADM-02 "secure session cookies"; the `AdminSession` table becomes `RefreshToken` |
| D3 | **Home slider and page text are static** in the frontend (images and copy in the code), not in the database. | HOME-01, HOME-02, HOME-07, ABT-02, CNT-02, ADM-40 "editable from the dashboard"; `HeroSlide` and `Page` tables removed |
| D4 | **No contact form.** Contact is through a WhatsApp button (plus call). | CNT-03, ADM-43, ADM-51 inbox; `ContactMessage` table removed |
| D5 | **Services stay dynamic.** The admin adds any new service (category) and its items, prices and rules from the dashboard without code changes. Each category picks one of the five booking modes (§7). | Confirms §7.1 |

Settings (WhatsApp number, phone, social links, map pin) stay in the database, so the client's real details (CNT-04) can be filled in from the dashboard without a code change.

### 16.1 Still open
- Real contact details: social media links, email, office address and map pin (CNT-04).
- Domain and hosting (§17).
- Approval of the default cancellation-policy text (BKG-06).

---

## 17. Technology (to be decided)
The client will specify the front-end, back-end, database, hosting and deployment approach in the next step. This section will then record:
- The front-end framework and styling approach (must support RTL and i18n well)
- The back-end / API and database
- Media storage and video hosting
- The authentication approach for the dashboard
- The payment integration design (Paymob / Fawry adapters)
- Hosting, domain, CI/CD and backups

---

## 18. Glossary
| Term | Meaning |
|---|---|
| Category | A type of service (Hotels, Apartments, Safari…). Created by the admin. |
| Item | One bookable or displayable thing in a category (a room type, an apartment, a safari trip…). |
| Booking mode | How a category's items are booked: Stock, Unique unit, Route, Scheduled activity, or Inquiry only. |
| Stock | The quantity of identical units (hotel rooms) available per night. |
| Inquiry only | No online booking. The customer is sent to WhatsApp. |
| مصيف (masyaf) | Summer holiday season / summer resort stay. |
| Admin / Dashboard | The owner's private management area at a hidden URL. |
