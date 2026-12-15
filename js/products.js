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
    facts: ['Pure', 'Natural', 'Unadulterated', '250 g glass jar'],
    colour: '#f4d41f',       // label yellow, used for the soft glow behind the jar
    word_colour: '#efbf12',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Sidr Honey, 250 g glass jar with a yellow label',
    gallery: ['sidr-leaves', 'sidr-dipper'],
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
    facts: ['Pure', 'Natural', 'Unadulterated', '250 g glass jar'],
    colour: '#2f7a45',
    word_colour: '#0f4825',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Wild Honey, 250 g glass jar with a green label',
    gallery: ['wild-bear'],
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
    facts: ['Pure', 'Natural', 'Unadulterated', '250 g glass jar'],
    colour: '#c9a43a',
    word_colour: '#121210',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Puttu Honey, 250 g glass jar with a black and gold label',
    gallery: ['puttu-meadow'],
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
    facts: ['Pure', 'Natural', 'Unadulterated', '250 g glass jar'],
    colour: '#d51f2c',       // label red, used for the soft glow behind the jar
    word_colour: '#a8121e',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Litchi Honey, 250 g glass jar with a red label',
    gallery: ['litchi-billboard'],
  },
  {
    id: 'amla',
    name: 'Amla Honey',
    word: 'AMLA',
    price: 499,              // = the MRP on the label (confirmed by Alan)
    weight: '400 g',
    copy: 'Amla Honey (Then Nellikka): amla prepared with honey, kalkandam and sugar, in a 400 g glass jar. Packed in Kerala.',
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

/* gallery pictures (from tools/gallery.py: label side panels softened, watermark removed) */
window.SG_GALLERY = {
  'sidr-leaves':  { w: 1024, h: 1280, alt: 'Soul Good Sidr Honey jar resting on a bed of green leaves in sunlight' },
  'sidr-dipper':  { w: 960, h: 1280, alt: 'Soul Good Sidr Honey jar on a stone ledge, honey dripping from a wooden dipper onto ice cream' },
  'wild-bear':    { w: 928, h: 1152, alt: 'A bear cub hugging a jar of Soul Good Wild Honey on a mossy forest floor' },
  'puttu-meadow': { w: 928, h: 1152, alt: 'Soul Good Puttu Honey jar in a sunny meadow with a ladybird on the lid' },
  'trio-honey':   { w: 1024, h: 1280, alt: 'Soul Good Wild, Sidr and Puttu Honey jars lying in a pool of golden honey' },
  'litchi-billboard': { w: 1254, h: 1254, alt: 'Soul Good Litchi Honey jar on a large red billboard with fresh litchis and a honey dipper' },
  'trio-wood':    { w: 1280, h: 537, alt: 'Soul Good Puttu, Sidr and Wild Honey jars on a wooden slice with drips of honey' },
};
