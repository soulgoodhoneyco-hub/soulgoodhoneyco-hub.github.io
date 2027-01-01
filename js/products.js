/* Soul Good Honey — the product list for the showcase.
 * To add a new honey: add one entry below, put its jar renders in assets/img/jars/<id>-jar-{800,1200,1800}.webp
 * and its gallery pictures in assets/img/gallery/<name>-{640,1280}.webp (made with tools/gallery.py).
 * Prices are the MRP, never above it. 'confirm' shows a note under the description (leave it empty on the live site).
 */
window.SG_WHATSAPP = '919143269152';
/* Razorpay: put each honey's payment-page link in its `pay:` field below (empty = the "Pay online" button stays hidden).
 * Links look like https://rzp.io/... Never put a Razorpay secret key anywhere in this site. */
window.SG_TRIO_PAY = 'https://rzp.io/rzp/RK1KMW7';
window.SG_PRODUCTS = [
  {
    id: 'sidr',
    name: 'Sidr Honey',
    word: 'SIDR',
    price: 599,
    weight: '250 g',
    copy: 'Sidr Honey, harvested from Sidr trees, with a rich, deep flavour and a warm amber colour.',
    confirm: '',
    pay: 'https://rzp.io/rzp/pqmbvuS0',                 // Razorpay payment-page link (empty = hidden)
    facts: ['Pure', 'Natural', 'Uncompromised', '250 g glass jar'],
    colour: '#f4d41f',       // label yellow, used for the soft glow behind the jar
    word_colour: '#efbf12',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Sidr Honey, 250 g glass jar with a yellow label',
    gallery: [],
  },
  {
    id: 'wild',
    name: 'Wild Honey',
    word: 'WILD',
    price: 299,
    weight: '250 g',
    copy: 'Wild Honey, harvested from forest areas, with the fragrance of wildflowers and a golden colour.',
    confirm: '',
    pay: 'https://rzp.io/rzp/o9wk0sS',                 // Razorpay payment-page link (empty = hidden)
    facts: ['Pure', 'Natural', 'Uncompromised', '250 g glass jar'],
    colour: '#2f7a45',
    word_colour: '#0f4825',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Wild Honey, 250 g glass jar with a green label',
    gallery: [],
  },
  {
    id: 'puttu',
    name: 'Puttu Honey',
    word: 'PUTTU',
    price: 310,
    weight: '250 g',
    copy: 'Puttu Honey, made by bees that nest in earth mounds in forest areas. Pure and natural, a slow golden pour for warm pancakes, fresh fruit or a spoonful from the jar.',
    confirm: '',
    pay: 'https://rzp.io/rzp/UxAnnJ4',                 // Razorpay payment-page link (empty = hidden)
    facts: ['Pure', 'Natural', 'Uncompromised', '250 g glass jar'],
    colour: '#c9a43a',
    word_colour: '#121210',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Puttu Honey, 250 g glass jar with a black and gold label',
    gallery: [],
  },
  {
    id: 'litchi',
    name: 'Litchi Honey',
    word: 'LITCHI',
    price: 480,              // = the MRP on the label; Alan to confirm before publishing
    weight: '250 g',
    copy: 'Litchi Honey, made from the nectar of litchi blossoms in northern India, with a delicate flavour and a gentle, light colour. pure and natural, in a 250 g glass jar.',
    confirm: '',
    pay: 'https://rzp.io/rzp/ds4UyN7s',                 // Razorpay payment-page link (empty = hidden)
    facts: ['Pure', 'Natural', 'Uncompromised', '250 g glass jar'],
    colour: '#d51f2c',       // label red, used for the soft glow behind the jar
    word_colour: '#a8121e',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Litchi Honey, 250 g glass jar with a red label',
    gallery: [],
  },
  {
    id: 'black-forest',
    name: 'Black Forest Honey',
    word: 'FOREST',
    price: 571,
    weight: '250 g',
    copy: "Black Forest Honey in a 250 g glass jar. Ingredients: honey. Best before 18 months from the date of packing.",
    confirm: '',
    pay: 'https://rzp.io/rzp/52FHtFeq',                 // Razorpay payment-page link (empty = hidden)
    facts: ['Pure', 'Natural', 'Uncompromised', '250 g glass jar'],
    colour: '#b88b36',
    word_colour: '#171717',
    jar: { w: 1675, h: 2260 },
    alt: "Soul Good Black Forest Honey, 250 g glass jar with a black label with gold lettering and a forest drawing",
    gallery: [],
  },
  {
    id: 'garlic',
    category: 'Value Added Products',
    name: 'Garlic Honey',
    word: 'GARLIC',
    inside: 'Garlic cloves dipped in honey.',
    price: 449,
    weight: '250 g',
    copy: "Garlic Honey: real garlic cloves inside honey, in a 250 g glass jar.",
    confirm: '',
    pay: 'https://rzp.io/rzp/EPcP60D',                 // Razorpay payment-page link (empty = hidden)
    facts: ["Garlic & honey", "250 g glass jar"],
    colour: '#8fae6b',
    word_colour: '#34213d',
    jar: { w: 1675, h: 2260 },
    alt: "Soul Good Garlic Honey, 250 g glass jar with a sage green label with garlic drawings",
    gallery: [],
  },
  {
    id: 'ginger',
    category: 'Value Added Products',
    name: 'Ginger Honey',
    word: 'GINGER',
    inside: 'Sliced ginger dipped in honey.',
    price: 449,
    weight: '250 g',
    copy: "Ginger Honey: tiny sliced ginger pieces inside honey, in a 250 g glass jar.",
    confirm: '',
    pay: 'https://rzp.io/rzp/7cG2JKFf',                 // Razorpay payment-page link (empty = hidden)
    facts: ["Ginger & honey", "250 g glass jar"],
    colour: '#d95a1b',
    word_colour: '#8a3210',
    jar: { w: 1675, h: 2260 },
    alt: "Soul Good Ginger Honey, 250 g glass jar with an orange label with ginger drawings",
    gallery: [],
  },
  {
    id: 'amla',
    category: 'Value Added Products',
    name: 'Amla Honey',
    word: 'AMLA',
    inside: 'Amla dipped in honey.',
    price: 499,              // = the MRP on the label (confirmed by Alan)
    weight: '400 g',
    copy: 'Amla Honey (Then Nellikka): whole amla dipped in honey, prepared with kalkandam and sugar, in a 400 g glass jar. Packed in Kerala.',
    confirm: '',
    pay: 'https://rzp.io/rzp/RnX7BW4',                 // Razorpay payment-page link (empty = hidden)
    facts: ['Amla & honey', 'Then Nellikka', '400 g glass jar'],
    colour: '#c6a04a',       // label gold, used for the soft glow behind the jar
    word_colour: '#1f3d2b',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Amla Honey, 400 g glass jar with a white and gold label',
    gallery: [],
  },
];

/* gallery pictures (from tools/gallery.py), as  'name': { w, h, alt }  */
window.SG_GALLERY = {};   // none for now: the earlier pictures showed the old label wording
