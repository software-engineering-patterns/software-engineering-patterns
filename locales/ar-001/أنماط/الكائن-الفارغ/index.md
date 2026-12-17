---
title: الكائن الفارغ
slug: الكائن-الفارغ
category: object-oriented-design
kind: pattern
summary: مثّل غياب متعاون بكائن يطبّق الواجهة المتوقعة ولا يفعل شيئًا، حتى لا يضطر المستدعون أبدًا إلى فحص القيمة الفارغة.
aliases:
  - الكائن الفارغ
  - العدم النشط
  - Null Object
  - Active Nothing
  - Stub (informal)
tags:
  - polymorphism
  - null-safety
  - behavioral
  - simplification
related:
  - الحالة-الخاصة
  - إدخال-كائن-فارغ
  - الاستراتيجية
  - نوع-الخيار
  - المفرد
  - البديل-الاحتياطي
  - حقن-التبعيات
  - استبدال-الشرط-بتعدد-الأشكال
---
# الكائن الفارغ

## ملخص

الكائن الفارغ تطبيق لواجهة لا تفعل طرقها شيئًا، أو تعيد قيمًا محايدة، فيمكنه أن يحل محل أي متعاون حقيقي مفقود. بدلًا من تخزين `null` وتغليف كل استخدام بـ`if (x)`، تخزّن `NoDiscount` أو `SilentLogger` وتستدعيه كأي تطبيق آخر. وتختفي الشروط لأن [تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) يجيب عنك عن سؤال «هل يوجد واحد؟».

## أسماء أخرى

العدم النشط (Active Nothing)، وهو اسم يظهر في بعض أدبيات الأنماط للفكرة نفسها. ويسمّي الناس أحيانًا الكائنات الفارغة «أوتادًا» (stubs)، لكن [بديل الاختبار](../بديل-الاختبار/) في مفردات الاختبار فكرة منفصلة.

## الغرض

توفير بديل لكائن مفقود له الواجهة نفسها وسلوك محايد عن قصد، حتى يعامل العملاء «الغائب» و«الحاضر» معاملة واحدة.

## المشكلة

يحسب إتمام الشراء لديك المجموع من سلة، وعرض ترويجي اختياري، وحساب ولاء اختياري، وسجل تدقيق اختياري. ليس للضيوف حساب ولاء، وأغلب السلال بلا عرض ترويجي، ولا يُفعَّل سجل التدقيق إلا لبعض التجار. وكل واحد من هؤلاء المتعاونين «الاختياريين» يكون `null` حين يغيب:

```typescript
function total(cart: Cart, promo: Promotion | null, loyalty: LoyaltyAccount | null, audit: AuditLog | null): number {
  let amount = cart.subtotalCents;
  if (promo) amount -= promo.discountFor(cart);
  if (loyalty && loyalty.tier !== "none") amount -= loyalty.redeemablePoints() / 10;
  if (audit) audit.record("total", { amount });
  if (loyalty) loyalty.accruePoints(amount);
  return amount;
}
```

خمسة فحوص في ثمانية أسطر، والفحوص نفسها تتكرر في عارض الإيصال، وبريد تأكيد الطلب، وتدفق الاسترداد. وفي الشهر الماضي نسي أحدهم واحدًا: استدعى استرداد ضيف `loyalty.reversePoints()` على `null` فرمى استثناءً في الإنتاج. سمّى توني هور (Tony Hoare) المرجع الفارغ «خطأه ذا المليار دولار»؛ وهذا قسط صغير منه. وقاعدة «لا عرض ترويجي يعني لا خصم» قاعدة أعمال، وهي مبعثرة على كل موضع استدعاء فحصًا لـ`null`.

## السياق والقوى المؤثرة

- **المتعاون اختياري بشكل مشروع.** ليس للضيوف حساب ولاء. وهذه حالة طبيعية، لا خطأ.
- **لـ«الغائب» سلوك محايد واضح.** لا عرض ترويجي يعني خصمًا صفريًا؛ ولا سجل تدقيق يعني لا تسجّل شيئًا.
- **مواضع استدعاء كثيرة تستخدم المتعاون.** كلٌّ منها يكرر الفحص نفسه، وأي واحد منها قد ينساه.
- **ينبغي ألا يحتاج العملاء إلى المعرفة.** يهتم تدفق إتمام الشراء بقيمة الخصم، لا بوجود كائن عرض ترويجي.
- **بعض الغيابات أخطاء حقيقية.** طريقة الدفع المفقودة ليست موقف «لا تفعل شيئًا»؛ وإخفاؤها لن يحصّل من أحد ويشحن البضائع.
- **السلوك الصامت قد يخفي الأخطاء.** إذا نسي التوصيل توفير المسجّل الحقيقي، فسيبتلع المسجّل الفارغ كل شيء بهدوء.

## الحل

عرّف الواجهة التي يستخدمها العملاء. وأضف تطبيقًا آخر، الكائن الفارغ، تفعل طرقه الشيء المحايد: تعيد صفرًا، أو قائمة فارغة، أو `false`، أو المدخل دون تغيير، أو لا شيء إطلاقًا. وحيثما كان المتعاون سيكون `null`، وفّر الكائن الفارغ بدلًا منه. ويستدعي العملاء الطرق دون شروط.

المشاركون هم:

- **الكائن المجرد**: الواجهة، مثل `Promotion`.
- **الكائنات الحقيقية**: التطبيقات ذات المعنى، مثل `PercentOff`.
- **الكائن الفارغ**: التطبيق الذي لا يفعل شيئًا، مثل `NoPromotion`. وهو عديم الحالة، فتكفي نسخة مشتركة واحدة (غالبًا [المفرد](../المفرد/) أو ثابت في الوحدة).
- **العميل**: الشيفرة التي تستخدم الواجهة دون فحص الغياب.

النمط استخدام موجّه لـ[استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/)، وإعادة الهيكلة التي تُدخله هي [إدخال كائن فارغ](../إدخال-كائن-فارغ/).

الكائن الفارغ حالة خاصة من نمط [الحالة الخاصة](../الحالة-الخاصة/) لدى مارتن فاولر. يمثّل كائن الحالة الخاصة أي موقف استثنائي بسلوكه الخاص: `UnknownCustomer` اسم عرضه «الساكن»، أو `MissingAddress` يمنع الشحن. والكائن الفارغ أضيق أنواعها، حيث السلوك الخاص هو «لا تفعل شيئًا». فإن احتاج بديلك إلى سلوك غير محايد، فأنت تكتب حالة خاصة.

## البنية

```mermaid
classDiagram
    class Checkout {
        +total(cart, promotion, loyalty, audit) Receipt
    }
    class Promotion {
        <<interface>>
        +discountFor(cart) number
        +describe() string
    }
    class PercentOff {
        +discountFor(cart) number
        +describe() string
    }
    class NoPromotion {
        +discountFor(cart) number
        +describe() string
    }
    Checkout --> Promotion
    Promotion <|.. PercentOff
    Promotion <|.. NoPromotion
```

لا تعتمد `Checkout` إلا على `Promotion`. حين يُدخل المتسوق رمزًا، تتلقى `PercentOff`؛ وحين لا يفعل، تتلقى `NoPromotion`، التي تعيد خصمًا صفريًا ووصفًا فارغًا. ولا تسأل `Checkout` أبدًا أيهما لديها. ويتكرر الشكل نفسه لحساب الولاء وسجل التدقيق.

## مثال

عرّف الواجهات واضعًا النتائج المحايدة في ذهنك، ثم اكتب تطبيقًا فارغًا واحدًا لكلٍّ منها.

```typescript
interface Cart { id: string; subtotalCents: number; customerId?: string }

interface Promotion {
  discountFor(cart: Cart): number;
  describe(): string;
}

interface LoyaltyAccount {
  redeemableCents(): number;
  accrue(spentCents: number): Promise<void>;
  reverse(refundedCents: number): Promise<void>;
}

interface AuditLog {
  record(event: string, data: Record<string, unknown>): void;
}

// Real implementations
class PercentOff implements Promotion {
  constructor(private readonly code: string, private readonly percent: number, private readonly capCents: number) {}
  discountFor(cart: Cart): number {
    return Math.min(Math.round(cart.subtotalCents * this.percent / 100), this.capCents);
  }
  describe(): string { return `${this.code}: ${this.percent}% off`; }
}

// Null objects: neutral behavior, no state, one shared instance each.
export const NoPromotion: Promotion = Object.freeze({
  discountFor: () => 0,
  describe: () => "",
});

export const NoLoyalty: LoyaltyAccount = Object.freeze({
  redeemableCents: () => 0,
  accrue: async () => {},
  reverse: async () => {},
});

export const NoAudit: AuditLog = Object.freeze({ record: () => {} });
```

ليس في العميل أي فحص لـ`null`. ويُقرأ كقاعدة الأعمال التي يطبّقها:

```typescript
interface Receipt { lines: string[]; totalCents: number }

class Checkout {
  constructor(private readonly audit: AuditLog = NoAudit) {}

  async total(cart: Cart, promotion: Promotion, loyalty: LoyaltyAccount): Promise<Receipt> {
    const discount = promotion.discountFor(cart);
    const redeemed = Math.min(loyalty.redeemableCents(), cart.subtotalCents - discount);
    const totalCents = cart.subtotalCents - discount - redeemed;

    await loyalty.accrue(totalCents);
    this.audit.record("checkout.total", { cartId: cart.id, discount, redeemed, totalCents });

    const lines = [promotion.describe(), redeemed > 0 ? `Points: -${redeemed}` : ""].filter(Boolean);
    return { lines, totalCents };
  }
}
```

ينتقل قرار الغياب إلى الحافة، حيث تُحمَّل البيانات. فذلك المكان الوحيد الذي يعرف هل أُدخل رمز عرض ترويجي أو هل المتسوق ضيف:

```typescript
interface PromotionStore { byCode(code: string): Promise<Promotion | undefined> }
interface LoyaltyStore { forCustomer(customerId: string): Promise<LoyaltyAccount | undefined> }

async function resolvePromotion(store: PromotionStore, code: string | undefined): Promise<Promotion> {
  if (!code) return NoPromotion;
  return (await store.byCode(code)) ?? NoPromotion;
}

async function resolveLoyalty(store: LoyaltyStore, customerId: string | undefined): Promise<LoyaltyAccount> {
  if (!customerId) return NoLoyalty;
  return (await store.forCustomer(customerId)) ?? NoLoyalty;
}

declare const promotions: PromotionStore;
declare const loyaltyAccounts: LoyaltyStore;

const guestCart: Cart = { id: "c-981", subtotalCents: 8_400 };
const receipt = await new Checkout().total(
  guestCart,
  await resolvePromotion(promotions, undefined),
  await resolveLoyalty(loyaltyAccounts, guestCart.customerId),
);
console.log(receipt); // { lines: [], totalCents: 8400 }
```

صار تدفق الاسترداد الذي انهار يستدعي `loyalty.reverse(amount)` دون شروط، ولا يفعل شيئًا للضيوف. ولاحظ أن `resolvePromotion` تربط الرمز غير المعروف بـ`NoPromotion`. وهذا قرار منتج: إن كان ينبغي إخبار المتسوق بأن رمزه غير صالح، فالكائن الفارغ الأداة الخاطئة هناك، وينبغي أن تعيد الدالة نتيجة تستطيع الواجهة التصرف بناءً عليها.

## متى تستخدمه

- حين يكون متعاون اختياريًا في التشغيل العادي ويكون لـ«الغائب» سلوك محايد واضح (لا خصم، ولا تسجيل، ولا إشعارات، وقائمة فارغة).
- حين يتكرر فحص `null` نفسه في مواضع استدعاء كثيرة لمتعاون واحد.
- حين تريد تبعية مُنشئ اختيارية بقيمة افتراضية آمنة، مثل مسجّل أو مصرف مقاييس افتراضيه عدم فعل شيء.
- حين تحتاج [الاستراتيجية](../الاستراتيجية/) إلى متغير «لا تفعل شيئًا» (لا ضغط، ولا إعادة محاولة، ولا تحديد معدل).
- حين تركّب كائنات في شجرة أو سلسلة وتحتاج إلى منهٍ يُنهي التكرار بأمان (عقدة فارغة، أو معالج نهاية السلسلة).

## متى لا تستخدمه

- حين يكون الغياب خطأً يجب أن يعالجه المستدعي. فطريقة الدفع المفقودة أو قيمة التهيئة المطلوبة المفقودة ينبغي أن تفشل بصوت عالٍ؛ انظر [الفشل السريع](../الفشل-السريع/).
- حين يحتاج المستدعون إلى معرفة هل الشيء الحقيقي موجود والتصرف بشكل مختلف. إن وجدت `if (promo === NoPromotion)` منثورة هنا وهناك، فقد أعدت إدخال الفحص بخطوات إضافية. استخدم [نوع الخيار](../نوع-الخيار/) حتى يفرض نظام الأنواع المعالجة الصريحة.
- حين تكون للواجهة طرق تعيد بيانات بلا قيمة محايدة ذات معنى (`customerName()`، و`shippingAddress()`). فأي قيمة مزيفة كذبة ستصل إلى مستخدم. و[الحالة الخاصة](../الحالة-الخاصة/) بسلوك صريح، أو نوع غياب صريح، أفضل.
- حين تحتاج إلى بديل احتياطي يفعل شيئًا مفيدًا حين تفشل الخدمة الحقيقية، مثل تقديم بيانات مخزنة مؤقتًا. فذلك [البديل الاحتياطي](../البديل-الاحتياطي/)، لا كائن فارغ.
- حين تعطيك اللغة أصلًا اختيارية موجزة ومفحوصة ولا توجد إلا مواضع استدعاء قليلة. `promo?.discountFor(cart) ?? 0` لا بأس بها في موضع استدعاء واحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل فحوص `null` المتكررة والانهيارات الناتجة عن نسيانها | قد يخفي أخطاء حقيقية، مثل تبعية كان يُفترض توصيلها ولم توصل |
| تُقرأ شيفرة العميل كقاعدة الأعمال، دون فروع دفاعية | صنف إضافي لكل واجهة، ويجب إبقاؤه متزامنًا مع نمو الواجهة |
| يُعرَّف السلوك المحايد مرة واحدة، بجوار الواجهة | «المحايد» ليس واضحًا دائمًا؛ والقيمة الافتراضية الخاطئة تنتشر بصمت |
| يمكن مشاركة الكائنات الفارغة عديمة الحالة بحرية مفرداتٍ | يفقد المستدعون القدرة على التمييز بين الغائب والحاضر دون تسريب التجريد |
| يعمل جيدًا قيمةً افتراضية للتبعيات الاختيارية | قد يكون تصحيح الأخطاء مربكًا حين لا يحدث شيء ولا يفشل شيء |

التوتر المحوري بين البساطة والرؤية. يجعل الكائن الفارغ المسار الشائع «لا شيء لفعله» يختفي من العميل، وهذا صحيح تمامًا حين يكون الغياب طبيعيًا وغير ضار. والاختفاء نفسه خطِر حين يشير الغياب إلى خطأ، لأن البرنامج يواصل العمل ولا يفعل شيئًا. استخدم الكائنات الفارغة للمتعاونين الاختياريين حقًا ذوي السلوك المحايد الذي لا جدال فيه، واستخدم أنواع الغياب الصريحة أو الاستثناءات حيثما يجب أن يلاحظ المستدعي.

## ملاحظات التنفيذ

- **اجعل الكائنات الفارغة عديمة الحالة ومشتركة.** تكفي نسخة واحدة مجمّدة لكل واجهة. صدّرها ثابتًا بدلًا من بناء نسخ جديدة.
- **أبقِ الكائن الفارغ بجوار الواجهة.** حين يضيف أحدهم طريقة إلى `Promotion`، سينبّه المترجم إلى `NoPromotion` في الملف نفسه، وسيقرر الكاتب سلوكها المحايد عن قصد.
- **احسم الغياب عند الحد.** حوّل `undefined` القادمة من بحث في قاعدة البيانات أو مدخل اختياري إلى الكائن الفارغ عند النقطة التي تدخل فيها البيانات المجال. ولا تدع `null` والكائن الفارغ يتعايشان في الحقل نفسه.
- **أعِد المحايد، لا المزيف.** الصفر، والمجموعات الفارغة، والعمليات التي لا تفعل شيئًا محايدة. أما سلسلة نصية بديلة مثل «غير متاح» في حقل بيانات فهي [الحالة الخاصة](../الحالة-الخاصة/) وينبغي تسميتها واختبارها على هذا الأساس.
- **سجّل باقتصاد إن اضطررت.** الكائن الفارغ الذي يسجّل كل استدعاء يُبطل غرضه. وإن أقلقتك أخطاء التوصيل الصامتة، فتحقق في جذر التركيب من أن توصيل الإنتاج لا يستخدم التطبيق الفارغ.
- **لا تفرط في فحوص الهوية.** المقارنة بالكائن الفارغ للتفرع علامة على أن المستدعين يحتاجون إلى معرفة الغياب؛ انتقل إلى [نوع الخيار](../نوع-الخيار/) أو حالة خاصة أغنى.
- **اختبر السلوك المحايد.** اختبار صغير واحد لكل كائن فارغ يثبت أنه لا يفعل شيئًا حقًا ويعيد القيم المحايدة الموثقة.

## استخدامات معروفة

- توفّر حزمة `Microsoft.Extensions.Logging.Abstractions` في .NET الصنفين `NullLogger` و`NullLoggerFactory`، المستخدمين قيمًا افتراضية حين لا يُهيأ التسجيل.
- أضافت Java 11 الدوال `OutputStream.nullOutputStream()` و`InputStream.nullInputStream()` و`Writer.nullWriter()`.
- `io.Discard` في Go كاتب تنجح عليه كل عمليات الكتابة ولا تفعل شيئًا.
- `Collections.emptyList()` في Java والمجموعات الفارغة المشابهة كائنات فارغة للمجموعات: التكرار عليها ببساطة لا يفعل شيئًا.
- تشحن SLF4J ربط مسجّل بلا عمليات يتخلص من كل مخرجات السجل حين لا يوجد ربط حقيقي.
- `/dev/null` في Unix هو نسخة نظام الملفات من الفكرة نفسها.

## أنماط ذات صلة

- [الحالة الخاصة](../الحالة-الخاصة/): النمط العام؛ الكائن الفارغ هو الحالة الخاصة التي سلوكها «لا تفعل شيئًا».
- [إدخال كائن فارغ](../إدخال-كائن-فارغ/): إعادة الهيكلة التي تستبدل فحوص القيمة الفارغة المتكررة بهذا النمط.
- [الاستراتيجية](../الاستراتيجية/): كثيرًا ما يكون الكائن الفارغ الاستراتيجية «التي لا تفعل شيئًا».
- [نوع الخيار](../نوع-الخيار/): النهج المعاكس؛ يجعل الغياب صريحًا ويجبر المستدعي على معالجته.
- [المفرد](../المفرد/): الكائنات الفارغة عديمة الحالة نسخ مفردة مشتركة بطبيعتها.
- [البديل الاحتياطي](../البديل-الاحتياطي/): يستبدل سلوكًا بديلًا مفيدًا عند الإخفاق، بدلًا من سلوك محايد عند الغياب.
- [حقن التبعيات](../حقن-التبعيات/): الكائنات الفارغة قيم افتراضية جيدة للتبعيات المحقونة الاختيارية.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): التقنية العامة التي يطبّقها النمط على فحوص القيمة الفارغة.

## المراجع وقراءات إضافية

- Bobby Woolf، «Null Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998. الوصف الأصلي للنمط.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Special Case». <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Introduce Special Case» (المسمّاة «Introduce Null Object» في الطبعة الأولى). <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Introduce Null Object».
- Tony Hoare، «Null References: The Billion Dollar Mistake»، محاضرة في QCon London، 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يتضمن فصلًا عن الكائن الفارغ.
- ويكيبيديا، «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
- Refactoring.Guru، «Introduce Null Object». <https://refactoring.guru/introduce-null-object>
