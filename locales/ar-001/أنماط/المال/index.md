---
title: المال
slug: المال
category: enterprise-application
kind: pattern
summary: مثّل المبلغ المالي كائن قيمة يقرن مبلغًا دقيقًا بعملته ويملك قواعد الحساب، والتقريب، والتوزيع، والتنسيق الخاصة به.
aliases:
  - المال
  - المبلغ النقدي
  - Money
  - Monetary Amount
tags:
  - poeaa
  - value-object
  - finance
  - precision
related:
  - كائن-القيمة
  - الكائن-غير-القابل-للتغيير
  - هوس-الأنواع-البدائية
  - القيمة-المضمّنة
  - استبدال-النوع-البدائي-بكائن
  - النوع-الموسوم
  - المونويد
---
# المال

## ملخص

المال [كائن القيمة](../كائن-القيمة/) يحمل مبلغًا دقيقًا مع عملته ويعرف كيف يجمع، ويطرح، ويضرب، ويقرّب، ويقسم، وينسّق نفسه. ويحل محل الأعداد ذات الفاصلة العائمة وسلاسل العملات المفككة التي تسبب أغلب أخطاء المال. فيرفض مبلغان بعملتين مختلفتين الجمع، ولا تفقد القسمة سنتًا أبدًا، ويحدث التقريب عن قصد، في مكان واحد، بقاعدة مسمّاة.

## أسماء أخرى

المبلغ النقدي (Monetary Amount)، الاسم المستخدم في Java Money and Currency API (JSR 354).

## الغرض

جعل فعل الأخطاء الشائعة مع المال (خلط العملات، وفقدان الدقة، والتقريب غير المتسق، وإسقاط البنسات في القسمة) مستحيلًا بمنح المبالغ النقدية نوعها الخاص غير القابل للتغيير بعمليات صحيحة.

## المشكلة

تخيّل متجرًا إلكترونيًا يبيع في الولايات المتحدة، ومنطقة اليورو، واليابان. الأسعار حقول `number`، والعملة تعيش في حقل `currency` منفصل على الطلب، حين يتذكر أحدهم ضبطه.

تصل هذه الأخطاء إلى الإنتاج خلال عام:

- **انحراف الفاصلة العائمة.** في JavaScript، `0.1 + 0.2` تساوي `0.30000000000000004`. لا يمكن تخزين أغلب الكسور العشرية بدقة في [حساب الفاصلة العائمة](https://en.wikipedia.org/wiki/Floating-point_arithmetic) الثنائي، فتختلف الإجماليات المحسوبة على بنود كثيرة أحيانًا مع مزوّد الدفع بسنت، وتعلّم التسوية الطلب.
- **عملات مختلطة.** سلة تحتوي بطاقة هدية مشتراة باليورو وأصنافًا مسعّرة بالدولار تجمع الرقمين. فيُحاسب العميل 70 «دولارًا» مقابل 50 دولارًا و20 يورو.
- **وحدات صغرى خاطئة.** تفترض الشيفرة أن لكل عملة سنتات. ليس للين الياباني وحدة صغرى، فيُرسل ¥1,500 إلى مزوّد الدفع 150,000، وللدينار الكويتي ثلاث خانات عشرية، فتُقرَّب أسعاره مبكرًا جدًا.
- **بنسات ضائعة.** يُقسم عرض ترويجي بـ$100.00 بالتساوي على ثلاثة بنود طلب: يحصل كلٌّ على $33.33، ويختفي $0.01 من المحاسبة.
- **تقريب غير متسق.** تُقرَّب الضريبة نصفًا لأعلى في السلة، ونصفًا لزوجي في الفاتورة، وتُبتر في خدمة الاسترداد، فيكون للطلب نفسه ثلاثة إجماليات.

كل إصلاح محلي والأخطاء تظل تعود، لأن نوع الرقم لا يعرف أنه مال. هذا [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/) في أغلى صوره.

## السياق والقوى المؤثرة

- **يجب أن يكون المال دقيقًا.** تسوّي أنظمة المحاسبة والدفع إلى أصغر وحدة عملة، ويلاحظ المدققون سنتًا مفقودًا.
- **لكل مبلغ عملة.** المبلغ بلا عملة بلا معنى، ولا يمكن دمج المبالغ بعملات مختلفة دون سعر صرف صريح.
- **تختلف العملات في الدقة.** يخصص [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) لكل عملة عددًا من خانات الوحدة الصغرى: اثنتان للدولار الأمريكي واليورو، وصفر للين، وثلاث للدينار الكويتي.
- **يجب أن تقرّب بعض العمليات.** ينتج تطبيق خصم 15% أو معدل ضريبة كسورًا من السنت، وقاعدة التقريب قرار عمل أو تنظيمي.
- **يجب أن تجمع القسمات إلى الكل.** يجب أن يحافظ توزيع مبلغ على البنود، أو الأقساط، أو الأطراف على الإجمالي بالضبط.
- **يلجأ المطورون إلى الأرقام.** الأرقام العادية مريحة ومدعومة في كل مكان: JSON، وقواعد البيانات، والمخططات البيانية.

## الحل

أنشئ نوع `Money` غير قابل للتغيير بحقلين: مبلغ دقيق وعملة. وامنحه العمليات التي يحتاجها النطاق واجعل كلًّا منها صحيحة:

- **تمثيل دقيق.** خزّن المبلغ عددًا صحيحًا من الوحدات الصغرى (السنتات، والبنسات، والينات) أو عددًا عشريًا عشوائي الدقة. ولا تخزّنه أبدًا عددًا ثنائيًا ذا فاصلة عائمة.
- **حساب آمن العملة.** يفحص الجمع، والطرح، والمقارنة أن المعاملين يتشاركان عملة ويرمي استثناءً إن لم يفعلا.
- **تقريب صريح.** يأخذ الضرب في عامل (معدل ضريبة، أو خصم، أو سعر صرف) نمط [تقريب](https://en.wikipedia.org/wiki/Rounding)، بافتراضي معقول مثل «قرّب النصف إلى الزوجي» (تقريب المصرفيين).
- **التوزيع.** تقسيم بالنسب يوزّع الوحدات الصغرى المتبقية حتى تجمع الأجزاء دائمًا إلى الكل.
- **التنسيق عند الحافة.** العرض المدرك للغة المحلية طريقة، منفصلة عن المبلغ المخزن.

يقدّم فاولر المال في *Patterns of Enterprise Application Architecture* (PoEAA) أحد الأنماط الأساسية، وتبرز معالجته النقاط نفسها: أبقِ العملة مع المبلغ، واحذر في التقريب، ووفّر طريقة توزيع لا تفقد البنسات. والمال المثال الأوسع استخدامًا لكائن القيمة، فكل ما في ذلك المدخل (عدم القابلية للتغيير، ومساواة القيمة، والتحقق عند الإنشاء) ينطبق هنا أيضًا.

المشاركون:

- **المال**: القيمة غير القابلة للتغيير بمبلغ، وعملة، وعمليات.
- **العملة**: رمز ISO 4217 مع خانات وحدتها الصغرى.
- **نمط التقريب**: قاعدة مسمّاة تُمرَّر إلى العمليات التي قد تنتج كسورًا.
- **مصدر سعر الصرف** (اختياري): خدمة خارجية تحوّل بين العملات صراحةً؛ ولا يحوّل المال نفسه ضمنيًا أبدًا.

## البنية

```mermaid
classDiagram
    class Money {
        <<value object>>
        +minor: bigint
        +currency: Currency
        +of(amount, currency)$ Money
        +plus(other) Money
        +minus(other) Money
        +times(factor, rounding) Money
        +allocate(ratios) Money[]
        +equals(other) boolean
        +format(locale) string
    }
    class Currency {
        <<ISO 4217 code>>
        minor unit digits
    }
    class RoundingMode {
        <<enumeration>>
        half-even
        half-up
        floor
        ceiling
    }
    Money --> Currency
    Money ..> RoundingMode : uses when multiplying
```

تقرن قيمة `Money` عدد `bigint` من الوحدات الصغرى بـ`Currency`. وتفحص العمليات التي تدمج قيمتين العملات أولًا. وتأخذ العمليات التي قد تنتج كسورًا من الوحدة الصغرى `RoundingMode`. والتوزيع والتنسيق طرق على القيمة، فلا يلمس المستدعون العدد الصحيح الخام أبدًا.

## مثال

يخزّن هذا التطبيق الوحدات الصغرى في `bigint`، فيكون دقيقًا لأي مبلغ، ويقبل العوامل العشرية سلاسلَ حتى لا تتحول `"0.0825"` أبدًا إلى كسر ثنائي غير دقيق.

```typescript
const MINOR_DIGITS = { USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3 } as const;
export type Currency = keyof typeof MINOR_DIGITS;
export type RoundingMode = "half-even" | "half-up" | "floor" | "ceiling";

export class CurrencyMismatchError extends Error {
  constructor(a: Currency, b: Currency) {
    super(`Cannot combine ${a} with ${b}`);
    this.name = "CurrencyMismatchError";
  }
}

// Parse a decimal string such as "0.0825" into an exact ratio [numerator, denominator].
function toRatio(value: string): [bigint, bigint] {
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new RangeError(`Not a decimal number: "${value}"`);
  const [, minus, whole = "0", fraction = ""] = match;
  const numerator = BigInt(whole + fraction) * (minus ? -1n : 1n);
  return [numerator, 10n ** BigInt(fraction.length)];
}

// Integer division with an explicit rounding rule. "half-up" rounds ties away from zero.
function divide(n: bigint, d: bigint, mode: RoundingMode): bigint {
  if (d < 0n) [n, d] = [-n, -d];
  const q = n / d; // truncates toward zero
  const r = n % d;
  if (r === 0n) return q;
  const sign = n < 0n ? -1n : 1n;
  const twiceRemainder = (r < 0n ? -r : r) * 2n;
  switch (mode) {
    case "floor": return sign < 0n ? q - 1n : q;
    case "ceiling": return sign > 0n ? q + 1n : q;
    case "half-up": return twiceRemainder >= d ? q + sign : q;
    case "half-even":
      if (twiceRemainder !== d) return twiceRemainder > d ? q + sign : q;
      return q % 2n === 0n ? q : q + sign;
  }
}

export class Money {
  private constructor(readonly minor: bigint, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(amount: string, currency: Currency): Money {
    const [n, d] = toRatio(amount);
    const scaled = n * 10n ** BigInt(MINOR_DIGITS[currency]);
    if (scaled % d !== 0n) throw new RangeError(`${amount} is more precise than ${currency} allows`);
    return new Money(scaled / d, currency);
  }

  static ofMinor(minor: bigint, currency: Currency): Money {
    return new Money(minor, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0n, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor + other.minor, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor - other.minor, this.currency);
  }

  times(factor: string, rounding: RoundingMode = "half-even"): Money {
    const [n, d] = toRatio(factor);
    return new Money(divide(this.minor * n, d, rounding), this.currency);
  }

  // Split by integer ratios; leftover minor units go to the first parts, so the sum is exact.
  allocate(ratios: readonly number[]): Money[] {
    if (ratios.length === 0 || ratios.some((r) => !Number.isInteger(r) || r < 0)) {
      throw new RangeError("Ratios must be non-negative integers");
    }
    const total = ratios.reduce((sum, r) => sum + BigInt(r), 0n);
    if (total === 0n) throw new RangeError("Ratios must not all be zero");

    const parts = ratios.map((r) => (this.minor * BigInt(r)) / total);
    let remainder = this.minor - parts.reduce((sum, p) => sum + p, 0n);
    const step = remainder < 0n ? -1n : 1n;
    for (let i = 0; remainder !== 0n; i = (i + 1) % parts.length) {
      if (ratios[i] === 0) continue;
      parts[i] = (parts[i] ?? 0n) + step;
      remainder -= step;
    }
    return parts.map((p) => new Money(p, this.currency));
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.minor === other.minor;
  }

  compareTo(other: Money): -1 | 0 | 1 {
    this.assertSameCurrency(other);
    return this.minor < other.minor ? -1 : this.minor > other.minor ? 1 : 0;
  }

  get isNegative(): boolean { return this.minor < 0n; }

  toDecimal(): string {
    const digits = MINOR_DIGITS[this.currency];
    const abs = (this.minor < 0n ? -this.minor : this.minor).toString().padStart(digits + 1, "0");
    const whole = digits ? abs.slice(0, -digits) : abs;
    const fraction = digits ? "." + abs.slice(-digits) : "";
    return (this.minor < 0n ? "-" : "") + whole + fraction;
  }

  // Display only: Number() is exact enough for formatting realistic amounts, never for arithmetic.
  format(locale = "en-US"): string {
    const digits = MINOR_DIGITS[this.currency];
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: this.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(this.toDecimal()));
  }

  toString(): string { return `${this.toDecimal()} ${this.currency}`; }
  toJSON(): { amount: string; currency: Currency } { return { amount: this.toDecimal(), currency: this.currency }; }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new CurrencyMismatchError(this.currency, other.currency);
  }
}
```

والآن المشكلات من بداية هذا المدخل، واحدة تلو الأخرى:

```typescript
// Exact sums: no floating-point drift.
const lines = [Money.of("0.10", "USD"), Money.of("0.20", "USD")];
const sum = lines.reduce((acc, m) => acc.plus(m), Money.zero("USD"));
console.log(sum.toString()); // "0.30 USD"

// Discounts and tax round once, by a named rule.
const subtotal = Money.of("19.99", "USD").times("3");       // 59.97 USD
const discount = subtotal.times("0.15");                      // 8.9955 -> 9.00 USD (half-even)
const taxed = subtotal.minus(discount).times("1.0825");       // 50.97 * 1.0825 = 55.175025 -> 55.18 USD
console.log(discount.toString(), taxed.format());             // "9.00 USD" "$55.18"

// Currencies with different minor units.
console.log(Money.of("1500", "JPY").minor);                   // 1500n, not 150000n
console.log(Money.of("12.345", "KWD").format("en-US"));       // "KWD 12.345"
// Money.of("12.345", "USD") throws: more precise than USD allows

// Splits never lose a cent.
const promo = Money.of("100.00", "USD").allocate([1, 1, 1]);
console.log(promo.map(String));                               // ["33.34 USD", "33.33 USD", "33.33 USD"]
const commission = Money.of("0.05", "USD").allocate([70, 30]);
console.log(commission.map(String));                          // ["0.04 USD", "0.01 USD"]

// Mixing currencies is an error, not a silent wrong total.
try {
  Money.of("50.00", "USD").plus(Money.of("20.00", "EUR"));
} catch (error) {
  console.log((error as Error).message);                      // "Cannot combine USD with EUR"
}
```

تحويل العملة عمدًا ليس طريقة على `Money` تجلب سعرًا. إنه خدمة منفصلة تأخذ سعرًا صراحةً، حتى يمكن تسجيل مصدر السعر وطابعه الزمني:

```typescript
interface ExchangeRate { from: Currency; to: Currency; rate: string; asOf: Date }

// Lives in the same module as Money, so it can reuse toRatio and divide.
function convert(amount: Money, rate: ExchangeRate, rounding: RoundingMode = "half-even"): Money {
  if (amount.currency !== rate.from) throw new CurrencyMismatchError(amount.currency, rate.from);
  const [n, d] = toRatio(rate.rate);
  const digitsDelta = MINOR_DIGITS[rate.to] - MINOR_DIGITS[rate.from];
  const numerator = amount.minor * n * 10n ** BigInt(Math.max(digitsDelta, 0));
  const denominator = d * 10n ** BigInt(Math.max(-digitsDelta, 0));
  return Money.ofMinor(divide(numerator, denominator, rounding), rate.to); // one rounding step
}

const yen = convert(Money.of("25.00", "USD"), { from: "USD", to: "JPY", rate: "151.37", asOf: new Date() });
console.log(yen.toString()); // "3784 JPY" (25 * 151.37 = 3784.25, rounded)
```

## متى تستخدمه

- حين يخزّن نظامك المبالغ النقدية، أو يحسبها، أو يعرضها: الأسعار، والفواتير، والمدفوعات، والرواتب، ودفاتر الأستاذ، والميزانيات.
- حين يمكن أن تظهر مبالغ بأكثر من عملة في أي مكان في النظام، ولو نادرًا.
- حين تطبّق نسبًا مئوية، أو معدلات ضريبة، أو خصومات، أو أسعار صرف تنتج كسورًا من الوحدة الصغرى.
- حين تقسم المبالغ على البنود، أو الأقساط، أو الشركاء، أو الحسابات ويجب أن تحافظ على الإجمالي.
- حين يجب أن تطابق التسوية مع مزوّد دفع، أو مصرف، أو نظام محاسبة إلى السنت.

## متى لا تستخدمه

- للكميات غير النقدية بقواعدها الخاصة (الأوزان، والمدد، والنسب المئوية). فاستخدم كائن قيمة مخصصًا لكلٍّ منها، مثل نوع كمية بوحدة.
- للتحليل الرقمي عالي الحجم (محاكاة المخاطر، وتوقع الأسعار) حيث النتائج التقريبية ذات الفاصلة العائمة مقبولة وتخصيص الكائنات بطيء جدًا. وحوّل إلى المال حين تصبح النتائج مبالغ سيدفعها أحد.
- للأسعار الكسرية تحت الوحدة الصغرى للعملة، مثل تسعير السحابة للوحدة أو أسعار الوقود بأعشار السنت. فاستخدم نوع «معدل» عشريًا عشوائي الدقة لتلك، ولا تنتج المال إلا حين تحسب مبلغًا مستحق الدفع.
- طريقةً لإخفاء تحويل العملات. فإن احتاجت الشيفرة مقارنة مبالغ بعملات مختلفة، اجعلها تستدعي خدمة تحويل صراحةً.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| حساب دقيق؛ بلا انحراف فاصلة عائمة | تخصص كل عملية حسابية كائنًا جديدًا |
| يخفق عدم تطابق العملات بصوت عالٍ بدلًا من إنتاج إجماليات خاطئة | يحتاج التسلسل، والاستمرارية، وعقود الواجهات البرمجية ربطًا صريحًا |
| التقريب صريح، ومسمّى، ومتسق | يجب أن يتعلم المطورون ألا يفكوا التغليف إلى `number` للراحة |
| يحافظ التوزيع على الإجماليات بالضبط | يجب صيانة البيانات الوصفية للعملات (الخانات الصغرى) وتحديثها أحيانًا |
| مكان واحد لتطبيق التنسيق والتحليل | لا تمتزج قيم `bigint` والعشرية بحرية مع الشيفرة والمكتبات الرقمية الموجودة |

التوتر المحوري بين الصحة والراحة. تتدفق الأرقام العادية في كل مكان بلا احتكاك وتخفق بهدوء، سنتًا في كل مرة. ويضيف نوع المال احتكاكًا عند كل حد (JSON، وأعمدة قاعدة البيانات، ومكتبات المخططات) ومقابل ذلك يجعل أغلى فئات الأخطاء مستحيلة. والاحتكاك أقل ما يكون حين تحوّل عند الحواف، حين يُحلَّل طلب وحين تُكتب استجابة، وتستخدم المال حصرًا في كل مكان بينهما.

## ملاحظات التنفيذ

- **اختر التمثيل.** الوحدات الصغرى الصحيحة (كما في المثال) بسيطة وسريعة؛ والعدد العشري عشوائي الدقة (`BigDecimal` في Java، و`decimal` في C#، و`decimal.Decimal` في Python) أكثر مرونة للدقة الوسيطة. وتجنب `number` في JavaScript للتخزين: فهو دقيق للأعداد الصحيحة حتى 2^53 − 1 فقط، وليس دقيقًا إطلاقًا لأغلب الكسور العشرية.
- **خزّن عمودين.** احفظ عمود مبلغ (عددًا صحيحًا من الوحدات الصغرى أو نوع `DECIMAL`) وعمود عملة، مربوطين بـ[القيمة المضمّنة](../القيمة-المضمّنة/). ولا تخزّن المال أبدًا في عمود فاصلة عائمة ثنائي.
- **أرسل سلاسل عبر السلك.** مثّل المبالغ في JSON سلاسل عشرية أو وحدات صغرى صحيحة برمز عملة صريح، ووثّق أيهما. تستخدم واجهات دفع برمجية كثيرة وحدات صغرى صحيحة؛ فافحص قواعد كل مزوّد للعملات عديمة الخانات العشرية.
- **قرّر التقريب مع العمل.** تحدد السلطات الضريبية وسياسات المحاسبة قواعد التقريب، أحيانًا لكل بند وأحيانًا لكل فاتورة. اجعل النمط معاملًا، لا ثابتًا مخفيًا.
- **قرّب متأخرًا.** أبقِ النتائج الوسيطة غير مقرّبة (أو استخدم نوعًا أعلى دقة) وقرّب مرة واحدة عند النقطة التي يصبح فيها المبلغ مستحق الدفع، حتى لا يتراكم التقريب المتكرر.
- **ترتيب التوزيع مهم.** يعطي المثال الوحدات المتبقية للأجزاء الأولى. فإن كانت العدالة مهمة عبر تشغيلات كثيرة، دوّر موضع البدء أو أعطِ البواقي لأكبر النسب.
- **عامل البيانات الوصفية للعملات بيانات.** تأتي خانات الوحدة الصغرى من ISO 4217 وتتغير أحيانًا؛ فحمّلها من مصدر مُصان بدلًا من بعثرة الثوابت.
- **فكّر في الأنواع الموسومة لصيغ السلك.** يستطيع [النوع الموسوم](../النوع-الموسوم/) مثل `MinorUnits` منع خلط الأعداد الصحيحة الخام عند الحدود قبل أن تصبح مالًا.
- **المال تحت الجمع أحادي (monoid) لكل عملة.** الصفر هو العنصر المحايد والجمع تجميعي، ما يجعل جمع المجموعات والتجميع المتوازي آمنين. انظر [المونويد](../المونويد/).

## استخدامات معروفة

- تعرّف Java Money and Currency API، JSR 354، ‏`MonetaryAmount` و`CurrencyUnit`؛ وMoneta تطبيقها المرجعي.
- يوفر Joda-Money صنفي `Money` و`BigMoney` غير القابلين للتغيير لـJava.
- Dinero.js مكتبة JavaScript وTypeScript لإنشاء كائنات مال غير قابلة للتغيير وحسابها وتنسيقها.
- تقرن جوهرة Money في Ruby، الواسعة الاستخدام في تطبيقات Rails، مبلغًا صحيحًا بالوحدات الصغرى بعملة وتدعم التوزيع.
- تأخذ واجهات الدفع البرمجية مثل Stripe المبالغ أعدادًا صحيحة بأصغر وحدة للعملة وتوثّق العملات عديمة الخانات العشرية منفصلة، وهذا تمثيل المال عند حد نظام.

## أنماط ذات صلة

- [كائن القيمة](../كائن-القيمة/): المال كائن القيمة النموذجي؛ تأتي عدم القابلية للتغيير، ومساواة القيمة، والتحقق كلها من هناك.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): لا تُعدَّل قيم المال أبدًا، ما يجعلها آمنة المشاركة والتخزين المؤقت.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): الرائحة التي يعالجها المال، عادةً في أغلى صورها.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): إعادة الهيكلة التي تُدخل المال بدلًا من الأرقام.
- [القيمة المضمّنة](../القيمة-المضمّنة/): تخزّن المبلغ والعملة أعمدةً في الصف المالك.
- [النوع الموسوم](../النوع-الموسوم/): حارس أخف وقت الترجمة فقط للمبالغ الخام عند الحدود.
- [المونويد](../المونويد/): البنية الجبرية التي يشكّلها جمع العملة الواحدة، مفيدة للتجميع.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، «Money»، بما في ذلك التوزيع. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Money»، ملخص الفهرس على martinfowler.com. <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. كائنات القيمة، والمال مثالها القياسي.
- Kent Beck، *Test-Driven Development: By Example*، Addison-Wesley، 2002. يطوّر الجزء الأول صنف Money متعدد العملات اختبارًا تلو اختبار.
- JSR 354، «Money and Currency API»، Java Community Process. <https://jcp.org/en/jsr/detail?id=354>
- توثيق مشروع Joda-Money. <https://www.joda.org/joda-money/>
- توثيق Python، «decimal: Decimal fixed-point and floating-point arithmetic». <https://docs.python.org/3/library/decimal.html>
- توثيق Stripe، «Supported currencies»، بما في ذلك العملات عديمة الخانات العشرية. <https://docs.stripe.com/currencies>
- MDN Web Docs، «Intl.NumberFormat». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- ويكيبيديا، «ISO 4217». <https://en.wikipedia.org/wiki/ISO_4217>
