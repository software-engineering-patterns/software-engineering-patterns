---
title: هوس الأنواع البدائية
slug: هوس-الأنواع-البدائية
category: code-smells
kind: code-smell
summary: تُمثَّل مفاهيم المجال مثل المال، والمعرّفات، وعناوين البريد، والوحدات بنصوص وأرقام مجردة بدلًا من أنواع خاصة بها.
aliases:
  - هوس الأنواع البدائية
  - الكود المكتوب بالنصوص
  - Primitive Obsession
  - Stringly Typed Code
tags:
  - refactoring
  - type-safety
  - domain-modeling
  - value-objects
related:
  - كائن-القيمة
  - النوع-الموسوم
  - حلّل-لا-تتحقق
  - استبدال-النوع-البدائي-بكائن
  - كتل-البيانات
  - المال
  - الرقم-السحري
  - التبديلات-المتكررة
---
# هوس الأنواع البدائية

## ملخص

هوس الأنواع البدائية عادة تمثيل أفكار المجال بالأنواع المدمجة في اللغة: سعر كـ`number`، ومعرّف عميل كـ`string`، وعنوان بريد كـ`string`، وحالة طلب كـ`string`، ومسافة كـ`number` تعيش وحدتها في تعليق. يُترجم الكود، لكن الأنواع لا تقول شيئًا تقريبًا، فتنتهي القواعد حول تلك القيم (الصيغ الصالحة، والعمليات المسموحة، والوحدات، والعملات) مبعثرة أو مفقودة. والعلاج إعطاء كل مفهوم نوعًا صغيرًا خاصًا به وتركه يحمل قواعده.

## الأعراض

- تواقيع دوال مليئة بـ`string` و`number` حيث تؤدي أسماء المعاملات كل الشرح: `transfer(fromAccountId: string, toAccountId: string, amount: number, currency: string)`.
- التحقق من الصيغة نفسها (بريد، ورمز بريدي، وSKU، ورقم هاتف) مكررًا عند نقاط دخول كثيرة، كثيرًا بتعبيرات نمطية مختلفة قليلًا.
- تعليقات أو أعراف تسمية تقف مكان الأنواع: `timeoutMs`، و`priceCents`، و`weightKg`، و`// ISO 4217 code`.
- حساب يتجاهل المعنى: جمع مبالغ بعملات مختلفة، أو مقارنة مدة بالثواني بأخرى بالميلي ثواني، أو تقريب المال بالفاصلة العائمة.
- رموز أنواع محفوظة في نصوص أو أرقام (`status: "pending" | "paid"` أفضل، لكن `string` البسيطة شائعة)، مع تبديلات عليها في أماكن كثيرة. انظر [التبديلات المتكررة](../التبديلات-المتكررة/).
- أخطاء بُدّل فيها معرّفان من نوعين مختلفين: مُرِّر معرّف طلب حيث كان معرّف عميل متوقعًا. ولم يستطع المترجم التقاطه لأن كليهما `string`.
- وحدات أدوات بأسماء مثل `stringUtils` أو `moneyHelpers` تحمل سلوكًا ينبغي أن ينتمي إلى نوع مجال.

## لماذا يضر

الأنواع أرخص توثيق وأرخص اختبار ستحصل عليه أبدًا. وهوس الأنواع البدائية يتخلى عن كليهما.

- **تتدفق القيم غير الصالحة بحرية.** يستطيع `string` حمل أي شيء، فكل دالة تتلقى عنوان بريد يجب إما أن تعيد التحقق منه أو تثق بأن أحدًا فعل. وعمليًا تنسى بعض المسارات، وتبلغ البيانات المشوهة قاعدة البيانات أو مزوّد الدفع.
- **تُترجم أخطاء الخلط.** حين تتشارك المعرّفات، والمبالغ، والوحدات نوعًا بدائيًا، يكون تبديلها خطأً صامتًا. وأشهر مثال لخلط الوحدات فقدان [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) التابع لـNASA عام 1999، حين أنتج برنامج قيم دفع بوحدة رطل-قوة ثانية واستهلكها آخر بوحدة نيوتن ثانية. ورهاناتك أقل، لكن الآلية نفسها.
- **لا مسكن للسلوك.** يحتاج المال قواعد تقريب، وفحوص عملة، وتنسيقًا. ولا يستطيع `number` حملها، فتنتشر عبر الخدمات والمساعدات، وكل نسخة تقرّب بشكل مختلف قليلًا. ويقود ذلك الانتشار إلى [جراحة البندقية](../جراحة-البندقية/) حين تتغير قاعدة.
- **تتسرب الدقة والتمثيل.** استخدام `number` بالفاصلة العائمة للمال يدعو أخطاء مثل `0.1 + 0.2 !== 0.3`. وحالما يكون التمثيل بدائيًا مجردًا في كل مكان، يعني تغييره (إلى وحدات صغرى صحيحة، أو إلى `bigint`) لمس كل استخدام.
- **يخفي الكود المجال.** قارئ يرى `(string, string, number, string)` لا يتعلم شيئًا. وقارئ يرى `(AccountId, AccountId, Money)` يتعلم المجال.

باختصار، يتخلى هوس الأنواع البدائية عن [أمان الأنواع](https://en.wikipedia.org/wiki/Type_safety) بالضبط حيث تعيش قواعد عملك.

## الأسباب

- **البدائيات دائمًا في المتناول.** كتابة `string` لا تكلف شيئًا؛ وكتابة صنف تكلف بضع دقائق واسمًا. وتحت الضغط، يفوز البدائي كل مرة.
- **الحدود بدائية.** HTTP، وJSON، وSQL، ومتغيرات البيئة كلها تتحدث بالنصوص والأرقام. والكود الذي يقرؤها يحتفظ بالأنواع البدائية ما لم يحوّل أحدهم عن قصد.
- **اعتقاد بأن الأنواع الصغيرة عبء.** يرى بعض المطورين صنفًا بحقل واحد تكلفًا، أو يقلقون بشأن الأداء. وفي TypeScript، لا يكلف النوع الموسوم شيئًا وقت التشغيل.
- **متطلبات تدريجية.** يبدأ سعر كـ`number` في متجر بعملة واحدة. وبعد عامين يبيع المتجر باليورو أيضًا، و`number` في كل مكان.
- **رموز أنواع بدلًا من أنواع.** تمثيل المتغيرات برمز نصي أو صحيح، بدلًا من أنواع متمايزة أو [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union)، شكل كلاسيكي من الرائحة.

## مثال

تدفع وحدة مدفوعات لسوق إلكتروني للبائعين. وكل شيء بدائي.

```typescript
interface Payout {
  sellerId: string;
  orderId: string;
  amount: number;   // dollars, or is it cents?
  currency: string; // "USD", "EUR", ...
  email: string;
}

function platformFee(amount: number): number {
  return Math.round(amount * 0.12 * 100) / 100; // 12%, rounded to cents
}

function createPayout(orderId: string, sellerId: string, gross: number, currency: string, email: string): Payout {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Invalid email");
  return { sellerId, orderId, amount: gross - platformFee(gross), currency, email };
}

function totalPaidOut(payouts: Payout[]): number {
  return payouts.reduce((sum, p) => sum + p.amount, 0); // adds USD to EUR without complaint
}

// Arguments swapped: sellerId and orderId are both strings, so this compiles.
const p = createPayout("seller_81", "ord_1042", 199.99, "USD", "shop@example.com");
```

تختبئ أربع مشكلات في هذا المقتطف القصير. بُدّل `orderId` و`sellerId` عند موضع الاستدعاء ولم يلاحظ شيء. و`amount` دولارات بالفاصلة العائمة، فقد تنجرف الرسوم بسنت. و`totalPaidOut` يجمع بسعادة الدولارات إلى اليورو. والتعبير النمطي للبريد واحد من عدة في قاعدة الكود؛ وتستخدم وحدة تسجيل البائعين آخر مختلفًا.

تطبّق إعادة الهيكلة [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/) على المال والبريد، وتستخدم [النوع الموسوم](../النوع-الموسوم/) للمعرّفات، الذي لا يكلف شيئًا وقت التشغيل.

```typescript
// Identifiers: zero-cost nominal types.
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };
export type SellerId = Brand<string, "SellerId">;
export type OrderId = Brand<string, "OrderId">;

export const SellerId = (raw: string): SellerId => {
  if (!raw.startsWith("seller_")) throw new Error(`Not a seller id: ${raw}`);
  return raw as SellerId;
};
export const OrderId = (raw: string): OrderId => {
  if (!raw.startsWith("ord_")) throw new Error(`Not an order id: ${raw}`);
  return raw as OrderId;
};

// Money: integer minor units plus a currency, with the rules inside.
export type Currency = "USD" | "EUR" | "GBP";

export class Money {
  private constructor(readonly minorUnits: number, readonly currency: Currency) {}

  static of(minorUnits: number, currency: Currency): Money {
    if (!Number.isSafeInteger(minorUnits)) throw new Error("Money must be a whole number of minor units");
    return new Money(minorUnits, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits + other.minorUnits, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }

  percent(rate: number): Money {
    return new Money(Math.round((this.minorUnits * rate) / 100), this.currency);
  }

  format(locale = "en-US"): string {
    return new Intl.NumberFormat(locale, { style: "currency", currency: this.currency }).format(this.minorUnits / 100);
  }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new Error(`Cannot combine ${this.currency} with ${other.currency}`);
  }
}

// Email: parsed once, trusted afterwards.
export class EmailAddress {
  private constructor(readonly value: string) {}

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(trimmed);
  }

  toString(): string {
    return this.value;
  }
}

interface Payout { sellerId: SellerId; orderId: OrderId; net: Money; email: EmailAddress }

const PLATFORM_FEE_PERCENT = 12;

function createPayout(orderId: OrderId, sellerId: SellerId, gross: Money, email: EmailAddress): Payout {
  return { sellerId, orderId, net: gross.minus(gross.percent(PLATFORM_FEE_PERCENT)), email };
}

function totalPaidOut(payouts: Payout[], currency: Currency): Money {
  return payouts.reduce((sum, p) => sum.plus(p.net), Money.zero(currency)); // throws on mixed currencies
}

// Usage: raw input is converted once, at the edge.
const payout = createPayout(
  OrderId("ord_1042"),
  SellerId("seller_81"),
  Money.of(19_999, "USD"),
  EmailAddress.parse("Shop@Example.com"),
);
console.log(payout.net.format()); // "$175.99"

// createPayout(SellerId("seller_81"), OrderId("ord_1042"), ...) is now a compile error.
```

يحمل كل مفهوم الآن قواعده. يفشل تبديل المعرّفات وقت الترجمة. والمال سنتات صحيحة، فـ12 بالمئة من 199.99 دولارًا تُقرَّب مرة، في مكان واحد، إلى 24.00 دولارًا، والصافي 175.99 دولارًا. وخلط العملات يرمي خطأً بدلًا من إنتاج مجموع بلا معنى. ويُطبَّع البريد ويُتحقق منه مرة واحدة بالضبط، عند الحافة، وهي الفكرة الجوهرية خلف [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): حالما تحمل `EmailAddress`، لا تحتاج فحصه مجددًا أبدًا.

لا تحتاج صنفًا لكل شيء. استخدم نوعًا موسومًا حين لا يكون للمفهوم سلوك يتجاوز الهوية (معظم المعرّفات). واستخدم صنفًا أو كائنًا غير قابل للتغيير بدوال حين تكون له قواعد وعمليات (المال، والبريد، ونطاقات التواريخ). واستخدم اتحادًا من القيم الحرفية النصية لمجموعة صغيرة مغلقة من الرموز، ورقّه إلى أنواع متعددة الأشكال حين يبدأ السلوك بالتنوع حسب الرمز.

## عمليات إعادة الهيكلة المفيدة

- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): العلاج الأساسي. غلّف البدائي في صنف صغير، ثم انقل السلوك الذي يستخدمه إلى ذلك الصنف. وفي الطبعة الأولى من *Refactoring* ظهر هذا باسم Replace Data Value with Object.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): حين يقود رمز نوع بدائي سلوكًا مختلفًا، حوّل الرموز إلى أنواع.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): المتابعة الطبيعية حالما تصبح رموز الأنواع أنواعًا.
- [استخراج صنف](../استخراج-صنف/) و[إدخال كائن معاملات](../إدخال-كائن-معاملات/): حين تنتقل عدة بدائيات معًا (المبلغ والعملة، مثلًا)، تكون [كتل البيانات](../كتل-البيانات/) أيضًا، وينبغي أن تصبح كائنًا واحدًا.
- [استبدال القيمة الحرفية السحرية](../استبدال-القيمة-الحرفية-السحرية/): أعطِ أسماء للقيم الحرفية التي تميل البدائيات إلى جذبها، مثل `0.12` أو `"USD"`.

## متى تستخدمه

هذه المواقف التي يكون فيها تحمّل الرائحة خيارًا معقولًا.

- عند حدود النظام، البدائيات التمثيل الصحيح. ينبغي أن تبقى حمولات JSON، وصفوف قواعد البيانات، ومعاملات URL، وحقول السجلات بدائية؛ وحوّل إلى أنواع المجال حالما تعبر البيانات إلى كودك، وعُد إلى الخارج متأخرًا قدر الإمكان.
- ليس للقيمة قواعد ولا سلوك، وتظهر في مكان أو مكانين. لافتة عرض أو ملاحظة نص حر `string`، وتغليفها لا يضيف شيئًا.
- الكود الرقمي الحرج للأداء (الهندسة، ومعالجة الإشارات، وفيزياء الألعاب) حيث لتخصيص الكائنات في حلقة ضيقة كلفة مقيسة. وتتجنب الأنواع الموسومة في TypeScript الكلفة مع إبقاء بعض الأمان.
- النصوص البرمجية والنماذج الأولية قصيرة العمر، حيث سيُرمى الكود قبل أن يؤذي غياب الأنواع.

## متى لا تستخدمه

هذه المواقف التي ينبغي أن تصلح فيها الرائحة بدلًا من التعايش معها.

- المال، والكميات بوحدات، والمدد. هذه تسبب أخطاء مكلفة حين يُساء التعامل معها، والقواعد (التقريب، والعملة، والتحويل) دقيقة بما يكفي لتستحق مسكنًا واحدًا.
- معرّفات كيانات مختلفة تتدفق عبر الدوال نفسها. ومعرّف مبدّل قد يخصم من العميل الخطأ أو يسرّب بيانات عبر المستأجرين.
- قيم بصيغة متحقق منها (بريد، ورقم هاتف، وIBAN، وSKU) تدخل النظام عبر أكثر من مسار.
- رموز أنواع تبدّل عليها عدة وحدات.
- أي بدائي تشرح معناه حاليًا بلاحقة (`Ms`، و`Cents`، و`Kg`) أو تعليق.

## أنماط ذات صلة

- [كائن القيمة](../كائن-القيمة/): نمط التصميم الذي يعالج هذه الرائحة: نوع صغير غير قابل للتغيير معرّف بقيمته ويحمل قواعده.
- [النوع الموسوم](../النوع-الموسوم/): تقنية في TypeScript للأنواع الاسمية بلا كلفة وقت التشغيل، مثالية للمعرّفات.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): حوّل المدخل الخام إلى نوع دقيق مرة، عند الحد، حتى يعتمد عليه باقي الكود.
- [المال](../المال/): كائن القيمة الكلاسيكي للمبالغ المالية، من *Patterns of Enterprise Application Architecture* لـFowler.
- [كتل البيانات](../كتل-البيانات/): عدة قيم تنتمي معًا. هوس الأنواع البدائية قيمة واحدة تريد نوعًا؛ وكتل البيانات مجموعة تريد واحدًا.
- [الرقم السحري](../الرقم-السحري/): قيمة حرفية غير مشروحة. ذات صلة لأن البدائيات تجذب القيم الحرفية، لكن الثابت المسمى ما زال يترك مشكلة النوع دون حل.
- [التبديلات المتكررة](../التبديلات-المتكررة/): العاقبة الشائعة لإبقاء رموز الأنواع بدائيات.

## المراجع وقراءات إضافية

- Martin Fowler، بمساهمات من Kent Beck، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Primitive with Object»، كتالوج عمليات إعادة الهيكلة. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler، «ValueObject»، martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Money». <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003.
- Ward Cunningham، «The CHECKS Pattern Language of Information Integrity»، 1994، بما فيها نمط Whole Value. <https://c2.com/ppr/checks.html>
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia، «Mars Climate Orbiter». <https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
