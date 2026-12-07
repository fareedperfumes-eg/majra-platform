/** مشاهد ثلاثية الأبعاد: ٦ ملفات WebGL مكتوبة يدويًا، كل واحد يُركَّب على عنصر بيانات المشهد. */
export type Scene3D = { slug: string; title: string; blurb: string; file: string };

export const scenes: Scene3D[] = [
  {
    "slug": "hero",
    "title": "مقطع القناة",
    "blurb": "قطاع قناة مفتوحة بمنسوب ماء محسوب من معادلة مانينغ: التصرف 10.10 م³/ث على عمق 1.80 م بعرض قاع 5.00 م وميل جانب 1:1.5.",
    "file": "hero3d-host.html"
  },
  {
    "slug": "dam",
    "title": "السد",
    "blurb": "مقطع سد ثقالي: منشأ 22.00 م وقمة 62.00 م وعتبة مفيض 54.00 م، والتصرف من Q = C·L·H^1.5.",
    "file": "dam3d-host.html"
  },
  {
    "slug": "pump",
    "title": "الطلمبة",
    "blurb": "طلمبة طاردة مركزية على نقطة تشغيل هي تقاطع منحنى الطلمبة مع منحنى الشبكة، لا نقطة مختارة.",
    "file": "pump3d-host.html"
  },
  {
    "slug": "well",
    "title": "البئر",
    "blurb": "بئر مضخوخ ومخروط هبوطه من حل تايس غير المستقر: الهبوط عند البئر والنصف قطر المؤثر محسوبان من نفس الحل الذي تقرأه المحاكاة ثنائية الأبعاد.",
    "file": "well3d-host.html"
  },
  {
    "slug": "network",
    "title": "شبكة الري",
    "blurb": "محطة طلمبات وخط رئيسي وثلاث نقاط سحب، بمعادلة هازن-ويليامز وضغط خدمة أدنى 20.0 م عند كل نقطة.",
    "file": "network3d-host.html"
  },
  {
    "slug": "drain",
    "title": "الصرف",
    "blurb": "مصفاة متوازية تحت منسوب ماء هابط، بحل هوخودت: المسافة بين المصافي محسوبة لا مختارة.",
    "file": "drain3d-host.html"
  }
];

export const sceneBySlug = (slug: string) => scenes.find((s) => s.slug === slug);
