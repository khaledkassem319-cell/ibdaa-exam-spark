export const DEFAULT_SETTINGS = {
  siteName: "منصة مدرسة ريادة الأعمال للتميز والإبداع",
  schoolName: "مدارس ريادة الأعمال",
  schoolNameEn: "BILINGUAL SCHOOLS OF ENTREPRENEURSHIP",
  tagline: "ثنائية اللغة",
  logoUrl: "",
  heroTitle: "منصة مدرسة ريادة الأعمال للتميز والإبداع",
  heroSubtitle:
    "طريقك المتكامل للتفوق في اختبارات نافس والقدرات العامة والاختبارات المركزية والتحصيلي — بنك أسئلة شامل، اختبارات محاكية، وتحليل دقيق لأدائك.",
  phone: "",
  email: "",
  whatsapp: "",
  address: "",
  footerNote: "جميع الحقوق محفوظة لمدارس ريادة الأعمال ثنائية اللغة",
};

export type SiteSettings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof SiteSettings;