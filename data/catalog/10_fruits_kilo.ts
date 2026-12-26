import { type SourceCatalogSheet } from './types';

function byGramItem(rawPosPrice: string): {
  price: null;
  pricing_mode: 'by_gram';
  raw_price_text: string;
  needs_review: false;
  review_reason: string;
} {
  return {
    price: null,
    pricing_mode: 'by_gram',
    raw_price_text: rawPosPrice,
    needs_review: false,
    review_reason: `صنف يُباع بالجرام/الوزن (مرجع شاشة الكاشير: ${rawPosPrice}) — يحدد العميل الوزن بالجرام ويحتسب الكاشير السعر النهائي عند السداد.`,
  };
}

export const sheet10FruitsKilo: SourceCatalogSheet = {
  category: {
    slug: 'fruits-by-kilo',
    name_ar: 'فواكة بالكيلو',
    name_en: 'Fresh Fruits by Kilo',
    description: 'فواكه طازجة موسمية وعسل بلدي وتمر بالوزن (تحديد الوزن بالجرام واحتساب السعر عند الكاشير).',
    source_image: 'IMG_20261224_201850.jpg',
    sort_order: 10,
  },
  items: [
    // Column 1 (901-912)
    { item_code: '901', name_ar: 'كيلو مانجو طبيعي', ...byGramItem('1.5') },
    { item_code: '902', name_ar: 'كيلو برتقال مغربي', ...byGramItem('1.7') },
    { item_code: '903', name_ar: 'كيلو جوافة', ...byGramItem('1.5') },
    { item_code: '904', name_ar: 'كيلو موز', ...byGramItem('.4') },
    { item_code: '905', name_ar: 'كيلو فراولة', ...byGramItem('1') },
    { item_code: '906', name_ar: 'كيلو افكادو', ...byGramItem('5') },
    { item_code: '907', name_ar: 'كيلو عنبرو (كمثراء)', ...byGramItem('3') },
    { item_code: '908', name_ar: 'كيلو عنب اسود', ...byGramItem('1') },
    { item_code: '909', name_ar: 'كيلو عنب ابيض رازق', ...byGramItem('1.5') },
    { item_code: '910', name_ar: 'كيلو عنب عاصمي', ...byGramItem('.5') },
    { item_code: '911', name_ar: 'كيلو تفاح يمني', ...byGramItem('.8') },
    { item_code: '912', name_ar: 'كيلو تفاح احمر', ...byGramItem('5') },
    // Column 2 (913-924)
    { item_code: '913', name_ar: 'كيلو تفاح اخظر', ...byGramItem('5') },
    { item_code: '914', name_ar: 'كيلو تفاح سكري', ...byGramItem('5') },
    { item_code: '915', name_ar: 'كيلو كيوي', ...byGramItem('3') },
    { item_code: '916', name_ar: 'كيلو شمام', ...byGramItem('.4') },
    { item_code: '917', name_ar: 'كيلو حبحب بطيخ', ...byGramItem('1') },
    { item_code: '918', name_ar: 'كيلو خوخ', ...byGramItem('3') },
    { item_code: '919', name_ar: 'كيلو بخارة (عنجاص)', ...byGramItem('3') },
    { item_code: '920', name_ar: 'كيلو بلس', ...byGramItem('1.5') },
    { item_code: '921', name_ar: 'كيلو رمان', ...byGramItem('1') },
    { item_code: '922', name_ar: 'كيلو زنجبيل اخظر', ...byGramItem('2.5') },
    { item_code: '923', name_ar: 'كيلو مشمش برقوق', ...byGramItem('3.5') },
    { item_code: '924', name_ar: 'حبة اناناس او كيلو اناناس', price: 2500, pricing_mode: 'fixed' },
    // Column 3 (925-936)
    { item_code: '925', name_ar: 'كيلو كرز', ...byGramItem('8') },
    { item_code: '926', name_ar: 'كيلو بلح مناصيف', ...byGramItem('.8') },
    { item_code: '927', name_ar: 'كيلو توت بري', ...byGramItem('6') },
    { item_code: '928', name_ar: 'كيلو يوسفي', ...byGramItem('.75') },
    { item_code: '929', name_ar: 'كيلو مغربي يمني', ...byGramItem('1.5') },
    { item_code: '930', name_ar: 'كيلو عسل بلدي رقم واحد', ...byGramItem('50') },
    { item_code: '931', name_ar: 'كيلو تفاح ابيض', ...byGramItem('4.5') },
    { item_code: '932', name_ar: 'كيلو مانجو قلب الثور', ...byGramItem('1') },
    { item_code: '933', name_ar: 'فرسك يمني (خوخ)', ...byGramItem('1.7') },
    { item_code: '934', name_ar: 'عرض اليوم فواكة', ...byGramItem('.5') },
    { item_code: '935', name_ar: 'عمب الفلفل', ...byGramItem('.5') },
    { item_code: '936', name_ar: 'عسل ابيض صوري رقم واحد', ...byGramItem('73.33') },
    // Column 4 (937)
    { item_code: '937', name_ar: 'كيلو تمر', ...byGramItem('1.7') },
  ],
};
