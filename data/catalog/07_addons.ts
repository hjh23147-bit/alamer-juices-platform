import { type SourceCatalogSheet } from './types';

export const sheet07Addons: SourceCatalogSheet = {
  category: {
    slug: 'addons-extras',
    name_ar: 'إضافة',
    name_en: 'Add-ons & Extras',
    description: 'الإضافات الاختيارية والسمبوسة والعسل البلدي وعلب المكسرات والزبيب والكاجو والخدمات.',
    source_image: 'IMG_20261224_201844.jpg',
    sort_order: 7,
  },
  items: [
    // Column 1 (500, 807, 801-806, 808-811)
    { item_code: '500', name_ar: 'عنب مع عنبرود دبل', price: 900 },
    { item_code: '807', name_ar: 'كيس ثلج', price: 500 },
    { item_code: '801', name_ar: 'اضافة سائل', price: 100 },
    { item_code: '802', name_ar: 'اضافة كرافت', price: 100 },
    { item_code: '803', name_ar: 'اضافة حلاوى', price: 50 },
    { item_code: '804', name_ar: 'اضافة مالح', price: 50 },
    { item_code: '805', name_ar: 'اضافة مايونيز', price: 50 },
    { item_code: '806', name_ar: 'روتي موكا اسمر', price: 150 },
    { item_code: '808', name_ar: 'قلص دبل', price: 50 },
    { item_code: '809', name_ar: 'اضافي جام', price: 50 },
    { item_code: '810', name_ar: 'حبه دراجون', price: 1300 },
    { item_code: '811', name_ar: 'صحن زيتون', price: 200 },
    // Column 2 (812-822; note 818 at bottom)
    { item_code: '812', name_ar: 'سمبوسه بالدقة', price: 100 },
    { item_code: '813', name_ar: 'سمبوسة بالجبن', price: 100 },
    { item_code: '814', name_ar: 'سمبوسه بالحمه', price: 100 },
    { item_code: '815', name_ar: 'عسل بلدي', price: 500 },
    { item_code: '816', name_ar: 'خدمة', price: 100 },
    { item_code: '817', name_ar: 'اضافة حليب', price: 100 },
    { item_code: '819', name_ar: 'علبة كاجو', price: 300 },
    { item_code: '820', name_ar: 'اضافة نوتلاء', price: 200 },
    { item_code: '821', name_ar: 'خدمة توصيل', price: 100 },
    { item_code: '822', name_ar: 'بكس عصير', price: 1000 },
    { item_code: '818', name_ar: 'علبة زبيب', price: 300 },
  ],
};
