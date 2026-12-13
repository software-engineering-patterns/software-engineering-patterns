---
title: التأكيد المخصص
slug: التأكيد-المخصص
category: testing
kind: pattern
summary: غلّف فحصًا متكررًا خاصًا بالنطاق في دالة تأكيد مسمّاة تصرّح بالتوقع في سطر واحد وتشرح الإخفاقات بمصطلحات النطاق.
aliases:
  - التأكيد المخصص
  - التأكيد المفصّل
  - المطابق المخصص
  - تأكيد النطاق
  - Custom Assertion
  - Bespoke Assertion
  - Custom Matcher
  - Domain Assertion
tags:
  - assertions
  - unit-testing
  - readability
  - diagnostics
related:
  - الاختبار-رباعي-المراحل
  - الترتيب-والتنفيذ-والتأكيد
  - باني-بيانات-الاختبار
  - الاختبار-ذو-المعاملات
  - اختبار-الموافقة
  - الواجهة-الكاشفة-عن-النية
  - الاختبار-الهش
---
# التأكيد المخصص

## ملخص

التأكيد المخصص مساعد اختبار يفحص شرطًا واحدًا ذا معنى عن النظام قيد الاختبار ويفشل برسالة تشرح ما الخطأ بلغة النطاق. بدلًا من خمسة استدعاءات `expect` منخفضة المستوى تقارن الحقول واحدًا واحدًا، يقول الاختبار `assertLedgerBalanced(entries)` أو `expect(total).toEqualMoney(usd(42_00))`. فيُقرأ الاختبار مواصفة، ويعيش منطق الفحص في مكان واحد، ويخبرك الفشل بما انكسر لا بأي سطر من كتلة طويلة صادف أن فشل أولًا.

## أسماء أخرى

التأكيد المفصّل (Bespoke Assertion، يسرد Gerard Meszaros هذا الاسم البديل في *xUnit Test Patterns*). وفي الأطر ذات مكتبات المطابقات تكون الفكرة نفسها مطابقًا مخصصًا (Custom Matcher): مطابقات Hamcrest في Java، ومطابقات `expect.extend` في Jest وVitest، وأصناف التأكيد المخصص في AssertJ. ويسمّي Meszaros أيضًا متغيرات، منها تأكيد المساواة المخصص، وتأكيد مساواة سمات الكائن، وتأكيد النطاق، والتأكيد التشخيصي، ودالة التحقق.

## الغرض

رفع مستوى خطوة التحقق في الاختبار إلى مستوى النطاق، وإزالة منطق الفحص المكرر عبر الاختبارات، وجعل إخفاقات الاختبار تشخّص نفسها.

## المشكلة

تخيّل وحدة الفوترة في شركة اشتراكات. تسجل كل حدث مالي مجموعة أسطر [قيد مزدوج](https://en.wikipedia.org/wiki/Double-entry_bookkeeping): يخصم الاسترداد من «الاستردادات» ويضيف إلى «الذمم المدينة»، ويقسم التناسب رسومًا عبر خطتين، ويرحّل تحويل العملة قيودًا بعملتين. ويجب أن يصمد ثابت واحد بعد كل عملية: لكل عملة، المدين يساوي الدائن.

تفحص الاختبارات ذلك الثابت يدويًا. ينتهي واحد نموذجي هكذا:

```typescript
const usd = entries.filter((e) => e.currency === "USD");
const debits = usd.filter((e) => e.side === "debit").reduce((s, e) => s + e.amountCents, 0);
const credits = usd.filter((e) => e.side === "credit").reduce((s, e) => s + e.amountCents, 0);
expect(debits).toBe(credits);
```

تظهر تلك الكتلة، باختلافات صغيرة، في أربعين اختبارًا. يفحص بعضها الدولار الأمريكي فقط، فتتسلل علة تخل بتوازن قيود اليورو. ويجمع بعضها بدولارات الفاصلة العائمة بدلًا من سنتات صحيحة. وحين يفشل أحدها، تقول الرسالة `expected 129900 to be 130000`، ويجب على المطور إعادة قراءة الاختبار، وإعادة تشغيله تحت مصحح، وطباعة القيود ليكتشف أن سطر تناسب رُحّل مرتين.

ولمقارنات المال المشكلة نفسها. تكتب الاختبارات `expect(invoice.total.amountCents).toBe(4200)` وتنسى فحص العملة، أو تقارن كائنات كاملة بـ`toEqual` فتحصل على فرق بنيوي للحقول الداخلية يخفي الشيء الوحيد المهم.

يعيد كل اختبار تنفيذ قاعدة نطاق، ويخطئ بعضها فيها، وكلها تشرح الإخفاقات بشكل سيئ.

## السياق والقوى المؤثرة

- **الاختبارات توثيق.** ينبغي أن تُقرأ خطوة التحقق بصفتها النتيجة المتوقعة، لا الحساب المستخدم لفحصها.
- **ينجرف منطق الفحص المكرر.** تصبح أربعون نسخة من فحص ثابت أربعين ثابتًا مختلفًا قليلًا.
- **ينبغي أن تشخّص الإخفاقات نفسها.** ينبغي أن يخبرك اختبار فاشل في التكامل المستمر (CI) بما الخطأ دون جلسة مصحح.
- **لا تعرف التأكيدات العامة شيئًا عن النطاق.** تقارن `toEqual` البنية، لا المعنى؛ ولا تستطيع معرفة أن قيمتي `Money` بعملتين مختلفتين لا تتساويان أبدًا.
- **قد تخفي المساعدات الكثير.** التأكيد الذي يفحص اثني عشر شيئًا بصمت يجعل الإخفاقات مفاجئة ونية الاختبار غامضة.
- **مساعدات التأكيد كود أيضًا.** قد يُنجح تأكيد مخصص معيب كل شيء، فيحتاج أن يكون بسيطًا ومختبرًا.

## الحل

استخرج الفحص المتكرر إلى دالة مسمّاة (أو مطابق إطار) تقوم بما يلي:

1. **تأخذ قيم النطاق معاملات**، مثل قائمة قيود دفتر أستاذ أو مقدار مال فعلي ومتوقع.
2. **تجري الفحص باستخدام قواعد النطاق**، في مكان واحد.
3. **تفشل برسالة نطاق** تتضمن القيم الفعلية ذات الصلة: أي عملة غير متوازنة وبكم، وأي القيود معنية.
4. **ترمي نوع فشل التأكيد في الإطار**، فيبلّغ عنه مشغّل الاختبارات فشل تأكيد لا خطأً غير متوقع.

المشاركون:

- **الاختبار**: يستدعي التأكيد في مرحلة التحقق، عادةً بسطر واحد.
- **التأكيد المخصص**: الدالة أو المطابق الذي يغلّف الفحص ورسالة الفشل.
- **مرافق التأكيد المدمجة**: `AssertionError` في الإطار، أو طابع الفروق، أو سياق المطابق، التي يبني عليها التأكيد المخصص.
- **أنواع النطاق**: القيم قيد الفحص، كثيرًا ما ينتجها [باني بيانات الاختبار](../باني-بيانات-الاختبار/) في مرحلة الإعداد.

هناك شكلان شائعان. يعمل **تأكيد الدالة** (`assertLedgerBalanced(entries)`) في أي إطار اختبار وهو أبسط خيار. ويتصل **المطابق المسجل** (`expect(entries).toBeBalanced()`) بأسلوب `expect` السلس في الإطار، ويكسب النفي (`not.toBeBalanced()`) مجانًا، ويستطيع المشاركة في المطابقة غير المتماثلة داخل `toEqual`.

يختلف التأكيد المخصص عن فحص [اختبار الموافقة](../اختبار-الموافقة/)، الذي يقارن مخرجًا كاملًا بلقطة مخزنة وافق عليها إنسان. يرمّز التأكيد المخصص قاعدة؛ ويسجل اختبار الموافقة مثالًا. ويختلف أيضًا عن توقع [الكائن الوهمي](../الكائن-الوهمي/)، الذي يتحقق من التفاعلات مع المتعاونين لا من حالة نتيجة.

## البنية

```mermaid
sequenceDiagram
    participant T as Test
    participant S as System under test
    participant A as Custom assertion
    participant F as Test framework
    T->>S: exercise (post refund)
    S-->>T: ledger entries
    T->>A: assertLedgerBalanced(entries)
    A->>A: sum debits and credits per currency
    alt balanced
        A-->>T: return
    else unbalanced
        A->>F: throw AssertionError("EUR unbalanced by 4.50 ...")
        F-->>T: test fails with domain message
    end
```

يسلّم الاختبار نتيجته إلى التأكيد ويمضي. ويملك التأكيد القاعدة والرسالة. وحين يفشل، يبلّغ الإطار عن الرسالة المخصصة وموضع الاستدعاء في الاختبار، فيرى القارئ القاعدة المنكسرة والاختبار الذي كسرها معًا.

## مثال

أنواع النطاق صغيرة: المال بسنتات صحيحة، وقيود دفتر الأستاذ.

```typescript
// billing/money.ts
export type Currency = "USD" | "EUR" | "GBP";

export interface Money {
  readonly amountCents: number;
  readonly currency: Currency;
}

export const usd = (cents: number): Money => ({ amountCents: cents, currency: "USD" });
export const eur = (cents: number): Money => ({ amountCents: cents, currency: "EUR" });

export const formatMoney = (m: Money): string =>
  `${(m.amountCents / 100).toFixed(2)} ${m.currency}`;

// billing/ledger.ts
export interface LedgerEntry {
  readonly account: string;
  readonly side: "debit" | "credit";
  readonly amountCents: number;
  readonly currency: Currency;
  readonly memo: string;
}
```

التأكيد المخصص الأول دالة عادية. يعمل مع أي مشغّل، ويستخدم `AssertionError` الخاص بـNode، ويقتطع نفسه من تتبع المكدس حتى يشير الفشل إلى الاختبار.

```typescript
// test/assertions/ledger.ts
import { AssertionError } from "node:assert";
import type { Currency, LedgerEntry } from "../../billing/ledger";
import { formatMoney } from "../../billing/money";

export function assertLedgerBalanced(entries: readonly LedgerEntry[]): void {
  if (entries.length === 0) {
    throw new AssertionError({
      message: "Expected a balanced ledger, but no entries were posted",
      stackStartFn: assertLedgerBalanced,
    });
  }

  const net = new Map<Currency, number>();
  for (const e of entries) {
    const signed = e.side === "debit" ? e.amountCents : -e.amountCents;
    net.set(e.currency, (net.get(e.currency) ?? 0) + signed);
  }

  const problems = [...net]
    .filter(([, cents]) => cents !== 0)
    .map(([currency, cents]) => {
      const heavier = cents > 0 ? "debits" : "credits";
      const lines = entries
        .filter((e) => e.currency === currency)
        .map((e) => `    ${e.side.padEnd(6)} ${e.account.padEnd(22)} ${formatMoney(e)}  ${e.memo}`)
        .join("\n");
      return `  ${currency}: ${heavier} exceed by ${formatMoney({ amountCents: Math.abs(cents), currency })}\n${lines}`;
    });

  if (problems.length > 0) {
    throw new AssertionError({
      message: `Expected debits to equal credits in every currency:\n${problems.join("\n")}`,
      actual: Object.fromEntries(net),
      expected: Object.fromEntries([...net.keys()].map((c) => [c, 0])),
      operator: "assertLedgerBalanced",
      stackStartFn: assertLedgerBalanced,
    });
  }
}
```

الثاني مطابق Vitest مسجل للمال. يرفض معاملة المبالغ بعملات مختلفة متساوية ويطبع القيم كما سيقرؤها شخص.

```typescript
// test/assertions/money-matchers.ts
import { expect } from "vitest";
import { formatMoney, type Money } from "../../billing/money";

interface MoneyMatchers<R = unknown> {
  toEqualMoney(expected: Money): R;
}

declare module "vitest" {
  interface Assertion<T = any> extends MoneyMatchers<T> {}
  interface AsymmetricMatchersContaining extends MoneyMatchers {}
}

expect.extend({
  toEqualMoney(received: Money, expected: Money) {
    const sameCurrency = received.currency === expected.currency;
    const pass = sameCurrency && received.amountCents === expected.amountCents;
    const reason = sameCurrency ? "" : " (currencies differ)";
    return {
      pass,
      message: () =>
        this.isNot
          ? `expected ${formatMoney(received)} not to equal ${formatMoney(expected)}`
          : `expected ${formatMoney(received)} to equal ${formatMoney(expected)}${reason}`,
      actual: formatMoney(received),
      expected: formatMoney(expected),
    };
  },
});
```

سجّل المطابق مرة في ملف إعداد Vitest (`setupFiles` في الضبط)، فتُقرأ الاختبارات تصريحات عن الفوترة:

```typescript
// test/refunds.test.ts
import { describe, expect, it } from "vitest";
import { issuePartialRefund, prorateUpgrade } from "../billing/refunds";
import { eur, usd } from "../billing/money";
import { assertLedgerBalanced } from "./assertions/ledger";
import { anInvoice } from "./builders";

describe("partial refunds", () => {
  it("posts a balanced set of entries", () => {
    const invoice = anInvoice().withTotal(usd(129_00)).build();

    const result = issuePartialRefund(invoice, usd(30_00));

    assertLedgerBalanced(result.entries);
    expect(result.refunded).toEqualMoney(usd(30_00));
  });

  it("keeps the invoice currency for euro customers", () => {
    const invoice = anInvoice().withTotal(eur(80_00)).build();

    const result = issuePartialRefund(invoice, eur(10_00));

    expect(result.remainingBalance).toEqualMoney(eur(70_00));
  });
});

describe("plan upgrades", () => {
  it("balances proration across both plans", () => {
    const entries = prorateUpgrade({ fromPlan: "basic", toPlan: "pro", daysRemaining: 12 });
    assertLedgerBalanced(entries);
  });
});
```

حين يرحّل كود التناسب دائنًا دون مدينه المطابق، لم يعد الفشل يقول `expected 129900 to be 130000`. بل يقول:

```text
Expected debits to equal credits in every currency:
  USD: credits exceed by 4.50 USD
    debit  accounts-receivable    12.00 USD  pro plan, 12 days
    credit revenue:pro            12.00 USD  pro plan, 12 days
    credit revenue:basic           4.50 USD  basic plan credit
```

العلة مرئية في التقرير: دائن الخطة الأساسية بلا مدين مطابق.

## متى تستخدمه

- يظهر الفحص متعدد الخطوات نفسه في عدة اختبارات، باختلافات صغيرة قد تكون أو لا تكون متعمدة.
- يرمّز الفحص قاعدة نطاق (دفاتر أستاذ متوازنة، وانتقالات حالة صالحة، ومساواة المال) لا تستطيع المساواة العامة التعبير عنها.
- يصعب تشخيص الإخفاقات في منطقة من الرسائل الافتراضية، ويواصل المطورون إضافة `console.log` لفهمها.
- تقارن كائنات تختلف مساواتها ذات المعنى عن المساواة البنيوية: تجاهل المعرّفات المولّدة أو الطوابع الزمنية، أو مقارنة المال مع العملة، أو مقارنة التواريخ بدقة اليوم.
- تريد اختبارات يقرؤها أشخاص يعرفون النطاق لا الإطار.

## متى لا تستخدمه

- يحدث الفحص مرة واحدة. ضمّنه؛ فالمساعد الذي يستخدمه اختبار واحد مراوغة بلا مردود.
- يقولها مطابق مدمج بوضوح أصلًا (`toContain`، و`toMatchObject`، و`toThrow` مع رسالة).
- سيجمع التأكيد فحوصًا غير مرتبطة تحت اسم غامض مثل `assertOrderIsCorrect`؛ قسّمه أو أبقِ التأكيدات الصريحة.
- تريد فحص مخرج كبير معقد يسهل مراجعة شكله المتوقع أكثر من وصفه؛ فكّر في [اختبار الموافقة](../اختبار-الموافقة/) بدلًا من ذلك.
- سيحتاج المساعد منطق تفرع قائمًا على حالة الاختبار ليقرر ما يفحص. ذلك المنطق ينتمي إلى اختبارات منفصلة أو [الاختبار ذو المعاملات](../الاختبار-ذو-المعاملات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصرّح الاختبارات بالنتائج بلغة النطاق | يجب أن يبحث القراء عما يفحصه التأكيد |
| تنفيذ واحد لكل قاعدة، فتتفق الاختبارات | قد تجعل علة في التأكيد اختبارات كثيرة تنجح خطأً |
| تشرح رسائل الفشل المشكلة بمصطلحات النطاق | كتابة رسائل جيدة تتطلب جهدًا مقدمًا |
| يزيل الحساب المكرر من متون الاختبارات | يضيف تسجيل المطابقات ذات الأنواع كودًا متكررًا خاصًا بالإطار |
| تتركب المطابقات مع النفي والمطابقة غير المتماثلة | تخفي التأكيدات المفرطة الاتساع أي خاصية فشلت |

التوتر المحوري بين التجريد والشفافية. يجعل التأكيد المخصص الاختبار أقصر بإخفاء منطق الفحص، وإخفاء المنطق آمن فقط حين يقول الاسم بالضبط ما يُفحص وتكشف رسالة الفشل التفاصيل. أبقِ كل تأكيد ضيقًا (قاعدة واحدة، واسم واحد)، ودع رسالته تحمل الدليل، فتميل المقايضة لصالحك. وحين يبدأ تأكيد قبول أعلام خيارات لتشغيل الفحوص وإيقافها، يكون قد أصبح إطار اختبار ثانيًا؛ فقسّمه.

## ملاحظات التنفيذ

- **افشل بنوع التأكيد في الإطار.** رمي `Error` عادي يعمل، لكن المشغّلات وبيئات التطوير المتكاملة تعرض `AssertionError` (مع `actual` و`expected`) فشل تأكيد لائقًا، كثيرًا مع فرق.
- **اقتطع المكدس.** يبقي خيار `stackStartFn` في Node (أو `Error.captureStackTrace`) الفشل مشيرًا إلى سطر الاختبار لا إلى داخل المساعد.
- **ضمّن الدليل في الرسالة.** أظهر القيم التي جعلت القاعدة تفشل، منسقة للبشر. والرسالة أرخص مصحح ستكتبه يومًا.
- **اختبر التأكيد.** يسمّي Meszaros هذا اختبار التأكيد المخصص: بضعة اختبارات تغذي التأكيد بمدخلات ناجحة وفاشلة وتفحص نتيجته ورسالته. ويستحق الفعل لأي شيء فيه حساب.
- **اكتبه أولًا بالاستخراج.** اكتب الفحوص المضمنة الخرقاء في اختبارين أو ثلاثة أولًا، ثم استخرج الجزء المشترك. فستسمّي التأكيد بحسب حاجة حقيقية بدلًا من التخمين.
- **انتبه للنفي.** مع المطابقات المسجلة، تأكد أن الرسالة تُقرأ بشكل صحيح لـ`.not`؛ وتكشف Vitest وJest `this.isNot` لهذا الغرض.
- **أبقِه خاليًا من الآثار الجانبية.** التأكيد الذي يعدّل مدخله أو يستدعي النظام قيد الاختبار يجعل الاختبارات معتمدة على الترتيب.
- **اقرنه بالبناة.** يقلّص [باني بيانات الاختبار](../باني-بيانات-الاختبار/) مرحلة الإعداد ويقلّص التأكيد المخصص التحقق، تاركين الإجراء مركزًا مرئيًا لـ[الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/) أو اختبار [الترتيب والتنفيذ والتأكيد](../الترتيب-والتنفيذ-والتأكيد/).

## استخدامات معروفة

- يدعم Jest وVitest المطابقات المخصصة عبر `expect.extend`، وحزمة المجتمع jest-extended مجموعة كبيرة منها.
- مكتبة Hamcrest، المتاحة لـJava وعدة لغات أخرى، مبنية حول كائنات مطابقة قابلة للتركيب؛ وقبلت `assertThat` في JUnit 4 مطابقات Hamcrest مباشرة.
- تشجع AssertJ أصناف تأكيد خاصة بالمشروع وتشحن مولّدًا ينشئها من أصناف النطاق.
- تدعم Chai إضافات تضيف تأكيدات خاصة بالنطاق إلى أسلوبي `expect` و`should`.
- تقدم Testify لـGo ونموذج القيود في NUnit نقاط توسيع مماثلة.

## أنماط ذات صلة

- [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/): تبقي التأكيدات المخصصة مرحلة التحقق سطرًا واحدًا واضحًا.
- [الترتيب والتنفيذ والتأكيد](../الترتيب-والتنفيذ-والتأكيد/): الفائدة نفسها، بالمفردات الثلاثية الأشيع.
- [باني بيانات الاختبار](../باني-بيانات-الاختبار/): النظير لمرحلة الإعداد.
- [الاختبار ذو المعاملات](../الاختبار-ذو-المعاملات/): كثيرًا ما تتشارك الحالات المدفوعة بالجداول تأكيدًا مخصصًا واحدًا.
- [اختبار الموافقة](../اختبار-الموافقة/): بديل حين تكون النتيجة المتوقعة أسهل مراجعة من التصريح بها قاعدةً.
- [الواجهة الكاشفة عن النية](../الواجهة-الكاشفة-عن-النية/): مبدأ التسمية وراء اسم التأكيد الجيد.
- [الاختبار الهش](../الاختبار-الهش/): تركيز الفحوص في مكان واحد يقلل عدد الاختبارات التي تنكسر حين تتغير تفاصيل قاعدة.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. التأكيد المخصص ومتغيراته. <http://xunitpatterns.com/Custom%20Assertion.html>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. يناقش تشخيصات الفشل المقروءة ومطابقات Hamcrest. <http://www.growing-object-oriented-software.com/>
- توثيق Vitest، «Extending Matchers». <https://vitest.dev/guide/extending-matchers>
- توثيق Jest، «Expect»، بما فيه `expect.extend`. <https://jestjs.io/docs/expect>
- توثيق Node.js، «Assert»، بما فيه `AssertionError`. <https://nodejs.org/api/assert.html>
- توثيق AssertJ، بما فيه التأكيدات المخصصة. <https://assertj.github.io/doc/>
- موقع مشروع Hamcrest. <https://hamcrest.org/>
- ويكيبيديا، «Assertion (software development)». <https://en.wikipedia.org/wiki/Assertion_(software_development)>
