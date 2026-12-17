---
title: قانون ديميتر
slug: قانون-ديميتر
category: principles
kind: principle
summary: ينبغي ألا تتحدث الطريقة إلا إلى متعاونيها المباشرين (كائنها نفسه، ومعاملاتها، والكائنات التي تنشئها، ومكوّناتها المباشرة)، ولا تمد يدها عبرهم إلى الغرباء أبدًا.
aliases:
  - قانون ديميتر
  - مبدأ أقل معرفة
  - لا تتحدث إلى الغرباء
  - LoD
  - Law of Demeter
  - Principle of Least Knowledge
  - Don't Talk to Strangers
tags:
  - coupling
  - object-oriented-design
  - encapsulation
  - modularity
related:
  - أخبر-ولا-تسأل
  - إخفاء-المعلومات
  - سلاسل-الرسائل
  - إخفاء-المفوَّض
  - الرجل-الوسيط
  - حسد-الميزات
  - الاقتران-المنخفض
  - الواجهة-الانسيابية
---
# قانون ديميتر

## ملخص

يحد قانون ديميتر (LoD) ما يجوز للطريقة معرفته عن بنية الكائنات من حولها. يجوز للطريقة استدعاء طرق على كائنها نفسه، وعلى معاملاتها، وعلى الكائنات التي تنشئها، وعلى الكائنات التي تحملها مباشرة. وينبغي ألا تستدعي طرقًا على الكائنات المعادة من تلك الاستدعاءات، لأن ذلك يربط المستدعي بسلسلة من العلاقات الداخلية لا شأن له بمعرفتها. والملخص اليومي «لا تتحدث إلا إلى أصدقائك المباشرين».

## النص

قدّم كارل ليبرهير وإيان هولاند الشكل الكائني للقانون في مقالتهما عام 1989 في *IEEE Software* «Assuring Good Style for Object-Oriented Programs». وبإعادة صياغة، ينبغي ألا تستدعي الطريقة `m` لكائن `o` طرقًا إلا على:

1. `o` نفسه؛
2. معاملات `m`؛
3. الكائنات المنشأة داخل `m`؛
4. الكائنات المكوّنة المباشرة لـ`o` (حقوله)؛
5. الكائنات العامة المتاحة لـ`o`، في نطاق `m` (بعض الصياغات تضمّن هذا، وبعضها يستبعده).

وأي شيء آخر «غريب». وتحديدًا، الكائن المعاد من استدعاء على صديق غريب ما لم يقع هو أيضًا في إحدى الفئات أعلاه. والشعارات غير الرسمية التي نمت حوله «ينبغي ألا يملك كل وحدة إلا معرفة محدودة عن الوحدات الأخرى» و«لا تتحدث إلى الغرباء».

## الأصل

يأتي [قانون ديميتر](https://en.wikipedia.org/wiki/Law_of_Demeter) من مشروع Demeter في جامعة نورث إيسترن، وهو جهد بحثي في البرمجة التكيفية قاده كارل ليبرهير. واقترح إيان هولاند القاعدة عام 1987. وأخذ المشروع اسمه من ديميتر، إلهة الزراعة الإغريقية وأخت زيوس؛ فقد كانت المجموعة تبني أدوات للغة وصف عتاد تُسمّى Zeus، ووصفت لاحقًا التطوير على طريقة ديميتر بأنه إنماء البرمجيات لا بناؤها.

ظهر القانون مطبوعًا أول مرة في ورقة ليبرهير وهولاند وآرثر رييل في OOPSLA عام 1988 «Object-Oriented Programming: An Objective Sense of Style»، التي قدّمته قاعدة أسلوب مستقلة عن اللغة تستطيع أداة فحصها آليًا. ووسّعت مقالة *IEEE Software* عام 1989 الحجة وأظهرت كيف تُحوَّل الشيفرة المنتهكة للقانون إلى شيفرة تتبعه.

بلغت الفكرة جمهورًا واسعًا عبر *The Pragmatic Programmer* (1999) لآندرو هانت وديفيد توماس، الذي ناقشها تحت عنوان الفصل وأشاع صورة «حطام القطار» من الاستدعاءات المتسلسلة، وعبر *Clean Code* (2008) لروبرت سي. مارتن.

## الشرح

القانون قاعدة ملموسة لتحقيق [الاقتران المرخي](https://en.wikipedia.org/wiki/Coupling_(computer_programming)). حين تكتب الشيفرة `order.customer.wallet.defaultCard.charge(amount)`، فإنها تعتمد على خمسة أشياء: أن للطلبات عملاء، وللعملاء محافظ، وللمحافظ بطاقات افتراضية، وأن البطاقات يمكن الخصم منها. وكلٌّ من هذه قرار تصميم ينتمي إلى صنف آخر. فإن بدأت المحفظة تدعم طرق دفع متعددة بترتيب أولوية، أو انتقلت تفاصيل دفع العميل إلى حساب فوترة منفصل، فيجب أن يتغير كل مستدعٍ مشى في السلسلة.

اتباع القانون يعني أن يطلب المستدعي من صديقه المباشر القيام بالعمل: `order.chargeCustomer(amount)` أو `customer.pay(amount)`. فتبقى معرفة كيفية توجيه الدفع في مكان واحد. وهذا [إخفاء المعلومات](../إخفاء-المعلومات/) مطبّقًا على التنقل في رسوم الكائنات: شكل الرسم نفسه سر يستحق الإخفاء.

فكرتان أخريان قريبتان. يقول [أخبر ولا تسأل](../أخبر-ولا-تسأل/) أخبر الكائنات بما تفعله بدلًا من الاستعلام عن حالتها والتقرير عنها؛ واتباعه يميل إلى استيفاء القانون تلقائيًا. ورائحة الشيفرة [سلاسل الرسائل](../سلاسل-الرسائل/)، من *Refactoring* لفاولر، هي ما يبدو عليه الانتهاك عمليًا، و[إخفاء المفوَّض](../إخفاء-المفوَّض/) الإصلاح القياسي.

يتعلق القانون بمعرفة البنية، لا بعلامات الترقيم. وعدّ النقاط مقياس بديل رديء. فـ`text.trim().toLowerCase().split(",")` فيها ثلاث نقاط ولا انتهاك في الروح: يعيد كل استدعاء قيمة من نوع معروف مستقر، ولا يتسرب شيء عن بنية كائن آخر. وبالمثل، الباني الانسيابي الذي يعيد `this` يتحدث إلى الصديق نفسه مرارًا. وما يستهدفه القانون التنقل عبر أحشاء كائن آخر.

يقدّم روبرت سي. مارتن تمييزًا مفيدًا في *Clean Code*: ينطبق القانون على الكائنات، التي تخفي البيانات خلف السلوك، لا على بنى البيانات العادية، التي توجد لكشف البيانات. فقراءة `config.database.host` من سجل تهيئة محلّل لا بأس بها، لأن السجل بلا سلوك يحميه وبنيته هي عقده.

## مثال

تجدد مهمة فوترة اشتراكات الخطط الشهرية. إليك نسخة تمد يدها عبر رسم الكائنات:

```typescript
class Card {
  constructor(public readonly token: string, public readonly expiresAt: Date) {}
}

class Wallet {
  constructor(public readonly cards: Card[], public defaultCardIndex = 0) {}
}

class Customer {
  constructor(public readonly id: string, public readonly wallet: Wallet) {}
}

class Subscription {
  constructor(
    public readonly id: string,
    public readonly customer: Customer,
    public readonly priceCents: number,
  ) {}
}

interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

// The renewal job knows how wallets store cards, how defaults work, and how expiry is checked.
async function renew(subscription: Subscription, gateway: PaymentGateway, now: Date): Promise<boolean> {
  const wallet = subscription.customer.wallet;
  const card = wallet.cards[wallet.defaultCardIndex];
  if (!card || card.expiresAt <= now) return false;
  const result = await gateway.charge(card.token, subscription.priceCents, subscription.id);
  return result.ok;
}
```

تعتمد دالة التجديد على `Subscription` و`Customer` و`Wallet` و`Card`، إضافة إلى عُرف الفهرسة للبطاقات الافتراضية وقاعدة انتهاء الصلاحية. وحين تضيف الأعمال «الجأ إلى البطاقة الصالحة التالية إن انتهت صلاحية الافتراضية»، يحط التغيير في كل دالة مشت في هذا المسار: التجديدات، والمشتريات لمرة واحدة، وبريد التذكير «حدّث بطاقتك».

إليك السلوك نفسه وكل كائن لا يتحدث إلا إلى أصدقائه:

```typescript
interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

type ChargeOutcome = "charged" | "declined" | "no-usable-card";

class Card {
  constructor(private readonly token: string, private readonly expiresAt: Date) {}

  isUsableOn(date: Date): boolean {
    return this.expiresAt > date;
  }

  async charge(gateway: PaymentGateway, amountCents: number, reference: string): Promise<boolean> {
    return (await gateway.charge(this.token, amountCents, reference)).ok;
  }
}

class Wallet {
  constructor(private readonly cards: readonly Card[]) {}

  // Policy lives here: cards are kept in priority order; try each usable one.
  async pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    const usable = this.cards.filter((card) => card.isUsableOn(now));
    if (usable.length === 0) return "no-usable-card";
    for (const card of usable) {
      if (await card.charge(gateway, amountCents, reference)) return "charged";
    }
    return "declined";
  }
}

class Customer {
  constructor(readonly id: string, private readonly wallet: Wallet) {}

  pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    return this.wallet.pay(gateway, amountCents, reference, now);
  }
}

class Subscription {
  constructor(
    readonly id: string,
    private readonly customer: Customer,
    private readonly priceCents: number,
  ) {}

  renew(gateway: PaymentGateway, now: Date): Promise<ChargeOutcome> {
    return this.customer.pay(gateway, this.priceCents, this.id, now);
  }
}

// Usage: the billing job talks only to the subscription.
const gateway: PaymentGateway = {
  async charge(token, amountCents, reference) {
    console.log(`charge ${token} ${amountCents} for ${reference}`);
    return { ok: !token.startsWith("tok_declined") };
  },
};

const subscription = new Subscription(
  "sub_123",
  new Customer("cus_42", new Wallet([
    new Card("tok_declined_visa", new Date("2027-05-01")),
    new Card("tok_mastercard", new Date("2028-01-01")),
  ])),
  12_00,
);

const outcome = await subscription.renew(gateway, new Date("2026-12-11"));
console.log(outcome); // "charged", via the second card
```

لا تستدعي كل طريقة إلا حقولها ومعاملاتها. وتعيش قاعدة اللجوء في `Wallet`، حيث البطاقات، ولا تعرف مهمة الفوترة أن المحافظ أو البطاقات موجودة. لاحظ أن `Customer.pay` طريقة تمرير خالصة؛ وهذا ثمن القانون، ويناقش قسم لاحق متى يصبح باهظًا.

## متى تستخدمه

- حين يتنقل المستدعون مستويين أو أكثر في أحشاء كائن آخر للقيام بعملهم.
- حين يفرض تغيير في البنية الداخلية لصنف بانتظام تغييرات في مستدعين غير ذوي صلة.
- حين تظهر سلسلة الاستدعاءات نفسها في عدة أماكن، وهذا يشير إلى سلوك مفقود على الكائن الأول.
- في نماذج المجال الغنية بالسلوك، حيث ينبغي أن تملك الكائنات قواعدها.
- عند حدود الوحدات والخدمات، حيث ينبغي أن يعتمد المستدعون على واجهة منشورة لا على التركيب الداخلي.
- حين تحتاج الاختبارات إلى إعدادات محاكاة عميقة (محاكاة تعيد محاكاة تعيد محاكاة) لمجرد الوصول إلى الشيء قيد الاختبار.

## متى لا تستخدمه

- لبنى البيانات العادية، والسجلات، وكائنات نقل البيانات التي بنيتها عقدها المنشور.
- للواجهات الانسيابية والبناة التي تعيد الكائن نفسه أو خطوة تالية محددة جيدًا.
- للتحويلات على قيم من أنواع قياسية مستقرة، مثل السلاسل النصية، والمصفوفات، والتواريخ، والوعود.
- لخطوط المعالجة الوظيفية حيث تعيد كل خطوة قيمة جديدة بدلًا من كشف حالة داخلية.
- حين سيفرض الالتزام بالقانون عشرات من طرق التمرير الخالصة على صنف يصبح حينها [الرجل الوسيط](../الرجل-الوسيط/).
- في السكربتات والاستعلامات المؤقتة حيث رسم الكائنات مستقر ولن يصون أحد الشيفرة.

## تطبيق المبدأ

- **ابحث عن السلسلة.** استدعاء على نتيجة استدعاء على نتيجة استدعاء، حيث النتائج الوسيطة كائنات مجال، هو الإشارة.
- **اسأل ماذا يريد المستدعي.** تحسب السلسلة عادةً سؤالًا يستطيع الكائن الأول الإجابة عنه. امنحه طريقة بذلك الاسم: `subscription.renew()` بدلًا من المشي إلى البطاقة.
- **انقل السلوك نحو البيانات.** إن قرأت دالة عدة حقول من كائن بعيد، فالمنطق على الأرجح ينتمي إلى ذلك الكائن. وهذا علاج [حسد الميزات](../حسد-الميزات/) أيضًا.
- **استخدم إخفاء المفوَّض، باعتدال.** تضيف إعادة الهيكلة [إخفاء المفوَّض](../إخفاء-المفوَّض/) لفاولر طريقة على الخادم تمرر إلى مفوَّضه. طبّقها حيث تكون حاجة العميل حقيقية ومستقرة.
- **مرّر ما يلزم.** بدلًا من تمرير `Order` لتحفر دالة `order.customer.address.postalCode`، مرّر الرمز البريدي. والمعاملات الضيقة تقلل ما تعرفه الدالة.
- **راقب بدائل اختبارك.** إن احتاج اختبار وحدة إلى محاكاة متداخلة، فشيفرة الإنتاج على الأرجح تنتهك القانون.

## سوء التطبيق والحدود

أوضح سوء تطبيق عدّ النقاط. فحظر `a.b().c()` آليًا يجرّم شيفرة جيدة تمامًا (معالجة السلاسل النصية، وخطوط معالجة المجموعات، والبناة) ويدعو إلى حلول التفافية سخيفة مثل إسناد كل خطوة إلى متغير مؤقت، وهذا يُبقي الاقتران ويخفي السلسلة.

والإخفاق المعاكس تغليف كل شيء. فإن صار كل سؤال عن عميل طريقة على `Order`، فسينمو لـ`Order` سطح كبير من طرق التمرير ويتغير كلما اكتسب `Customer` ميزة. ويعامل *Refactoring* لفاولر هذا رائحة [الرجل الوسيط](../الرجل-الوسيط/)، وعلاجها Remove Middle Man. ولا قاعدة تحسم التوازن؛ احكم بأي جانب يتغير أكثر وأي المستدعين يحتاج إلى المعرفة.

يتفاعل القانون أيضًا تفاعلًا سيئًا مع بعض الأساليب المعمارية. ففي طبقة تقارير كثيفة القراءة، التنقل في رسم نتائج استعلام هو الغرض كله، وتحويله إلى كائنات غنية بالسلوك لا يشتري شيئًا. وفي نظام قائم على الخدمات، يُعبَّر عن روح القانون أفضل بـ«لا تعتمد على نموذج البيانات الداخلي لخدمة أخرى» منه بقواعد عن استدعاءات الطرق.

أخيرًا، لا يعالج القانون إلا الاقتران البنيوي. فيمكنك الالتزام به تمامًا ومع ذلك تملك شيفرة مقترنة بإحكام، مثلًا عبر حالة مشتركة قابلة للتغيير أو افتراضات ترتيب زمني.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعتمد المستدعون على أصناف أقل وبنية داخلية أقل | يضيف طرق تمرير قد تضخّم الواجهات |
| تبقى إعادة الهيكلة الداخلية محلية للصنف المالك | قد يدفع مسؤوليات غير مترابطة إلى الكائن الأول في السلسلة |
| يشجع على أن يعيش السلوك مع البيانات التي يستخدمها | تفسيرات عدّ النقاط تحظر شيفرة غير ضارة |
| يبسّط الاختبارات: محاكاة وإعدادات متداخلة أقل | أقل طبيعية لبنى البيانات ونتائج الاستعلامات |
| يجعل رسوم الكائنات أسهل تغييرًا وإعادة هيكلة | قد تحجب طرق الغلاف أين يحدث العمل فعلًا |

التوتر المحوري بين معرفة المستدعي ومساحة سطح الخادم. كل سلسلة تزيلها تنقل المعرفة من مستدعين كثيرين إلى صنف واحد، وهذا جيد حتى يصبح ذلك الصنف لوحة تحويل تمرر كل طلب. طبّق القانون حيث يُرجّح أن تتغير البنية الداخلية وحيث يتشارك عدة مستدعين الحاجة نفسها؛ وتسامح مع سلسلة قصيرة للقراءة فقط حيث البنية مستقرة ولا يهتم إلا مستدعٍ واحد.

## أنماط ذات صلة

- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): أخبر الكائنات بما تفعله بدلًا من استجواب حالتها؛ واتباعه يستوفي القانون عادةً.
- [إخفاء المعلومات](../إخفاء-المعلومات/): المبدأ الأوسع؛ يخفي القانون كيف يُوصَل رسم الكائنات.
- [سلاسل الرسائل](../سلاسل-الرسائل/): رائحة الشيفرة التي تشير إلى انتهاك.
- [إخفاء المفوَّض](../إخفاء-المفوَّض/): إعادة الهيكلة التي تزيل سلسلة بإضافة طريقة تمرير.
- [الرجل الوسيط](../الرجل-الوسيط/): الرائحة المعاكسة، حين يُفرط في التمرير.
- [حسد الميزات](../حسد-الميزات/): طريقة مهتمة ببيانات كائن آخر أكثر من بياناتها، كثيرًا ما توجد في نهاية سلسلة.
- [الاقتران المنخفض](../الاقتران-المنخفض/): مبدأ GRASP الذي يجعله القانون ملموسًا لاستدعاءات الطرق.
- [الواجهة الانسيابية](../الواجهة-الانسيابية/): تصميم متعمد لا تنتهك فيه الاستدعاءات المتسلسلة القانون.

## المراجع وقراءات إضافية

- Karl J. Lieberherr وIan M. Holland وArthur J. Riel، «Object-Oriented Programming: An Objective Sense of Style»، *OOPSLA '88 Proceedings*، ACM، 1988، الصفحات 323–334. <https://doi.org/10.1145/62083.62113>
- Karl J. Lieberherr وIan M. Holland، «Assuring Good Style for Object-Oriented Programs»، *IEEE Software* 6(5)، 1989، الصفحات 38–48. <https://doi.org/10.1109/52.35588>
- Karl J. Lieberherr، *Adaptive Object-Oriented Software: The Demeter Method with Propagation Patterns*، PWS Publishing، 1996.
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer*، طبعة الذكرى العشرين، Addison-Wesley، 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008، الفصل 6، «Objects and Data Structures».
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يتناول سلاسل الرسائل، والوسيط، وإخفاء المفوَّض، وإزالة الوسيط. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «TellDontAsk»، martinfowler.com، 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- David Bock، «The Paperboy, The Wallet, and The Law of Demeter»، ورقة تعليمية واسعة التداول عن القانون.
- ويكيبيديا، «Law of Demeter». <https://en.wikipedia.org/wiki/Law_of_Demeter>
