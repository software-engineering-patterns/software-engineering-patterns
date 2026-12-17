// UI chrome strings (not page content): header, footer, navigation, and
// aria labels. Page content is Markdown per locale under ../locales/. A
// translated locale adds a partial override to OVERRIDES; ui() deep-merges
// it onto en, so a missing key never renders as undefined.
const en = {
  skipToContent: 'Skip to main content',
  brand: 'Software Engineering Patterns',
  brandAria: 'Software Engineering Patterns home',
  nav: {
    home: 'Home',
    patterns: 'Patterns',
    categories: 'Categories',
    kinds: 'Kinds',
    github: 'GitHub',
    ariaLabel: 'Main'
  },
  home: {
    eyebrow: '{count} entries in {categories} categories',
    headline: 'Software Engineering Patterns',
    intro:
      'Patterns, principles, anti-patterns, code smells, and refactorings, explained one per page, with TypeScript examples, guidance on when to use each one and when to not use it, and references.',
    browse: 'Browse all patterns',
    categories: 'Categories',
    kinds: 'Kinds of entry',
    about: 'About this site',
    translations: 'Translations: '
  },
  kinds: {
    pattern: { one: 'Pattern', many: 'Patterns', text: 'Named solutions to recurring problems in a context.' },
    principle: { one: 'Principle', many: 'Principles', text: 'Broad guidelines that apply across many designs.' },
    'anti-pattern': { one: 'Anti-pattern', many: 'Anti-patterns', text: 'Tempting responses to a problem that backfire.' },
    'code-smell': { one: 'Code smell', many: 'Code smells', text: 'Surface symptoms that hint at a deeper design problem.' },
    refactoring: { one: 'Refactoring', many: 'Refactorings', text: 'Small, behavior-preserving improvements to existing code.' }
  },
  list: {
    title: 'All patterns',
    intro: 'Every entry in the catalog, grouped by category. Type to filter by name, alias, or summary.',
    filterPlaceholder: 'Filter entries…',
    filterAriaLabel: 'Filter entries',
    allKinds: 'All kinds',
    noMatches: 'No entries match this filter.',
    entries: 'entries'
  },
  kindPage: { count: '{count} entries.' },
  search: {
    ariaLabel: 'Search results',
    heading: 'Search: {query}',
    failed: 'The search index could not be loaded.',
    searching: 'Searching…',
    none: 'No results for “{query}”.',
    back: 'Back to the home page',
    one: '{count} result',
    many: '{count} results'
  },
  entry: {
    category: 'Category',
    kind: 'Kind',
    alsoKnownAs: 'Also known as',
    editOnGitHub: 'Edit this page on GitHub'
  },
  sidebar: {
    ariaLabel: 'Categories',
    filterPlaceholder: 'Filter this category…',
    filterAriaLabel: 'Filter entries in this category'
  },
  pager: { ariaLabel: 'Entry navigation' },
  breadcrumb: { ariaLabel: 'Breadcrumb' },
  pickerBar: {
    link: 'Links',
    search: 'Search',
    searchInput: 'Search the site',
    searchSubmit: 'Search',
    theme: 'Theme',
    locale: 'Language',
    textSize: 'Text size',
    share: 'Share',
    copyLink: 'Copy link',
    copied: 'Copied'
  },
  pickerLinks: {
    home: 'Home',
    source: 'Source on GitHub',
    issues: 'Report an issue',
    llms: 'Index for AI agents (llms.txt)',
    designPatterns: 'Software design pattern (Wikipedia)',
    architecturalPatterns: 'Architectural pattern (Wikipedia)',
    antiPatterns: 'Anti-pattern (Wikipedia)'
  },
  footer: {
    byline: 'Led by {author}.',
    authorLabel: 'Joel Parker Henderson',
    about: 'An encyclopedia of software engineering patterns, published under the {org} organization.',
    orgLinkLabel: 'software-engineering-patterns',
    sourceLabel: 'Source',
    patternsLabel: 'All patterns',
    llmsLabel: 'llms.txt'
  }
};

const zh = {
  skipToContent: '跳到主要内容',
  brand: '软件工程模式',
  brandAria: '软件工程模式首页',
  nav: { home: '首页', patterns: '模式', categories: '类别', kinds: '条目类型', github: 'GitHub', ariaLabel: '主导航' },
  home: {
    eyebrow: '{categories} 个类别，共 {count} 个条目',
    headline: '软件工程模式',
    intro: '模式、原则、反模式、代码异味和重构手法，每页讲解一个，配有 TypeScript 示例、何时使用与何时不使用的指导，以及参考文献。',
    browse: '浏览全部模式',
    categories: '类别',
    kinds: '条目类型',
    about: '关于本站',
    translations: '其他语言：'
  },
  kinds: {
    pattern: { one: '模式', many: '模式', text: '针对特定背景下反复出现的问题、有名字的解决方案。' },
    principle: { one: '原则', many: '原则', text: '适用于许多设计的通用指导方针。' },
    'anti-pattern': { one: '反模式', many: '反模式', text: '看似诱人、实则适得其反的问题应对方式。' },
    'code-smell': { one: '代码异味', many: '代码异味', text: '暗示更深层设计问题的表面症状。' },
    refactoring: { one: '重构', many: '重构', text: '对现有代码进行的、保持行为不变的小步改进。' }
  },
  list: {
    title: '全部模式',
    intro: '目录中的全部条目，按类别分组。输入文字可按名称、别名或概要筛选。',
    filterPlaceholder: '筛选条目…',
    filterAriaLabel: '筛选条目',
    allKinds: '全部类型',
    noMatches: '没有符合筛选条件的条目。',
    entries: '个条目'
  },
  kindPage: { count: '共 {count} 个条目。' },
  search: {
    ariaLabel: '搜索结果',
    heading: '搜索：{query}',
    failed: '无法加载搜索索引。',
    searching: '正在搜索…',
    none: '没有找到与“{query}”相关的结果。',
    back: '返回首页',
    one: '{count} 条结果',
    many: '{count} 条结果'
  },
  entry: { category: '类别', kind: '类型', alsoKnownAs: '别名', editOnGitHub: '在 GitHub 上编辑本页' },
  sidebar: { ariaLabel: '类别', filterPlaceholder: '筛选本类别…', filterAriaLabel: '筛选本类别中的条目' },
  pager: { ariaLabel: '条目导航' },
  breadcrumb: { ariaLabel: '导航路径' },
  pickerBar: {
    link: '链接',
    search: '搜索',
    searchInput: '搜索本站',
    searchSubmit: '搜索',
    theme: '主题',
    locale: '语言',
    textSize: '文字大小',
    share: '分享',
    copyLink: '复制链接',
    copied: '已复制'
  },
  pickerLinks: {
    home: '首页',
    source: 'GitHub 上的源代码',
    issues: '报告问题',
    llms: '供 AI 智能体使用的索引（llms.txt）',
    designPatterns: '设计模式（维基百科）',
    architecturalPatterns: '架构模式（维基百科）',
    antiPatterns: '反模式（维基百科）'
  },
  footer: {
    byline: '由 {author} 主持。',
    authorLabel: 'Joel Parker Henderson',
    about: '一部软件工程模式百科，发布于 {org} 组织之下。',
    orgLinkLabel: 'software-engineering-patterns',
    sourceLabel: '源代码',
    patternsLabel: '全部模式',
    llmsLabel: 'llms.txt'
  }
};

const hi = {
  skipToContent: 'मुख्य सामग्री पर जाएँ',
  brand: 'सॉफ़्टवेयर इंजीनियरिंग पैटर्न',
  brandAria: 'सॉफ़्टवेयर इंजीनियरिंग पैटर्न मुखपृष्ठ',
  nav: { home: 'मुखपृष्ठ', patterns: 'पैटर्न', categories: 'श्रेणियाँ', kinds: 'प्रविष्टि के प्रकार', github: 'GitHub', ariaLabel: 'मुख्य' },
  home: {
    eyebrow: '{categories} श्रेणियों में {count} प्रविष्टियाँ',
    headline: 'सॉफ़्टवेयर इंजीनियरिंग पैटर्न',
    intro: 'पैटर्न, सिद्धांत, एंटी-पैटर्न, कोड स्मेल और रीफ़ैक्टरिंग, हर पृष्ठ पर एक, TypeScript उदाहरणों के साथ, यह मार्गदर्शन कि हर एक का उपयोग कब करें और कब न करें, और संदर्भों के साथ।',
    browse: 'सभी पैटर्न देखें',
    categories: 'श्रेणियाँ',
    kinds: 'प्रविष्टि के प्रकार',
    about: 'इस साइट के बारे में',
    translations: 'अनुवाद: '
  },
  kinds: {
    pattern: { one: 'पैटर्न', many: 'पैटर्न', text: 'किसी संदर्भ में बार-बार आने वाली समस्याओं के नामित समाधान।' },
    principle: { one: 'सिद्धांत', many: 'सिद्धांत', text: 'व्यापक दिशानिर्देश जो कई डिज़ाइनों पर लागू होते हैं।' },
    'anti-pattern': { one: 'एंटी-पैटर्न', many: 'एंटी-पैटर्न', text: 'किसी समस्या के लुभावने जवाब जो उलटे पड़ते हैं।' },
    'code-smell': { one: 'कोड स्मेल', many: 'कोड स्मेल', text: 'सतही लक्षण जो किसी गहरी डिज़ाइन समस्या का संकेत देते हैं।' },
    refactoring: { one: 'रीफ़ैक्टरिंग', many: 'रीफ़ैक्टरिंग', text: 'मौजूदा कोड में छोटे, व्यवहार को बनाए रखने वाले सुधार।' }
  },
  list: {
    title: 'सभी पैटर्न',
    intro: 'कैटलॉग की हर प्रविष्टि, श्रेणी के अनुसार समूहित। नाम, उपनाम या सारांश से छाँटने के लिए टाइप करें।',
    filterPlaceholder: 'प्रविष्टियाँ छाँटें…',
    filterAriaLabel: 'प्रविष्टियाँ छाँटें',
    allKinds: 'सभी प्रकार',
    noMatches: 'छँटाई से कोई प्रविष्टि मेल नहीं खाती।',
    entries: 'प्रविष्टियाँ'
  },
  kindPage: { count: '{count} प्रविष्टियाँ।' },
  search: {
    ariaLabel: 'खोज परिणाम',
    heading: 'खोज: {query}',
    failed: 'खोज इंडेक्स लोड नहीं हो सका।',
    searching: 'खोज रहे हैं…',
    none: '“{query}” के लिए कोई परिणाम नहीं मिला।',
    back: 'मुखपृष्ठ पर वापस जाएँ',
    one: '{count} परिणाम',
    many: '{count} परिणाम'
  },
  entry: { category: 'श्रेणी', kind: 'प्रकार', alsoKnownAs: 'अन्य नाम', editOnGitHub: 'इस पृष्ठ को GitHub पर संपादित करें' },
  sidebar: { ariaLabel: 'श्रेणी', filterPlaceholder: 'इस श्रेणी को छाँटें…', filterAriaLabel: 'इस श्रेणी की प्रविष्टियाँ छाँटें' },
  pager: { ariaLabel: 'प्रविष्टि नेविगेशन' },
  breadcrumb: { ariaLabel: 'ब्रेडक्रंब' },
  pickerBar: {
    link: 'लिंक',
    search: 'खोज',
    searchInput: 'इस साइट में खोजें',
    searchSubmit: 'खोजें',
    theme: 'थीम',
    locale: 'भाषा',
    textSize: 'टेक्स्ट का आकार',
    share: 'साझा करें',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया'
  },
  pickerLinks: {
    home: 'मुखपृष्ठ',
    source: 'GitHub पर सोर्स कोड',
    issues: 'समस्या की रिपोर्ट करें',
    llms: 'AI एजेंटों के लिए इंडेक्स (llms.txt)',
    designPatterns: 'डिज़ाइन पैटर्न (विकिपीडिया)',
    architecturalPatterns: 'आर्किटेक्चरल पैटर्न (विकिपीडिया)',
    antiPatterns: 'एंटी-पैटर्न (विकिपीडिया)'
  },
  footer: {
    byline: '{author} द्वारा संचालित।',
    authorLabel: 'Joel Parker Henderson',
    about: 'सॉफ़्टवेयर इंजीनियरिंग पैटर्न का एक विश्वकोश, {org} संगठन के अंतर्गत प्रकाशित।',
    orgLinkLabel: 'software-engineering-patterns',
    sourceLabel: 'सोर्स कोड',
    patternsLabel: 'सभी पैटर्न',
    llmsLabel: 'llms.txt'
  }
};

const ar = {
  skipToContent: 'انتقل إلى المحتوى الرئيسي',
  brand: 'أنماط هندسة البرمجيات',
  brandAria: 'الصفحة الرئيسية لأنماط هندسة البرمجيات',
  nav: { home: 'الرئيسية', patterns: 'الأنماط', categories: 'الفئات', kinds: 'أنواع المدخلات', github: 'GitHub', ariaLabel: 'رئيسي' },
  home: {
    eyebrow: '{count} مدخلًا في {categories} فئة',
    headline: 'أنماط هندسة البرمجيات',
    intro: 'أنماط ومبادئ وأنماط مضادة وروائح شيفرة وعمليات إعادة هيكلة، كلٌّ منها في صفحة، مع أمثلة بلغة TypeScript، وإرشادات حول متى تستخدم كلًّا منها ومتى لا تستخدمه، ومراجع.',
    browse: 'تصفّح كل الأنماط',
    categories: 'الفئات',
    kinds: 'أنواع المدخلات',
    about: 'عن هذا الموقع',
    translations: 'الترجمات: '
  },
  kinds: {
    pattern: { one: 'نمط', many: 'أنماط', text: 'حلول مسمّاة لمشكلات تتكرر في سياق معيّن.' },
    principle: { one: 'مبدأ', many: 'مبادئ', text: 'إرشادات عامة تنطبق على تصميمات كثيرة.' },
    'anti-pattern': { one: 'نمط مضاد', many: 'أنماط مضادة', text: 'إجابات مغرية عن مشكلة تأتي بنتائج عكسية.' },
    'code-smell': { one: 'رائحة شيفرة', many: 'روائح الشيفرة', text: 'أعراض سطحية تشير إلى مشكلة تصميم أعمق.' },
    refactoring: { one: 'إعادة هيكلة', many: 'عمليات إعادة الهيكلة', text: 'تحسينات صغيرة تحافظ على سلوك الشيفرة الموجودة.' }
  },
  list: {
    title: 'كل الأنماط',
    intro: 'كل مدخل في الفهرس، مجمّعًا حسب الفئة. اكتب للتصفية بالاسم أو الاسم البديل أو الملخص.',
    filterPlaceholder: 'صفِّ المدخلات…',
    filterAriaLabel: 'تصفية المدخلات',
    allKinds: 'كل الأنواع',
    noMatches: 'لا توجد مدخلات تطابق التصفية.',
    entries: 'مدخلات'
  },
  kindPage: { count: '{count} مدخلًا.' },
  search: {
    ariaLabel: 'نتائج البحث',
    heading: 'البحث: {query}',
    failed: 'تعذّر تحميل فهرس البحث.',
    searching: 'جارٍ البحث…',
    none: 'لا توجد نتائج لـ«{query}».',
    back: 'العودة إلى الرئيسية',
    one: 'نتيجة واحدة',
    many: '{count} نتيجة'
  },
  entry: { category: 'الفئة', kind: 'النوع', alsoKnownAs: 'أسماء أخرى', editOnGitHub: 'حرّر هذه الصفحة على GitHub' },
  sidebar: { ariaLabel: 'الفئة', filterPlaceholder: 'صفِّ هذه الفئة…', filterAriaLabel: 'تصفية مدخلات هذه الفئة' },
  pager: { ariaLabel: 'التنقل بين المدخلات' },
  breadcrumb: { ariaLabel: 'مسار التنقل' },
  pickerBar: {
    link: 'روابط',
    search: 'بحث',
    searchInput: 'ابحث في هذا الموقع',
    searchSubmit: 'ابحث',
    theme: 'السمة',
    locale: 'اللغة',
    textSize: 'حجم النص',
    share: 'مشاركة',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ'
  },
  pickerLinks: {
    home: 'الرئيسية',
    source: 'الشيفرة المصدرية على GitHub',
    issues: 'الإبلاغ عن مشكلة',
    llms: 'فهرس لوكلاء الذكاء الاصطناعي (llms.txt)',
    designPatterns: 'أنماط التصميم (ويكيبيديا)',
    architecturalPatterns: 'الأنماط المعمارية (ويكيبيديا)',
    antiPatterns: 'الأنماط المضادة (ويكيبيديا)'
  },
  footer: {
    byline: 'يشرف عليه {author}.',
    authorLabel: 'Joel Parker Henderson',
    about: 'موسوعة لأنماط هندسة البرمجيات، منشورة ضمن منظمة {org}.',
    orgLinkLabel: 'software-engineering-patterns',
    sourceLabel: 'الشيفرة المصدرية',
    patternsLabel: 'كل الأنماط',
    llmsLabel: 'llms.txt'
  }
};

const es = {
  skipToContent: 'Saltar al contenido principal',
  brand: 'Patrones de ingeniería de software',
  brandAria: 'Inicio de Patrones de ingeniería de software',
  nav: { home: 'Inicio', patterns: 'Patrones', categories: 'Categorías', kinds: 'Tipos', github: 'GitHub', ariaLabel: 'Principal' },
  home: {
    eyebrow: '{count} entradas en {categories} categorías',
    headline: 'Patrones de ingeniería de software',
    intro: 'Patrones, principios, antipatrones, olores de código y refactorizaciones, explicados uno por página, con ejemplos en TypeScript, orientación sobre cuándo usar cada uno y cuándo no usarlo, y referencias.',
    browse: 'Ver todos los patrones',
    categories: 'Categorías',
    kinds: 'Tipos de entrada',
    about: 'Acerca de este sitio',
    translations: 'Traducciones: '
  },
  kinds: {
    pattern: { one: 'Patrón', many: 'Patrones', text: 'Soluciones con nombre para problemas recurrentes en un contexto.' },
    principle: { one: 'Principio', many: 'Principios', text: 'Pautas generales que aplican a muchos diseños.' },
    'anti-pattern': { one: 'Antipatrón', many: 'Antipatrones', text: 'Respuestas tentadoras a un problema que salen contraproducentes.' },
    'code-smell': { one: 'Olor de código', many: 'Olores de código', text: 'Síntomas superficiales que insinúan un problema de diseño más profundo.' },
    refactoring: { one: 'Refactorización', many: 'Refactorizaciones', text: 'Mejoras pequeñas al código existente que preservan su comportamiento.' }
  },
  list: {
    title: 'Todos los patrones',
    intro: 'Cada entrada del catálogo, agrupada por categoría. Escribe para filtrar por nombre, alias o resumen.',
    filterPlaceholder: 'Filtrar entradas…',
    filterAriaLabel: 'Filtrar entradas',
    allKinds: 'Todos los tipos',
    noMatches: 'Ninguna entrada coincide con este filtro.',
    entries: 'entradas'
  },
  kindPage: { count: '{count} entradas.' },
  search: {
    ariaLabel: 'Resultados de búsqueda',
    heading: 'Búsqueda: {query}',
    failed: 'No se pudo cargar el índice de búsqueda.',
    searching: 'Buscando…',
    none: 'No hay resultados para “{query}”.',
    back: 'Volver a la página de inicio',
    one: '{count} resultado',
    many: '{count} resultados'
  },
  entry: { category: 'Categoría', kind: 'Tipo', alsoKnownAs: 'También conocido como', editOnGitHub: 'Editar esta página en GitHub' },
  sidebar: { ariaLabel: 'Categorías', filterPlaceholder: 'Filtrar esta categoría…', filterAriaLabel: 'Filtrar entradas de esta categoría' },
  pager: { ariaLabel: 'Navegación entre entradas' },
  breadcrumb: { ariaLabel: 'Ruta de navegación' },
  pickerBar: {
    link: 'Enlaces',
    search: 'Buscar',
    searchInput: 'Buscar en el sitio',
    searchSubmit: 'Buscar',
    theme: 'Tema',
    locale: 'Idioma',
    textSize: 'Tamaño del texto',
    share: 'Compartir',
    copyLink: 'Copiar enlace',
    copied: 'Copiado'
  },
  pickerLinks: {
    home: 'Inicio',
    source: 'Código fuente en GitHub',
    issues: 'Reportar un problema',
    llms: 'Índice para agentes de IA (llms.txt)',
    designPatterns: 'Patrón de diseño (Wikipedia)',
    architecturalPatterns: 'Patrón de arquitectura (Wikipedia)',
    antiPatterns: 'Antipatrón (Wikipedia)'
  },
  footer: {
    byline: 'Dirigido por {author}.',
    authorLabel: 'Joel Parker Henderson',
    about: 'Una enciclopedia de patrones de ingeniería de software, publicada bajo la organización {org}.',
    orgLinkLabel: 'software-engineering-patterns',
    sourceLabel: 'Código fuente',
    patternsLabel: 'Todos los patrones',
    llmsLabel: 'llms.txt'
  }
};

/** @type {Record<string, object>} */
const OVERRIDES = { 'zh-cn': zh, 'zh-001': zh, 'hi-in': hi, 'hi-001': hi, 'ar-eg': ar, 'ar-001': ar, 'es-mx': es, 'es-001': es, 'es-es': es };

/** @param {any} base @param {any} override */
function deepMerge(base, override) {
  if (!override) return base;
  /** @type {any} */
  const result = { ...base };
  for (const key of Object.keys(override)) {
    const value = override[key];
    result[key] = value && typeof value === 'object' && !Array.isArray(value) ? deepMerge(base[key], value) : value;
  }
  return result;
}

/** @param {string | undefined | null} locale @returns {typeof en} */
export function ui(locale) {
  if (locale && OVERRIDES[locale]) return deepMerge(en, OVERRIDES[locale]);
  return en;
}

/** @param {string} template @param {Record<string, string | number>} values */
export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (m, key) => (key in values ? String(values[key]) : m));
}
