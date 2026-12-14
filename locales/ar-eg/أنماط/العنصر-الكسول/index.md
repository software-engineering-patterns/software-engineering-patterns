---
title: العنصر الكسول
slug: العنصر-الكسول
category: code-smells
kind: code-smell
summary: دالة، أو صنف، أو مستوى هرمية يفعل أقل من أن يبرر الاسم والملف واللاتوجيه المباشر الذي يضيفه.
aliases:
  - العنصر الكسول
  - الصنف الكسول
  - Lazy Element
  - Lazy Class
tags:
  - refactoring
  - simplicity
  - dispensables
  - indirection
related:
  - تضمين-دالة
  - تضمين-صنف
  - طي-الهرمية
  - العمومية-التخمينية
  - الرجل-الوسيط
  - الشيفرة-الميتة
  - أبقها-بسيطة
  - اللاتوجيه-المباشر
---
# العنصر الكسول

## ملخص

العنصر الكسول عنصر برنامج (دالة، أو صنف، أو وحدة، أو مستوى في هرمية وراثة) لم يعد يحمل وزنه. جسمه بسيط بقدر اسمه تقريبًا، فيضيف قفزة للقارئ دون أن يضيف معنى. أدرج Martin Fowler وKent Beck هذه الرائحة باسم «Lazy Class» (الصنف الكسول) في الطبعة الأولى من *Refactoring* (1999)؛ ووسّعتها الطبعة الثانية (2018) إلى «Lazy Element» لأن الدوال والهرميات يمكن أن تكون كسولة أيضًا. والعلاج عادةً تضمين العنصر في مستدعيه وحذفه.

## الأعراض

- صنف بطريقة قصيرة واحدة وبلا حالة خاصة به، أو بحالة لا تقرؤها إلا تلك الطريقة الواحدة.
- دالة جسمها تعبير واحد يُقرأ بوضوح اسمها نفسه: `getZone(order)` تعيد `order.zone`.
- صنف أساس مجرد بصنف فرعي واحد بالضبط، حيث لا يضيف الأساس سلوكًا ويتجاوز الفرعي كل شيء.
- ملف أو وحدة تحتوي تصديرًا تافهًا واحدًا ويُستورد في مكان واحد.
- تفتح التعريف لتفهم استدعاءً، فتجد أن موضع الاستدعاء كان سيكون أوضح لو كُتب الجسم مضمنًا.
- تعليقات مراجعة كود مثل «لماذا هذا صنف مستقل؟» لا يستطيع أحد الإجابة عنها.

لاحظ ما *ليس* عرضًا: الصغر. دالة من سطرين تسمى `isEligibleForFreeShipping` تغلّف شرطًا مركبًا تؤدي عملًا حقيقيًا، لأن اسمها يشرح نية لا يشرحها الجسم. وFowler مناصر قوي للدوال الصغيرة جدًا؛ والاختبار هل يقول الاسم أكثر من الجسم، لا كم سطرًا هناك.

## لماذا يضر

**كل عنصر يكلف انتباهًا.** كل صنف أو دالة شيء يجب على القارئ إيجاده، وفتحه، وفهمه، وتذكره. وحين يحمل معنى، تشتري تلك الكلفة [تجريدًا](https://en.wikipedia.org/wiki/Abstraction_(computer_science)). وحين لا يحمل شيئًا، تكون الكلفة عبئًا خالصًا. والحكمة التي تسمى كثيرًا [المبرهنة الأساسية لهندسة البرمجيات](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering) تقول إن أي مشكلة يمكن حلها بمستوى آخر من [اللاتوجيه المباشر](../اللاتوجيه-المباشر/)، ونتيجتها المعتادة تحذّر من أن المستويات الكثيرة جدًا تصبح مشكلة بذاتها.

**يوحي بتصميم غير موجود.** صنف `ZoneRateLookup` يوحي بأن ثمة شيئًا مثيرًا في البحث عن الأسعار: تخزين مؤقت، أو مصدر بعيد، أو إصدارات. فيذهب القرّاء بحثًا عن ذلك التعقيد ويضيعون الوقت حين لا يوجد. والأسوأ أنهم قد يبدؤون الإضافة إلى الصنف لأن وجوده يوحي بأن ذلك المنطق ينتمي إليه.

**يبعثر المنطق البسيط.** ثلاثة عناصر كسولة منتشرة عبر ثلاثة ملفات تحوّل حسابًا من عشرة أسطر إلى رحلة بحث عن كنز. ويسمي John Ousterhout هذه «الوحدات الضحلة»: واجهتها معقدة تقريبًا بقدر تنفيذها، فلا تخفي شيئًا.

**يبطئ التغيير.** كل عنصر إضافي مكان آخر للتحديث حين يتغير شكل البيانات، ومُنشئ آخر للتوصيل، وكائن محاكاة آخر في اختبار.

## الأسباب

- **الانكماش بعد إعادة الهيكلة.** كان الصنف يومًا يفعل الكثير؛ ثم انتقل السلوك إلى مكان آخر وبقيت القشرة. وهذا أشيع سبب، وبريء.
- **نمو مخطط لم يحدث أبدًا.** أنشأ أحدهم العنصر متوقعًا أن ينمو. وحين يكون النمو متوقعًا صراحةً، تتداخل الرائحة مع [العمومية التخمينية](../العمومية-التخمينية/).
- **اتباع القواعد.** «كل مفهوم يحصل على صنفه» أو «يجب أن تكون كل دالة أقل من خمسة أسطر» مطبقة بلا تقدير.
- **مراسم أطر العمل.** يصر قالب طبقي على خدمة، ومدير، ومساعد لكل كيان، حتى حين لا يكون لأحدها ما يفعله.
- **الخوف من الحذف.** تبدو إزالة صنف أخطر من تركه، فتتراكم العناصر الكسولة.

## مثال

تحسب وحدة شحن كلفة إرسال طلب وتُخطر العميل. ومع الوقت، بُسّط منطقها، لكن بنيتها لم تُبسَّط.

```typescript
interface Order {
  id: string;
  customerEmail: string;
  weightGrams: number;
  destinationZone: "domestic" | "international";
}

interface Mailer {
  deliver(message: { to: string; subject: string; text: string }): Promise<void>;
}

const ZONE_RATES_CENTS_PER_KG = { domestic: 450, international: 1_800 } as const;

// Once fetched rates from a carrier API; now just reads a constant.
class ZoneRateLookup {
  rateFor(zone: Order["destinationZone"]): number {
    return ZONE_RATES_CENTS_PER_KG[zone];
  }
}

function getZone(order: Order): Order["destinationZone"] {
  return order.destinationZone;
}

class ShippingCostCalculator {
  private readonly rates = new ZoneRateLookup();

  calculate(order: Order): number {
    return Math.ceil(order.weightGrams / 1000) * this.rates.rateFor(getZone(order));
  }
}

abstract class BaseNotifier {
  protected formatSubject(subject: string): string {
    return subject;
  }
  abstract send(to: string, subject: string, body: string): Promise<void>;
}

class EmailNotifier extends BaseNotifier {
  constructor(private readonly mailer: Mailer) {
    super();
  }

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject: this.formatSubject(subject), text: body });
  }
}
```

أربعة عناصر كسولة هنا. `ZoneRateLookup` يغلّف بحثًا في كائن. و`getZone` تغلّف قراءة خاصية. و`ShippingCostCalculator` صنف بلا حالة تستحق الامتلاك، يحمل حسابًا واحدًا. و`BaseNotifier` له صنف فرعي واحد وطريقته الملموسة الوحيدة تعيد وسيطتها دون تغيير.

تطبيق [تضمين صنف](../تضمين-صنف/)، و[تضمين دالة](../تضمين-دالة/)، و[طي الهرمية](../طي-الهرمية/) يترك المنطق في مكان واحد مقروء. وتُدخل دالة جديدة واحدة عن قصد، لأن اسمها يقول شيئًا لا يقوله الحساب:

```typescript
const billableKilograms = (weightGrams: number): number => Math.ceil(weightGrams / 1000);

export function shippingCostCents(order: Order): number {
  return billableKilograms(order.weightGrams) * ZONE_RATES_CENTS_PER_KG[order.destinationZone];
}

export class EmailNotifier {
  constructor(private readonly mailer: Mailer) {}

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject, text: body });
  }
}
```

والاستخدام، الذي أصبح أبسط كأثر جانبي، لأن المستدعين لم يعودوا يبنون كائن حاسبة:

```typescript
export async function confirmShipment(order: Order, notifier: Pick<EmailNotifier, "send">): Promise<void> {
  const cost = shippingCostCents(order);
  await notifier.send(
    order.customerEmail,
    `Order ${order.id} has shipped`,
    `Shipping charged: $${(cost / 100).toFixed(2)}`,
  );
}
```

نوع المعامل `Pick<EmailNotifier, "send">` يعني أن الاختبارات تستطيع تمرير أي كائن بطريقة `send` مطابقة. وفي TypeScript، يجعل [نظام الأنواع البنيوي](https://en.wikipedia.org/wiki/Structural_type_system) صنف الأساس غير ضروري للاستبدال، وهذا سبب كون الهرميات ذات الصنف الفرعي الواحد كسولة كثيرًا في هذه اللغة.

## عمليات إعادة الهيكلة المفيدة

- [تضمين دالة](../تضمين-دالة/): استبدل استدعاءات دالة جسمها واضح كاسمها، ثم احذفها.
- [تضمين صنف](../تضمين-صنف/): انقل ميزات صنف يفعل القليل جدًا إلى الصنف الذي يستخدمه، ثم احذفه. وهذا عكس [استخراج صنف](../استخراج-صنف/).
- [طي الهرمية](../طي-الهرمية/): ادمج صنفًا أبًا وصنفًا فرعيًا لم يعودا مختلفين بما يكفي ليكونا منفصلين.
- [إزالة الشيفرة الميتة](../إزالة-الشيفرة-الميتة/): حين يُظهر التضمين أن العنصر لم يُستخدم إطلاقًا، احذفه مباشرة.
- [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/): حين يكون العنصر كسولًا لأنه لا يفعل إلا تمرير الاستدعاءات إلى كائن آخر.

## متى تستخدمه

تحمّل عنصر كسول معقول حين:

- يكون واجهة منشورة (واجهة برمجية مصدَّرة لمكتبة، أو عقد إضافة، أو حد وحدة يعتمد عليه فريق آخر) وإزالته ستكسر المستهلكين بلا مكسب لهم.
- يكون نقطة فصل تستخدمها فعلًا: غلاف صغير حول الساعة، أو نظام الملفات، أو SDK لطرف ثالث يتيح للاختبارات استبدال بديل مزيف.
- يسمّي مفهوم مجال يناقشه الفريق، والتنفيذ بسيط اليوم لكن الاسم جزء من [اللغة المشتركة](https://martinfowler.com/bliki/UbiquitousLanguage.html).
- يعزل تبعية تتوقع استبدالها قريبًا لسبب ملموس ومجدول، لا افتراضي.
- العنصر صغير حقًا لكن اسمه يشرح النية أفضل من جسمه، وهذا ليس عنصرًا كسولًا إطلاقًا.

## متى لا تستخدمه

ضمّن العنصر بدلًا من تحمّله حين:

- يفتحه القرّاء مرارًا، فلا يجدون شيئًا مثيرًا، ويعودون إلى المستدعي.
- يُضاف إليه منطق جديد لمجرد أنه موجود، فتنمو مسؤولية في غير مكانها.
- يكون واحدًا من عدة طبقات كسولة مكدسة بعضها فوق بعض، فيسافر استدعاء بسيط عبر ثلاثة ملفات.
- يوجد فقط لأن «قد نحتاجه لاحقًا» ولم يأتِ اللاحق؛ عامله [العمومية التخمينية](../العمومية-التخمينية/) وأزله.
- يفرض توصيلًا إضافيًا، مثل تسجيلات حقن التبعيات أو إعدادات المحاكاة، يكلف أكثر مما يستحقه العنصر.

## أنماط ذات صلة

- [العمومية التخمينية](../العمومية-التخمينية/): عنصر مبني لمستقبل متخيل كسول لسبب محدد؛ ويغطي العنصر الكسول العناصر الرقيقة لأي سبب، كثيرًا بعد الانكماش.
- [الرجل الوسيط](../الرجل-الوسيط/): صنف تمرر طرقه في الغالب إلى كائن آخر؛ نوع محدد من الكسل في التفويض.
- [الشيفرة الميتة](../الشيفرة-الميتة/): كود لا يُشغَّل أبدًا؛ والعنصر الكسول مُستخدم، لكنه لا يضيف شيئًا.
- [تضمين دالة](../تضمين-دالة/)، و[تضمين صنف](../تضمين-صنف/)، و[طي الهرمية](../طي-الهرمية/): عمليات إعادة الهيكلة التي تزيل الرائحة.
- [أبقها بسيطة](../أبقها-بسيطة/): المبدأ الذي تنتهكه الرائحة.
- [اللاتوجيه المباشر](../اللاتوجيه-المباشر/): كل عنصر يضيف لاتوجيهًا مباشرًا؛ وهذه الرائحة لاتوجيه مباشر توقف عن دفع ثمنه.
- [الصنف الكبير](../الصنف-الكبير/): الإخفاق المعاكس؛ والاستخراج من صنف كبير قد يتجاوز الحد وينتج قطعًا كسولة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى، Addison-Wesley، 1999، حيث تظهر الرائحة باسم «Lazy Class».
- Martin Fowler، «Inline Class»، كتالوج Refactoring. <https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler، «Inline Function»، كتالوج Refactoring. <https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler، «Collapse Hierarchy»، كتالوج Refactoring. <https://refactoring.com/catalog/collapseHierarchy.html>
- John Ousterhout، *A Philosophy of Software Design*، Yaknyam Press، 2018، الفصل 4، «Modules Should Be Deep».
- Mika Mäntylä وJari Vanhanen وCasper Lassenius، «A Taxonomy and an Initial Empirical Study of Bad Smells in Code»، وقائع المؤتمر الدولي لصيانة البرمجيات (ICSM)، IEEE، 2003. يجمع Lazy Class مع روائح «الاستغناء».
- Martin Fowler، «CodeSmell»، martinfowler.com. <https://martinfowler.com/bliki/CodeSmell.html>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
