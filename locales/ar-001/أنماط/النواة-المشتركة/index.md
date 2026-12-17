---
title: النواة المشتركة
slug: النواة-المشتركة
category: domain-driven-design
kind: pattern
summary: يتشارك فريقان صراحة جزءًا صغيرًا مملوكًا ملكية مشتركة من نموذج النطاق وكوده، ويتفقان على ألا يغيّره أيٌّ منهما دون الآخر.
aliases:
  - النواة المشتركة
  - Shared Kernel
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - السياق-المحدود
  - خريطة-السياقات
  - الشراكة
  - العميل-والمورّد
  - الممتثل
  - اللغة-المنشورة
  - قاعدة-البيانات-المشتركة
  - التكامل-المستمر
---
# النواة المشتركة

## ملخص

النواة المشتركة مجموعة فرعية صغيرة عمدًا من نموذج نطاق (كود، وكثيرًا جزء من مخطط قاعدة بيانات) يتشاركها سياقان محدودان ويملكها فريقاهما معًا. داخل النواة، تحتاج التغييرات موافقة الفريقين ويجب أن تجتاز اختبارات الفريقين. وخارجها، يحتفظ كل فريق بنموذجه ويتحرك بوتيرته. وهي إحدى العلاقات التي ترسمها على [خريطة السياقات](../خريطة-السياقات/).

## الغرض

تقليل التكرار والترجمة بين سياقين محدودين وثيقي الصلة بمشاركة الجزء من النموذج الذي يتفقان عليه حقًا، مع إبقاء ذلك الجزء المشترك صغيرًا، وصريحًا، ومحميًا بعملية تغيير مشتركة.

## المشكلة

لشركة تأمين فريقان. يبني أحدهما إدارة الوثائق (التسعير، والإصدار، والتجديد). ويبني الآخر المطالبات. ويحتاج كلاهما المفاهيم نفسها لـ`PolicyNumber` (معرّف منسّق برقم تحقق)، و`Money` (مبالغ بعملة وقواعد تقريب)، و`CoveragePeriod` (نطاق تواريخ ببداية شاملة ونهاية غير شاملة). وكتب كل فريق نسخه الخاصة. ويعامل `CoveragePeriod` لدى فريق المطالبات تاريخ النهاية شاملًا. ولأشهر لا يلاحظ أحد، حتى تقبل المطالبات مطالبة مقدمة في آخر يوم من وثيقة وترفضها خدمة الوثائق، ويتلقى العميل رسالتين متناقضتين.

يجرّب الفريقان [الشراكة](../الشراكة/) بطبقة ترجمة بينهما، لكن كل تغيير في المفاهيم المشتركة يحتاج الآن تحريرات متطابقة على الجانبين زائد كود تعيين بينهما، وللترجمة نفسها علل. ويفكران أيضًا في دمج السياقين في واحد، لكن نموذجي المطالبات والوثائق يختلفان حقًا في معظم الجوانب الأخرى: «الوثيقة» في المطالبات لقطة للتغطية وقت الخسارة، بينما هي في إدارة الوثائق عقد حي ذو إصدارات.

ما يحتاجانه طريقة لمشاركة المفاهيم التي هي حقًا نفسها بالضبط، ولا شيء أكثر.

## السياق والقوى المؤثرة

- **بعض المفاهيم متطابقة حقًا.** كثيرًا ما تعني المعرّفات، والمال، وبضعة أنواع قيمة أساسية الشيء نفسه بالضبط في سياقين متجاورين.
- **التكرار ينجرف.** نسختان من المفهوم نفسه، يصونهما فريقان، تتباعدان بطرق دقيقة، كما في تاريخي النهاية الشامل وغير الشامل.
- **الترجمة ليست مجانية.** يضيف التعيين بين نماذج شبه متطابقة كودًا، وبطئًا في التطوير، وعللًا خاصة به.
- **الاستقلالية مهمة.** يريد كل فريق الإصدار دون انتظار الآخر. والكود المشترك نقطة تنسيق تبطئ الفريقين كليهما.
- **تميل المشاركة إلى النمو.** بمجرد وجود مكتبة مشتركة، تجذب أي شيء «قد يستخدمه الفريقان»، وينمو الاقتران بهدوء.
- **يجب أن يستطيع الفريقان التحدث.** لا تعمل الملكية المشتركة إلا بين فرق تتواصل كثيرًا وتثق ببعضها، وهذا يربط النمط بـ[قانون كونواي](https://en.wikipedia.org/wiki/Conway%27s_law).

## الحل

عيّن جزءًا صغيرًا محدودًا صراحة من النموذج مشتركًا. ضعه في حزمة أو وحدة خاصة به بملكية واضحة للفريقين. واتفقا على قواعد:

- **أبقها صغيرة.** ضمّن فقط المفاهيم التي يستخدمها السياقان بالطريقة نفسها بالضبط: عادةً [كائن القيمة](../كائن-القيمة/)، والمعرّفات، وربما شكل بضعة أحداث. واستبعد أي شيء يحتاج فريق تطويره وحده.
- **غيّرها فقط بالاتفاق.** لا يغيّر أي فريق النواة منفردًا. ويراجع التغييرات أحدٌ من كل فريق.
- **اختبرها من الجانبين.** للنواة اختباراتها الخاصة، ويشغّل بناء كل فريق اختباراته مقابل النواة الحالية. ويوصي Evans بدمج النواة كثيرًا، بروح [التكامل المستمر](../التكامل-المستمر/)، حتى يظهر الكسر خلال ساعات، لا وقت الإصدار.
- **اجعل الحد مرئيًا.** سمّها نواة مشتركة على خريطة السياقات، واجعل بنية الحزمة تُظهر بالضبط ما بداخلها.
- **أصدرها عن قصد.** سواء بنى السياقان من الإيداع نفسه (مستودع أحادي) أو استهلكا حزمة ذات إصدار، قرر بأي سرعة يجب أن يعتمد كلٌّ منهما إصدارًا جديدًا.

المشاركون هم **السياقان المحدودان** وفريقاهما، و**النواة** نفسها، و**عملية التغيير المشتركة**، و**مجموعة الاختبارات المشتركة** التي يشغّلها البناءان كلاهما.

تختلف النواة المشتركة عن جيرانها على خريطة السياقات. في [الشراكة](../الشراكة/)، ينسق فريقان عن كثب لكنهما يحتفظان بنموذجين منفصلين. وفي علاقة [العميل والمورّد](../العميل-والمورّد/)، يكون فريق في المنبع ويخطط لاحتياجات الآخر. وفي علاقة [الممتثل](../الممتثل/)، يعتمد فريق المصب نموذج المنبع بالجملة دون أي رأي فيه. والنواة المشتركة الوحيدة التي يملك فيها فريقان كود النموذج نفسه معًا. وهي علاقة نمذجة، على عكس [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/)، حيث تتشارك الفرق التخزين دون الاتفاق على نموذج، وهذا عادةً أسوأ ما في العالمين.

## البنية

```mermaid
flowchart LR
    subgraph Policy["Policy administration context"]
        P[Policy model]
    end
    subgraph Kernel["Shared kernel (jointly owned)"]
        K1[PolicyNumber]
        K2[Money]
        K3[CoveragePeriod]
    end
    subgraph Claims["Claims context"]
        C[Claims model]
    end
    P --> Kernel
    C --> Kernel
    T[Kernel test suite] -.->|runs in both pipelines| Kernel
```

يعتمد السياقان كلاهما على النواة؛ ولا يعتمد أيٌّ منهما على نموذج الآخر. وللنواة مجموعة اختباراتها الخاصة، التي تعمل في خطي أنابيب بناء الفريقين مع اختبارات كل فريق. وتتطلب التغييرات في النواة مراجعة من الفريقين.

## مثال

النواة حزمة صغيرة في مساحة عمل. تحتوي ثلاثة كائنات قيمة يستخدمها السياقان بتطابق. ويسمّي ملف README وملف مالكي الكود الخاصان بها (غير معروضين) الفريقين مالكين.

```typescript
// packages/insurance-kernel/src/index.ts
// Shared Kernel: owned jointly by Policy Administration and Claims.
// Changes require approval from both teams. Keep this file small.

export class PolicyNumber {
  private constructor(readonly value: string) {}

  static parse(raw: string): PolicyNumber {
    const match = /^POL-(\d{7})-(\d)$/.exec(raw.trim().toUpperCase());
    if (!match) throw new Error(`Malformed policy number: ${raw}`);
    const [, digits, check] = match as unknown as [string, string, string];
    if (PolicyNumber.checkDigit(digits) !== Number(check)) throw new Error(`Bad check digit: ${raw}`);
    return new PolicyNumber(`POL-${digits}-${check}`);
  }

  static checkDigit(digits: string): number {
    const sum = [...digits].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10;
  }

  equals(other: PolicyNumber): boolean { return this.value === other.value; }
}

export type Currency = "USD" | "CAD";

export class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {}

  static of(amount: number, currency: Currency): Money {
    return new Money(Math.round(amount * 100), currency);
  }

  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }

  format(): string { return `${(this.cents / 100).toFixed(2)} ${this.currency}`; }
}

/** Coverage from start (inclusive) to end (exclusive), as calendar dates in UTC. */
export class CoveragePeriod {
  private constructor(readonly start: string, readonly endExclusive: string) {}

  static of(start: string, endExclusive: string): CoveragePeriod {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(endExclusive)) {
      throw new Error("Dates must be YYYY-MM-DD");
    }
    if (endExclusive <= start) throw new Error("Coverage must end after it starts");
    return new CoveragePeriod(start, endExclusive);
  }

  covers(date: string): boolean {
    return date >= this.start && date < this.endExclusive;
  }
}
```

يستورد كل سياق النواة ويبني نموذجه الخاص حولها. لاحظ أن مفهومي `Policy` مختلفان ويبقيان في سياقيهما؛ ولا تعبر إلا أنواع القيمة المشتركة.

```typescript
// contexts/policy-admin/src/renewal.ts
import { CoveragePeriod, Money, PolicyNumber } from "@insurer/insurance-kernel";

export interface PolicyVersion {
  number: PolicyNumber;
  period: CoveragePeriod;
  annualPremium: Money;
}

export function renew(current: PolicyVersion, nextStart: string, nextEnd: string, premium: Money): PolicyVersion {
  return { number: current.number, period: CoveragePeriod.of(nextStart, nextEnd), annualPremium: premium };
}

// contexts/claims/src/first-notice-of-loss.ts
import { CoveragePeriod, PolicyNumber } from "@insurer/insurance-kernel";

export interface CoverageSnapshot { policy: PolicyNumber; period: CoveragePeriod; deductibleCents: number }

export function isLossCovered(snapshot: CoverageSnapshot, lossDate: string): boolean {
  return snapshot.period.covers(lossDate);
}
```

تثبّت اختبارات النواة الخاصة السلوك الذي يعتمد عليه الفريقان. ويشغّلها خطا الأنابيب كلاهما، فيخفق تغيير سيفاجئ أيًّا من الفريقين قبل دمجه.

```typescript
// packages/insurance-kernel/test/kernel.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { CoveragePeriod, Money, PolicyNumber } from "../src/index.js";

test("coverage end date is exclusive", () => {
  const period = CoveragePeriod.of("2026-01-01", "2027-01-01");
  assert.equal(period.covers("2026-12-31"), true);
  assert.equal(period.covers("2027-01-01"), false);
});

test("policy numbers are normalized and check-digit validated", () => {
  const digit = PolicyNumber.checkDigit("1234567");
  assert.equal(PolicyNumber.parse(` pol-1234567-${digit} `).value, `POL-1234567-${digit}`);
  assert.throws(() => PolicyNumber.parse(`POL-1234567-${(digit + 1) % 10}`));
});

test("money adds in cents and refuses mixed currencies", () => {
  assert.equal(Money.of(10.25, "USD").add(Money.of(0.1, "USD")).format(), "10.35 USD");
  assert.throws(() => Money.of(1, "USD").add(Money.of(1, "CAD")));
});
```

صار الإخفاق من بيان المشكلة (تاريخا النهاية الشامل مقابل غير الشامل) مستحيلًا بالبناء: يوجد `CoveragePeriod` واحد، ويوثّق اختبار دلالته.

## متى تستخدمه

- حين يستخدم سياقان محدودان بضعة مفاهيم بالطريقة نفسها بالضبط، وقد انجرفت النسخ المكررة أصلًا أو يُرجح أن تنجرف.
- حين يتواصل الفريقان بسهولة، ويكونان مثاليًا في المؤسسة نفسها بأهداف متوافقة، ويستطيعان مراجعة تغييرات بعضهما بسرعة.
- حين تكون الترجمة بين السياقين لهذه المفاهيم آلية في معظمها وعرضة للخطأ.
- حين يستطيع الفريقان كلاهما تشغيل مجموعة اختبارات مشتركة في خطي أنابيبهما والدمج كثيرًا.
- حين يكون الجزء المشترك مستقرًا: يتغير نادرًا مقارنة ببقية كل نموذج.

## متى لا تستخدمه

- حين يكون الفريقان متباعدين تنظيميًا، أو في مناطق زمنية مختلفة بتداخل قليل، أو بأولويات متعارضة. فستتحول الملكية المشتركة إلى عنق زجاجة أو ساحة معركة.
- حين يعتمد فريق بوضوح على الآخر. فذلك يستدعي [العميل والمورّد](../العميل-والمورّد/) أو، إن لم يستوعبك المنبع، [الممتثل](../الممتثل/) أو [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).
- حين تختلف المفاهيم «المشتركة» فعلًا في معناها بين السياقات. فمشاركتها تفرض نموذج تسوية لا يخدم أيًّا منهما.
- مكتبةَ أدوات عامة. فمساعدات التسجيل، وعملاء HTTP، ودوال السلاسل ليست نموذج نطاق ولا تنتمي إلى نواة.
- حين يتشاركها أكثر من سياقين أو ثلاثة. فكل مالك إضافي يضاعف التنسيق؛ فكّر في [اللغة المنشورة](../اللغة-المنشورة/) بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تزيل التكرار والانجراف للمفاهيم المشتركة حقًا | تقرن دورات إصدار الفريقين عند النواة |
| لا طبقة ترجمة للجزء المشترك | تحتاج التغييرات اتفاقًا بين الفرق، ما يبطئها |
| توثّق مجموعة اختبارات واحدة الدلالة المشتركة | تميل إلى النمو ما لم تُبقَ صغيرة بنشاط |
| أرخص من التكامل الكامل لنموذجين | قد يحجب تغيير كاسر الفريقين في آن واحد |
| تجعل الاعتماد المشترك صريحًا على خريطة السياقات | تتطلب ثقة وتواصلًا متكررًا بين الفرق |

التوتر المحوري بين الاتساق والاستقلالية. كل مفهوم تنقله إلى النواة شيء أقل يمكن أن ينجرف، وشيء أكثر لا يستطيع أي فريق تغييره وحده. والنوى الصغيرة من أنواع القيمة المستقرة تعطي معظم فائدة الاتساق بكلفة استقلالية قليلة. والنوى الكبيرة التي تضم الكيانات، أو السلوك، أو أي شيء لا يزال قيد الاكتشاف تربط الفريقين معًا بإحكام يكاد يعادل فريقًا واحدًا، دون فوائد كونهما واحدًا فعلًا. وحين تظل النواة تنمو، اسأل هل ينبغي أن يندمج السياقان، أم ينبغي أن تصبح المفاهيم المشتركة [اللغة المنشورة](../اللغة-المنشورة/) يملكها جانب واحد.

## ملاحظات التنفيذ

- **مصدر، لا مجرد ملف ثنائي.** يصف Evans النواة نموذجًا وكودًا مشتركين. والناتج المصرَّف المشترك الذي ينشره فريق ويستهلكه الآخر أقرب إلى العميل والمورّد ما لم يملكه الاثنان حقًا.
- **تخطيط المستودع.** يسهّل المستودع الأحادي على خطي الأنابيب كليهما البناء مقابل إيداع النواة نفسه. ومع مستودعات منفصلة، انشر النواة حزمة ذات إصدار واتفقا على نافذة قصيرة لاعتماد الإصدارات الجديدة، مستخدمين [الإصدار الدلالي](../الإصدار-الدلالي/) لتعليم التغييرات الكاسرة.
- **أدوات الملكية.** تحوّل ملفات مالكي الكود التي تتطلب مراجعًا من كل فريق «التغيير بالاتفاق» إلى قاعدة مفروضة.
- **ما يُضمَّن.** المعرّفات، وكائنات القيمة، وتعدادات البيانات المرجعية المشتركة، وأحيانًا مخططات الأحداث. وتجنّب التجميعات والمستودعات: دورة حياتها وتخزينها خاصان بالسياق دائمًا تقريبًا.
- **مخططات قواعد البيانات المشتركة.** يسمح Evans بأن تضم النواة جزءًا من مخطط قاعدة بيانات. وكن حذرًا: إبقاء الجداول المشتركة صغيرة أصعب بكثير وهو الطريق نحو تكامل [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/).
- **استراتيجية الخروج.** إن تباعد الفريقان أو صارت النواة محل نزاع، فانسخها: ينسخ كل فريق النواة إلى سياقه ويضيف ترجمة عند الحد. وتلك نقلة صادقة إلى علاقة مختلفة، تسجّلها بعد ذلك على خريطة السياقات.

## أنماط ذات صلة

- [السياق المحدود](../السياق-المحدود/): تقبع النواة عند تداخل سياقين محدودين.
- [خريطة السياقات](../خريطة-السياقات/): حيث تُسجّل علاقة النواة المشتركة مع العلاقات الأخرى.
- [الشراكة](../الشراكة/): تعاون وثيق بين فرق بنماذج منفصلة؛ وكثيرًا العلاقة التي تحيط بالنواة.
- [العميل والمورّد](../العميل-والمورّد/): علاقة أحادية الاتجاه، تُستخدم حين يعتمد فريق على الآخر بدلًا من المشاركة.
- [الممتثل](../الممتثل/): يعتمد المصب نموذج المنبع دون أي تأثير فيه.
- [اللغة المنشورة](../اللغة-المنشورة/): لغة مشتركة موثقة يملكها جانب واحد، بديل حين تكون مشاركة الكود محكمة جدًا.
- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/): مشاركة التخزين دون نموذج مشترك، أسلوب تكامل ينبغي ألا تنجرف إليه النواة.
- [التكامل المستمر](../التكامل-المستمر/): الممارسة التي تبقي النواة سليمة للفريقين.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Dog Ear Publishing، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 3، «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021. يناقش النواة المشتركة ضمن أنماط التعاون في تكامل السياقات.
- DDD Crew، «Context Mapping»، GitHub. <https://github.com/ddd-crew/context-mapping>
- Martin Fowler، «BoundedContext»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft، «Use domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
