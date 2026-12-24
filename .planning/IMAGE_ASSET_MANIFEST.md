# Twiggy Genie — Food Image Asset Manifest (Initial 36 Assets)

**Purpose:** Map 18 restaurant hero images and 18 signature dish images to existing Prisma seed records (`Restaurant.imagePath` and `Dish.imagePath`).  
**CSP Compatibility:** All paths live under `public/images/...` (served from `'self'`), keeping `img-src 'self' data:` in `next.config.ts` strict.  
**Visual Style:** Warm natural daylight, matte ceramic/brass/stoneware tableware, editorial overhead or 45-degree food photography matching Twiggy Genie's ivory (`#FAF7F2`), forest green (`#1B4332`), and warm amber (`#B45309`) palette. No watermarks, logos, or copyrighted brand props.

---

## 1. Restaurant Hero Images (18 Assets — 13 Present as `.jpg`, 5 Pending)

- **Target Dimensions:** `1248×832` (`3:2` aspect ratio, `.jpg` generated; `.webp` optional later)
- **Directory:** `public/images/restaurants/`

| # | `imagePath` (Stable Filename) | Restaurant Name (`slug`) | City | Subject & Composition | Aspect Ratio | Status |
|---|---|---|---|---|---|---|
| 1 | `/images/restaurants/koramangala-hearth-kitchen.jpg` | Koramangala Hearth (`koramangala-hearth-kitchen`) | Bengaluru | Warm wood-fired bistro table spread with cast-iron skillet, sourdough, and herb oil, 45° editorial angle | 3:2 | **Present (`.jpg`)** |
| 2 | `/images/restaurants/malleswaram-tiffin-room.jpg` | Malleswaram Tiffin Room (`malleswaram-tiffin-room`) | Bengaluru | Traditional South Indian brass tiffin table with banana leaf, chutneys, and stainless steel filter coffee davara | 3:2 | **Present (`.jpg`)** |
| 3 | `/images/restaurants/sattvic-bistro-indiranagar.jpg` | Sattvic Bistro (`sattvic-bistro-indiranagar`) | Bengaluru | Serene sunlit stoneware spread of sattvic dosas, coconut chutney, and brass bowls on linen | 3:2 | **Present (`.jpg`)** |
| 4 | `/images/restaurants/adyar-leaf-and-grain.jpg` | Adyar Leaf & Grain (`adyar-leaf-and-grain`) | Chennai | Fresh grain bowls, microgreens, and South Indian coastal salads on pale travertine | 3:2 | **Present (`.jpg`)** |
| 5 | `/images/restaurants/besant-nagar-bay-kitchen.jpg` | Besant Nagar Bay Kitchen (`besant-nagar-bay-kitchen`) | Chennai | Chettinad coastal seafood table with clay-pot curry, curry leaves, and black peppercorn garnish | 3:2 | **Present (`.jpg`)** |
| 6 | `/images/restaurants/mylapore-annam-house.jpg` | Mylapore Annam House (`mylapore-annam-house`) | Chennai | Heritage Tamil brass-thali dining setup with steamed pongal, sambar, and banana leaf | 3:2 | **Present (`.jpg`)** |
| 7 | `/images/restaurants/dilli-rasoi-connaught-place.jpg` | Dilli Rasoi (`dilli-rasoi-connaught-place`) | Delhi | North Indian copper-handi spread with tandoori flatbreads, cream-swirled dal, and charred lime | 3:2 | **Present (`.jpg`)** |
| 8 | `/images/restaurants/hauz-khas-green-table.jpg` | Hauz Khas Green Table (`hauz-khas-green-table`) | Delhi | Bright botanical café table with millet bowls, kokum cooler, and ceramic plates | 3:2 | **Present (`.jpg`)** |
| 9 | `/images/restaurants/saket-bakers-and-curry.jpg` | Saket Bakers & Curry (`saket-bakers-and-curry`) | Delhi | Artisanal kulcha bakery board beside spiced chole and pickled shallots, warm morning light | 3:2 | **Present (`.jpg`)** |
| 10 | `/images/restaurants/banjara-satvik-table.jpg` | Banjara Satvik Table (`banjara-satvik-table`) | Hyderabad | Clean Jain & South Indian thali arrangement on matte cream ceramics with fresh curry leaves | 3:2 | **Present (`.jpg`)** |
| 11 | `/images/restaurants/deccan-dastarkhwan-jubilee.jpg` | Deccan Dastarkhwan (`deccan-dastarkhwan-jubilee`) | Hyderabad | Royal Hyderabadi copper lagan with saffron basmati biryani, raita, and brass spoons | 3:2 | **Present (`.jpg`)** |
| 12 | `/images/restaurants/gachibowli-bowl-co.jpg` | Gachibowli Bowl Co. (`gachibowli-bowl-co`) | Hyderabad | Modern protein-and-grain bowls with citrus iced tea on minimalist slate | 3:2 | **Present (`.jpg`)** |
| 13 | `/images/restaurants/bandra-coastal-table.jpg` | Bandra Coastal Table (`bandra-coastal-table`) | Mumbai | Konkani coastal spread with terracotta curry bowl, sol kadhi, and toasted rice bhakri | 3:2 | **Present (`.jpg`)** |
| 14 | `/images/restaurants/colaba-soy-wok.jpg` | Colaba Soy & Wok (`colaba-soy-wok`) | Mumbai | Pan-Asian stoneware bowls with glazed tofu, sesame seeds, and bamboo steamer | 3:2 | **Pending (`EditorialPlaceholder` fallback)** |
| 15 | `/images/restaurants/shree-vardhman-dining-dadar.jpg` | Shree Vardhman Dining (`shree-vardhman-dining-dadar`) | Mumbai | Traditional Gujarati Jain dining thali in hammered steel katoris with khichdi and dhokla | 3:2 | **Pending (`EditorialPlaceholder` fallback)** |
| 16 | `/images/restaurants/baner-spice-and-grain.jpg` | Baner Spice & Grain (`baner-spice-and-grain`) | Pune | Contemporary Indian grill table with charred tikka bowls, mint chutney, and warm flatbread | 3:2 | **Pending (`EditorialPlaceholder` fallback)** |
| 17 | `/images/restaurants/deccan-wada-kitchen.jpg` | Deccan Wada Kitchen (`deccan-wada-kitchen`) | Pune | Maharashtrian courtyard-style wooden table with multigrain thalipeeth, white butter, and thecha | 3:2 | **Pending (`EditorialPlaceholder` fallback)** |
| 18 | `/images/restaurants/koregaon-park-bistro.jpg` | Koregaon Park Bistro (`koregaon-park-bistro`) | Pune | European-Indian brunch table with brioche toast, cold brew coffee, and linen napkin | 3:2 | **Pending (`EditorialPlaceholder` fallback)** |

---

## 2. Signature Dish Images (18 Assets — One per Restaurant)

- **Target Dimensions:** `800×800` (`1:1` aspect ratio, `.webp`, `< 90 KB`)
- **Directory:** `public/images/dishes/`

| # | `imagePath` (Stable Filename) | Dish Name (`slug`) | Restaurant (`city`) | Subject & Composition | Aspect Ratio | Sourcing |
|---|---|---|---|---|---|---|
| 19 | `/images/dishes/bengaluru-family-roast-feast.webp` | Family Hearth Feast (Serves 4) (`bengaluru-family-roast-feast`) | Koramangala Hearth (`bengaluru`) | Overhead shot of roasted herb chicken, charred vegetables, and hearth breads on a sharing platter | 1:1 | AI-generated |
| 20 | `/images/dishes/heritage-coffee-combo.webp` | Degree Filter Coffee Flask (`heritage-coffee-combo`) | Malleswaram Tiffin Room (`bengaluru`) | Frothy South Indian filter coffee poured into brass davara-tumbler beside coffee beans | 1:1 | AI-generated |
| 21 | `/images/dishes/jain-ghee-roast-dosa.webp` | Jain Ghee Roast Dosa (`jain-ghee-roast-dosa`) | Sattvic Bistro (`bengaluru`) | Crisp golden-brown cone/folded ghee roast dosa on banana leaf with coconut & tomato chutneys | 1:1 | AI-generated |
| 22 | `/images/dishes/sesame-noodle-salad.webp` | Chilled Sesame Rice Noodle Bowl (`sesame-noodle-salad`) | Adyar Leaf & Grain (`chennai`) | Delicate rice noodles tossed with julienned cucumber, toasted sesame, and herbs in ceramic bowl | 1:1 | AI-generated |
| 23 | `/images/dishes/madras-meen-kuzhambu.webp` | Madras Meen Kuzhambu (`madras-meen-kuzhambu`) | Besant Nagar Bay Kitchen (`chennai`) | Tangy tamarind-spiced fish curry in dark clay pot garnished with crisp curry leaves | 1:1 | AI-generated |
| 24 | `/images/dishes/jain-ven-pongal.webp` | Jain Ghee Ven Pongal (`jain-ven-pongal`) | Mylapore Annam House (`chennai`) | Creamy rice-and-moong pongal topped with roasted cashews, black pepper, and golden ghee | 1:1 | AI-generated |
| 25 | `/images/dishes/dal-makhani-slow-cooked.webp` | Slow-Cooked Dal Makhani (`dal-makhani-slow-cooked`) | Dilli Rasoi (`delhi`) | Rich black-lentil dal makhani in hammered copper bowl with subtle cream swirl and butter | 1:1 | AI-generated |
| 26 | `/images/dishes/jain-millet-khichdi-bowl.webp` | Jain Foxtail Millet Khichdi (`jain-millet-khichdi-bowl`) | Hauz Khas Green Table (`delhi`) | Warm golden foxtail millet khichdi with tempered cumin, ghee, and roasted papad | 1:1 | AI-generated |
| 27 | `/images/dishes/chole-kulche-combo.webp` | Amritsari Chole & Kulcha (`chole-kulche-combo`) | Saket Bakers & Curry (`delhi`) | Crisp flaky tandoori kulcha beside spiced Amritsari chickpeas and green chilli | 1:1 | AI-generated |
| 28 | `/images/dishes/jain-lemon-rice.webp` | Jain Lemon Curry-Leaf Rice (`jain-lemon-rice`) | Banjara Satvik Table (`hyderabad`) | Bright turmeric lemon rice with mustard seeds, roasted peanuts, and curry leaves | 1:1 | AI-generated |
| 29 | `/images/dishes/hyderabadi-dum-chicken-biryani.webp` | Hyderabadi Chicken Dum Biryani (`hyderabadi-dum-chicken-biryani`) | Deccan Dastarkhwan (`hyderabad`) | Fragrant saffron-layered chicken dum biryani with caramelized birista and mint | 1:1 | AI-generated |
| 30 | `/images/dishes/roasted-fish-grain-bowl.webp` | Lemon Pepper Fish Bowl (`roasted-fish-grain-bowl`) | Gachibowli Bowl Co. (`hyderabad`) | Pan-seared lemon-pepper fish fillet over herbed quinoa, charred broccoli, and greens | 1:1 | AI-generated |
| 31 | `/images/dishes/malvani-surmai-curry.webp` | Malvani Surmai Curry (`malvani-surmai-curry`) | Bandra Coastal Table (`mumbai`) | Vibrant coconut-red chilli Malvani kingfish curry in stoneware bowl with steamed rice | 1:1 | AI-generated |
| 32 | `/images/dishes/crispy-tofu-sesame-bowl.webp` | Crispy Tofu Sesame Bowl (`crispy-tofu-sesame-bowl`) | Colaba Soy & Wok (`mumbai`) | Golden sesame-crusted tofu cubes over sticky rice, bok choy, and scallions | 1:1 | AI-generated |
| 33 | `/images/dishes/classic-jain-dal-khichdi.webp` | Jain Moong Dal Khichdi (`classic-jain-dal-khichdi`) | Shree Vardhman Dining (`mumbai`) | Comforting yellow moong dal khichdi in brass katori with pure ghee and lime wedge | 1:1 | AI-generated |
| 34 | `/images/dishes/chicken-tikka-bowl.webp` | Charred Chicken Tikka Bowl (`chicken-tikka-bowl`) | Baner Spice & Grain (`pune`) | Tandoor-charred chicken tikka pieces over spiced rice with mint-coriander drizzle | 1:1 | AI-generated |
| 35 | `/images/dishes/jain-moong-thalipeeth.webp` | Jain Multigrain Thalipeeth (`jain-moong-thalipeeth`) | Deccan Wada Kitchen (`pune`) | Crisp griddled multigrain thalipeeth flatbread topped with white butter and curd bowl | 1:1 | AI-generated |
| 36 | `/images/dishes/truffle-egg-brioche.webp` | Soft-Scrambled Egg Brioche (`truffle-egg-brioche`) | Koregaon Park Bistro (`pune`) | Velvety soft-scrambled eggs on toasted golden brioche with chives and cracked pepper | 1:1 | AI-generated |
