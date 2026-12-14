---
title: برمجة النسخ واللصق
slug: برمجة-النسخ-واللصق
category: anti-patterns
kind: anti-pattern
summary: يُعاد استخدام الكود بتكراره بدلًا من مشاركته، فيجب إيجاد كل نسخة وإصلاحها منفصلة وتتباعد النسخ بهدوء.
aliases:
  - برمجة النسخ واللصق
  - برمجة القص واللصق
  - البرمجة بالحافظة
  - استنساخ البرمجيات
  - Copy-and-Paste Programming
  - Cut-and-Paste Programming
  - Clipboard Coding
  - Software Cloning
tags:
  - duplication
  - maintainability
  - code-quality
  - refactoring
  - reuse
related:
  - الشيفرة-المكررة
  - لا-تكرر-نفسك
  - قاعدة-الثلاثة
  - استخراج-دالة
  - إضافة-معاملات-إلى-الدالة
  - جراحة-البندقية
  - برمجة-عبادة-الشحنات
  - رفع-الطريقة
---
# برمجة النسخ واللصق

## ملخص

برمجة النسخ واللصق إعادة استخدام بالتكرار: يحتاج مطور سلوكًا موجودًا في مكان ما، فينسخ الكتلة، ويعدّل النسخة لتلائم. إنها أسرع طريقة لشحن الميزة الثانية وأبطأ طريقة لصيانة العاشرة. وتصبح كل نسخة تفرعًا مستقلًا من المعرفة نفسها، فيبقى خلل أُصلح في مكان حيًا في الأماكن الأخرى، وتجعل التعديلات الصغيرة النسخ تنجرف حتى لا يستطيع أحد تمييز أي الفروق مقصود.

## أسماء أخرى

يصفها Brown وMalveau وMcCormick وMowbray باسم Cut-and-Paste Programming (برمجة القص واللصق) في *AntiPatterns* (1998). ويسمي الباحثون النتائج [استنساخات الكود](https://en.wikipedia.org/wiki/Duplicate_code) (code clones) أو «استنساخات البرمجيات»، والممارسة «الاستنساخ». و«البرمجة بالحافظة» (clipboard coding) اسم غير رسمي شائع.

## الأعراض

- **الخلل نفسه، مُبلَّغ عنه عدة مرات.** يُصلح خطأ تقريب في الدفع، ثم يُبلَّغ عنه مجددًا من تطبيق الجوال، ثم مجددًا من الفواتير. ويحط كل بلاغ في كود مختلف.
- **كتل شبه متطابقة بفروق ضئيلة.** دالتان متطابقتان سطرًا بسطر إلا في ثابت، أو اسم حقل، أو شرط إضافي واحد. ولا أحد يتذكر إن كان الفرق متعمدًا.
- **إصلاحات تحتاج بحثًا.** يبدأ التغيير بالبحث عن نص أو تعليق لإيجاد كل مكان يعيش فيه. وهذه رائحة [جراحة البندقية](../جراحة-البندقية/)، بسبب التكرار.
- **تعليقات وأخطاء مطبعية منسوخة.** يظهر المتغير نفسه المكتوب خطأً أو TODO القديم نفسه في عدة ملفات، بصمة الحافظة.
- **عدد أسطر يرتفع بوظائف ثابتة.** تنمو قاعدة الكود أسرع من قائمة الميزات.
- **كواشف الاستنساخ تضيء.** تبلّغ أدوات مثل Copy/Paste Detector (CPD) من PMD أو jscpd عن مناطق مكررة كبيرة، كثيرًا عبر وحدات تملكها فرق مختلفة.
- **سلوك متباين بين القنوات.** يحسب المتجر على الويب وتطبيق الجوال رسوم شحن مختلفة للسلة نفسها، لأن لكلٍّ منهما نسخته من القاعدة.

## الأسباب

- **إنها سريعة حقًا.** نسخ كود عامل يستغرق ثوانيَ ولا يحمل إلا خطرًا فوريًا ضئيلًا. وتصل الكلفة لاحقًا، وعادةً تقع على شخص آخر.
- **الخوف من لمس الكود المشترك.** إن كان الأصل غير مختبر، أو تستخدمه فرق أخرى، أو يملكه غيرك، فنسخه يتجنب مراجعة، واجتماع تنسيق، وخطر كسر ميزة أخرى.
- **إنتاجية تُقاس بالمخرجات.** المقاييس التي تكافئ الأسطر المكتوبة أو التذاكر المغلقة تجعل التكرار يبدو منتجًا.
- **تجريدات مفقودة.** حين لم يسمِّ الفريق المفهوم («سياسة شحن»، «سياسة إعادة محاولة»)، لا مكان واضح لوضع الكود المشترك، فتنمّي كل ميزة نسختها الخاصة.
- **حدود تنظيمية.** فريقان في مستودعين منفصلين لا يستطيعان مشاركة دالة بسهولة، فيكتب كلٌّ منهما خاصته. ومع الوقت، يظهر قانون Conway استنساخاتٍ.
- **الأمثلة والقوالب.** المشاريع التمهيدية، ومقتطفات التوثيق، والكود المولَّد مصممة لتُنسخ. وتبدأ المتاعب حين تُحرَّر النسخ بعد ذلك وتُصان يدويًا.

## العواقب

- **إصلاحات الأخطاء جزئية.** يصل الإصلاح إلى النسخ التي عرفها المطور. ووجدت أبحاث الاستنساخ، مثل دراسة Juergens وزملائه «Do Code Clones Matter?»، أن التغييرات غير المتسقة للاستنساخات مصدر حقيقي للعيوب.
- **المعرفة تنجرف.** تُرمّز كل نسخة قاعدة العمل نفسها، فيصبح للقاعدة الآن عدة نسخ. ومبدأ [لا تكرر نفسك](../لا-تكرر-نفسك/) موجود بالضبط ليعطي كل قطعة معرفة موطنًا مرجعيًا واحدًا.
- **كلفة التغيير تتضاعف.** يجب تطبيق قاعدة ضريبة جديدة، أو حقل جديد، أو رمز خطأ جديد N مرة، واختبارها N مرة، ومراجعتها N مرة.
- **كلفة القراءة تتضاعف.** يجب على القراء مقارنة الكتل المتشابهة بالعين لإيجاد المختلف فعلًا.
- **تعرّض أمني.** مقتطف ضعيف (ربط SQL غير آمن، أو فحوص مدخلات ضعيفة) ينتشر إلى كل مكان لُصق فيه، وترقيع نسخة واحدة يترك البقية مكشوفة.
- **التضخم يخفي التصميم.** حين تظهر الخطوات نفسها في كل مكان، تُدفن البنية الحقيقية للنظام تحت التكرار.

## مثال

لمتجر إلكتروني ثلاثة أماكن تحسب الشحن لطلب: الدفع على الويب، والواجهة البرمجية العامة التي يستخدمها تطبيق الجوال، ومهمة الفواتير الليلية. وبدأت الثلاثة كلها الكتلة الملصوقة نفسها.

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }
interface Address { country: string; region: string }

// web/checkout.ts
export function checkoutShippingCents(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0; // free shipping over $50
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// api/quotes.ts (copied, then "fixed" for Alaska and Hawaii)
export function quoteShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0;
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const remote = to.country === "US" && (to.region === "AK" || to.region === "HI");
  const base = to.country === "US" ? (remote ? 1_299 : 599) : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// jobs/invoices.ts (copied from an older version, then edited)
export function invoiceShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal > 5_000) return 0; // note: > not >=
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.floor(grams / 1_000) * perKg; // floor, not ceil
}
```

توجد الآن ثلاث سياسات شحن. يرى عميل في هاواي سعرًا في التطبيق وآخر عند الدفع على الويب. وطلب بقيمة 50.00 دولارًا بالضبط يُشحن مجانًا على الموقع وتُفوتر عليه رسوم. وتقرّب مهمة الفواتير الوزن إلى الأسفل. ولم يقرر أحد أيًّا من هذا: كل فرق صدفة لوقت صنع نسخة ومن حرّرها. وحين يرفع التسويق حد الشحن المجاني إلى 75 دولارًا، يجب أن يعرف أحدهم عن الملفات الثلاثة، ولا شيء في الكود يخبره.

## الحل بعد إعادة الهيكلة

أعطِ المعرفة موطنًا واحدًا واجعل كل مستدعٍ يستخدمه. يسحب [استخراج دالة](../استخراج-دالة/) لـFowler المنطق المشترك؛ ويحوّل [إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/) الفروق العرضية إلى مدخلات صريحة؛ وحين تعيش النسخ المكررة في أصناف شقيقة، ينقلها [رفع الطريقة](../رفع-الطريقة/) إلى الأب المشترك. وقبل الدمج، قرر لكل فرق إن كان مقصودًا (أبقِه، بيانات) أو خللًا (احذفه).

```typescript
// shipping/policy.ts: the one place shipping rules live.
export interface ShippingRates {
  freeShippingThresholdCents: number;
  zones: Array<{ matches: (to: Address) => boolean; baseCents: number; perKgCents: number }>;
}

export const defaultRates: ShippingRates = {
  freeShippingThresholdCents: 7_500,
  zones: [
    { matches: (a) => a.country === "US" && ["AK", "HI"].includes(a.region), baseCents: 1_299, perKgCents: 120 },
    { matches: (a) => a.country === "US", baseCents: 599, perKgCents: 120 },
    { matches: () => true, baseCents: 1_499, perKgCents: 450 },
  ],
};

export function shippingCents(lines: CartLine[], to: Address, rates: ShippingRates = defaultRates): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= rates.freeShippingThresholdCents) return 0;

  const zone = rates.zones.find((z) => z.matches(to));
  if (!zone) throw new Error(`No shipping zone for ${to.country}-${to.region}`);

  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  return zone.baseCents + Math.ceil(grams / 1_000) * zone.perKgCents;
}

// Callers: web checkout, API quotes, and invoices all delegate.
const cart: CartLine[] = [{ sku: "KETTLE-2L", quantity: 1, unitPriceCents: 4_200, weightGrams: 1_350 }];
console.log(shippingCents(cart, { country: "US", region: "HI" })); // 1_299 + 2 * 120 = 1_539
console.log(shippingCents(cart, { country: "US", region: "OR" })); // 599 + 2 * 120 = 839
```

الآن تغيير الحد تعديل واحد، وتُطبَّق قاعدة هاواي في كل قناة، وتثبّت مجموعة اختبارات واحدة السياسة. وأصبح فرق المنطقة النائية الذي كان حقيقيًا بيانات؛ واختفت فروق `>` مقابل `>=` والتقريب إلى الأسفل مقابل الأعلى، التي كانت أخطاء.

تسلسل عملي لقاعدة كود حقيقية:

1. **جِد الاستنساخات.** شغّل كاشف استنساخ، ثم أكّد بالقراءة. وجمّع الاستنساخات حسب المعرفة التي ترمّزها، لا حسب التشابه النصي فقط.
2. **ثبّت السلوك الحالي** باختبارات لكل نسخة، بما فيها الحالات الغريبة، حتى تلاحظ حين يغيّر الدمج نتيجة.
3. **صنّف كل فرق** مقصودًا أو عرضيًا، واسأل مالك المجال حين لا تستطيع التمييز.
4. **استخرج ورحّل مستدعيًا واحدًا في كل مرة**، تاركًا الدالة القديمة مفوِّضًا رقيقًا حتى ينتقل كل المستدعين.
5. **أضف حارسًا.** كشف الاستنساخ في التكامل المستمر، بحد معقول، يمنع تراكم نسخ جديدة.

احذر في الاتجاه الآخر أيضًا. يحاجّ مقال Sandi Metz «The Wrong Abstraction» بأن التكرار أرخص بكثير من تجريد لا يلائم: إن أجبرك الدمج على إضافة أعلام وحالات خاصة لكل مستدعٍ، فلم تكن النسخ المعرفة نفسها حقًا. و[قاعدة الثلاثة](../قاعدة-الثلاثة/) افتراض مفيد: تسامح مع نسخة ثانية، وادمج عند الثالثة.

## متى تستخدمه

التكرار المتعمد أحيانًا الخيار الأفضل:

- **نسختان من كود تتشابهان شكلًا فقط.** إن خدم المنطق قواعد عمل مختلفة تصادف أنها متطابقة اليوم وستتغير لأسباب مختلفة، فإبقاؤهما منفصلتين يتجنب ربط اهتمامات غير مترابطة.
- **عبر حدود الخدمات أو الفرق.** مشاركة مكتبة بين خدمات تُنشر مستقلة تنشئ اقتران إصدارات. وكمية صغيرة من الكود المكرر، مثل دالة ربط، كثيرًا ما تكون أرخص من اعتمادية مشتركة.
- **الاختبارات.** يفضّل كود الاختبار المقروئية على إعادة الاستخدام. وبعض التكرار في خطوات الترتيب يبقي كل اختبار مفهومًا بذاته، وإن كان [باني بيانات الاختبار](../باني-بيانات-الاختبار/) يساعد حين يطول الإعداد.
- **قبل الظهور الثالث.** باتباع قاعدة الثلاثة، النسخة الثانية بينما تتعلم ما يتغير فعلًا معقولة، ما دمت تخطط لمراجعتها.
- **النماذج الأولية والاستكشافات** التي ستُرمى.

## متى لا تستخدمه

- **حين ترمّز النسخ قاعدة عمل واحدة.** يجب أن يكون للأسعار، والضرائب، والصلاحيات، والتحقق مصدر حقيقة واحد، وإلا اختلفت القنوات.
- **حين يكون الكود حساسًا أمنيًا.** يجب ترقيع فحوص المصادقة، وتعقيم المدخلات، والكود التشفيري في كل مكان دفعة واحدة، وهو ما يجعله التكرار غير مرجح.
- **حين تحرّر النسخ بتزامن أصلًا.** إن كان كل تغيير لنسخة يتبعه التغيير نفسه للأخرى، فالتكرار يكلفك الآن.
- **حين بدأت النسخ بالانجراف.** الفروق غير المفسرة أخطاء كامنة؛ ادمج بينما ما زال أحد يتذكر النية الأصلية.
- **حين تنسخ كودًا لا تفهمه.** تلك [برمجة عبادة الشحنات](../برمجة-عبادة-الشحنات/) إضافةً إلى التكرار، وستحمل النسخة ألغازها معها.

## أنماط ذات صلة

- [الشيفرة المكررة](../الشيفرة-المكررة/): رائحة الكود التي تنتجها برمجة النسخ واللصق؛ تصف الرائحة الكود، ويصف النمط المضاد العادة التي أنشأته.
- [لا تكرر نفسك](../لا-تكرر-نفسك/): المبدأ المنتهَك، وهو عن مصادر المعرفة الواحدة، لا عن الأحرف المتطابقة.
- [قاعدة الثلاثة](../قاعدة-الثلاثة/): حارس ضد الدمج السابق لأوانه، يقرر متى يستحق التكرار تجريدًا.
- [استخراج دالة](../استخراج-دالة/) و[إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/): إعادتا الهيكلة الرئيسيتان لدمج النسخ.
- [رفع الطريقة](../رفع-الطريقة/): يدمج النسخ المكررة التي تعيش في أصناف فرعية شقيقة.
- [جراحة البندقية](../جراحة-البندقية/): عرض وقت التغيير للنسخ المبعثرة.
- [برمجة عبادة الشحنات](../برمجة-عبادة-الشحنات/): النسخ دون فهم؛ وكثيرًا ما ترافق النسخ واللصق.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. يتضمن Cut-and-Paste Programming بين أنماط التطوير المضادة.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. Duplicated Code أول رائحة في الفهرس، مع إعادات الهيكلة التي تعالجها. <https://refactoring.com/>
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer: From Journeyman to Master*، Addison-Wesley، 1999؛ طبعة الذكرى العشرين، 2019. أصل مبدأ DRY.
- Sandi Metz، «The Wrong Abstraction»، 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Chanchal K. Roy وJames R. Cordy وRainer Koschke، «Comparison and Evaluation of Code Clone Detection Techniques and Tools: A Qualitative Approach»، *Science of Computer Programming* 74(7)، 2009.
- Elmar Juergens وFlorian Deissenboeck وBenjamin Hummel وStefan Wagner، «Do Code Clones Matter?»، *Proceedings of the 31st International Conference on Software Engineering (ICSE)*، IEEE، 2009.
- Cory J. Kapser وMichael W. Godfrey، «'Cloning Considered Harmful' Considered Harmful: Patterns of Cloning in Software»، *Empirical Software Engineering* 13(6)، 2008. يحاجّ بأن بعض الاستنساخ خيار هندسي معقول.
- Wikipedia، «Copy-and-paste programming». <https://en.wikipedia.org/wiki/Copy-and-paste_programming>
- Wikipedia، «Duplicate code». <https://en.wikipedia.org/wiki/Duplicate_code>
