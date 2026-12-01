/* Soul Good Honey — the product list for the showcase.
 * To add a new honey: add one entry below, put its jar renders in assets/img/jars/<id>-jar-{800,1200,1800}.webp
 * and its gallery pictures in assets/img/gallery/<name>-{640,1280}.webp (made with tools/gallery.py).
 * Prices are the MRP, never above it. 'confirm' shows a note under the description (leave it empty on the live site).
 */
window.SG_WHATSAPP = '919143269152';
/* Razorpay: put each honey's payment-page link in its `pay:` field below (empty = the "Pay online" button stays hidden).
 * Links look like https://rzp.io/... Never put a Razorpay secret key anywhere in this site. */
window.SG_TRIO_PAY = '';
window.SG_PRODUCTS = [
  {
    id: 'sidr',
    name: 'Sidr Honey',
    word: 'SIDR',
    price: 599,
    weight: '250 g',
    copy: 'Deep-gold honey from the blossoms of the Sidr tree, rich and slow to leave the spoon.',
    confirm: '',
    pay: '',                 // Razorpay payment-page link (empty = hidden)
    facts: ['100% Raw', 'Unfiltered', 'Natural', '250 g glass jar'],
    colour: '#f4d41f',       // label yellow, used for the soft glow behind the jar
    word_colour: '#efbf12',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Sidr Honey, 250 g glass jar with a yellow label',
    gallery: ['sidr-leaves', 'sidr-dipper', 'trio-honey', 'trio-wood'],
  },
  {
    id: 'wild',
    name: 'Wild Honey',
    word: 'WILD',
    price: 299,
    weight: '250 g',
    copy: 'Wild Honey, golden and untamed as a forest morning, jarred just as nature made it, with nothing added.',
    confirm: '',
    pay: '',                 // Razorpay payment-page link (empty = hidden)
    facts: ['100% Raw', 'Unfiltered', 'Natural', '250 g glass jar'],
    colour: '#2f7a45',
    word_colour: '#0f4825',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Wild Honey, 250 g glass jar with a green label',
    gallery: ['wild-bear', 'trio-honey', 'trio-wood'],
  },
  {
    id: 'puttu',
    name: 'Puttu Honey',
    word: 'PUTTU',
    price: 310,
    weight: '250 g',
    copy: 'Puttu Honey, raw and unfiltered, a slow golden pour for warm pancakes, fresh fruit or a quiet spoonful straight from the jar.',
    confirm: '',
    pay: '',                 // Razorpay payment-page link (empty = hidden)
    facts: ['100% Raw', 'Unfiltered', 'Natural', '250 g glass jar'],
    colour: '#c9a43a',
    word_colour: '#121210',
    jar: { w: 1675, h: 2260 },
    alt: 'Soul Good Puttu Honey, 250 g glass jar with a black and gold label',
    gallery: ['puttu-meadow', 'trio-honey', 'trio-wood'],
  },
];

/* gallery pictures (from tools/gallery.py: label side panels softened, watermark removed) */
window.SG_GALLERY = {
  'sidr-leaves':  { w: 1024, h: 1280, alt: 'Soul Good Sidr Honey jar resting on a bed of green leaves in sunlight' },
  'sidr-dipper':  { w: 960, h: 1280, alt: 'Soul Good Sidr Honey jar on a stone ledge, honey dripping from a wooden dipper onto ice cream' },
  'wild-bear':    { w: 928, h: 1152, alt: 'A bear cub hugging a jar of Soul Good Wild Honey on a mossy forest floor' },
  'puttu-meadow': { w: 928, h: 1152, alt: 'Soul Good Puttu Honey jar in a sunny meadow with a ladybird on the lid' },
  'trio-honey':   { w: 1024, h: 1280, alt: 'Soul Good Wild, Sidr and Puttu Honey jars lying in a pool of golden honey' },
  'trio-wood':    { w: 1280, h: 537, alt: 'Soul Good Puttu, Sidr and Wild Honey jars on a wooden slice with drips of honey' },
};
