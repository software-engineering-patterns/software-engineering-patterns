---
title: التبعية الدائرية
slug: التبعية-الدائرية
category: anti-patterns
kind: anti-pattern
summary: وحدتان أو أكثر تعتمد كلٌّ منها على الأخرى، مباشرة أو عبر سلسلة، فلا يمكن بناء أيٍّ منها، أو اختبارها، أو إعادة استخدامها، أو فهمها وحدها.
aliases:
  - التبعية الدائرية
  - التبعية الدورية
  - دورة التبعيات
  - Circular Dependency
  - Cyclic Dependency
  - Dependency Cycle
tags:
  - coupling
  - modularity
  - architecture
  - build-systems
related:
  - مبدأ-التبعيات-اللادورية
  - مبدأ-عكس-التبعية
  - الواجهة-المنفصلة
  - المراقب
  - مبدأ-التبعيات-المستقرة
  - المعمارية-الطبقية
  - كرة-الطين-الكبيرة
  - جحيم-التبعيات
---
# التبعية الدائرية

## ملخص

توجد التبعية الدائرية حين تعتمد الوحدة A على الوحدة B وتعتمد B، مباشرة أو عبر وحدات أخرى، عائدةً على A. وتكف الوحدات في الدورة عن كونها وحدات منفصلة: لا تستطيع ترجمة إحداها، أو اختبارها، أو إصدارها، أو التفكير فيها دون الأخرى، فتشكّل عمليًا وحدة كبيرة واحدة بحدود داخلية مضللة. وفي JavaScript وTypeScript، تسبب الدورات أيضًا أخطاء وقت تشغيل حقيقية، لأن الترتيب الذي تُهيأ به الوحدات يصبح مهمًا وقد يترك الاستيرادات غير معرّفة.

## أسماء أخرى

التبعية الدورية (Cyclic Dependency)، ودورة التبعيات (Dependency Cycle). وحين يكون أعضاء الدورة أصنافًا تستدعي طرق بعضها، يقول الناس أيضًا إنها [متبادلة الاستدعاء الذاتي](https://en.wikipedia.org/wiki/Mutual_recursion). و[مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/) لـRobert C. Martin القاعدة التي يكسرها هذا النمط المضاد: ينبغي أن يكون رسم تبعيات الحزم [رسمًا موجهًا لادوريًا](https://en.wikipedia.org/wiki/Directed_acyclic_graph). ولا تخلطه بـ[جحيم التبعيات](../جحيم-التبعيات/)، الذي يتعلق بإصدارات حزم طرف ثالث متعارضة لا بالدورات بين وحداتك.

## الأعراض

- **الأدوات تبلّغ عنه.** يسرد `madge --circular`، أو dependency-cruiser، أو قاعدة ESLint `import/no-cycle`، أو عرض الرسم في نظام بنائك الدورات. وفي قواعد الكود الكبيرة كثيرًا ما يجد التشغيل الأول عشرات منها.
- **`undefined` وقت الاستيراد.** قيمة مستوردة من وحدة أخرى تكون `undefined`، أو تحصل على «ReferenceError: Cannot access 'X' before initialization»، ويختفي الخطأ أو ينتقل حين يعيد أحدهم ترتيب الاستيرادات.
- **اختبارات تحتاج نصف قاعدة الكود.** اختبار وحدة صغيرة يسحب سلسلة طويلة من الاستيرادات تلتف على نفسها، فلا يكفي محاكاة واحدة منها.
- **حزم يجب إصدارها معًا.** في مستودع أحادي، نشر `billing` يتطلب إصدارًا جديدًا من `customers`، الذي يتطلب `billing` جديدًا. ولا يستطيع أيٌّ منهما التحرك أولًا.
- **حيل ترتيب البناء.** مراجع مشاريع أو خطوات بناء يجب أن تعمل مرتين، أو ملف `types-only` أُنشئ لكسر دورة رفضها المترجم.
- **إصلاحات «استورده بكسل فقط».** `require()` داخل جسم دالة أو `import()` ديناميكي أُضيف فقط للتهرب من دورة.

## الأسباب

- **علاقات ثنائية الاتجاه في المجال.** للعملاء طلبات، وللطلبات عملاء. ونمذجة الاتجاهين استيراداتٍ بين الوحدات تنتج دورة فورًا.
- **استدعاءات راجعة موصولة بالطريقة المباشرة.** تحتاج وحدة منخفضة المستوى إلى إشعار وحدة عالية المستوى، فتستوردها، بينما تستورد الوحدة عالية المستوى المنخفضة أصلًا.
- **وحدات أدوات تنمو.** تبدأ وحدة `utils` أو `common` بالاعتماد على وحدات المجال لأن مساعدًا احتاج نوعًا، وكل وحدة مجال تعتمد على `utils` أصلًا.
- **ملفات البراميل.** ملفات `index.ts` التي تعيد تصدير كل شيء تسهّل استيراد `../orders` من داخل تبعيات `orders` نفسها دون ملاحظة.
- **تآكل تدريجي.** في نظام كبير، يضيف مطور استيرادًا مريحًا واحدًا دون أن يرى أن المسار العكسي موجود على بعد خمس وحدات. ولاحظ Lakos هذا النوع من التبعيات الفيزيائية الدورية العرضية مشكلةً مركزية في أنظمة C++ الكبيرة.
- **مسؤولية في غير موضعها.** تعيش دالة في الوحدة A لكنها في الغالب عن بيانات B، فيستورد مستدعو B الوحدة A، وتستورد A الوحدة B. وهذا [حسد الميزات](../حسد-الميزات/) على مستوى الوحدات.

## العواقب

- **الدورة هي الوحدة.** يجب فهم كل وحدة في الدورة، وترجمتها، واختبارها مع الأخرى. ويصف Martin الأثر: تشكّل الدورة مكونًا كبيرًا واحدًا، وقد يؤثر تغيير في أي عضو في كلها.
- **أخطاء ترتيب التهيئة.** تقيّم وحدات ECMAScript التبعيات قبل المعتمدين عليها. وفي دورة لا يمكن أن ينجح ذلك للجميع، فتعمل وحدة أولًا وترى صادرات الأخرى غير مهيأة. وما إذا كانت تفشل يعتمد على أي وحدة استوردها التطبيق أولًا.
- **إعادة الاستخدام مستحيلة.** لا تستطيع استخراج `pricing` إلى مكتبة إن كانت تعتمد على `orders`، التي تعتمد على `pricing`.
- **بناءات بطيئة وهشة.** تفقد المترجمات التزايدية وذاكرات البناء المؤقتة فعاليتها حين يُبطل تغيير وحدة كل وحدة في دورتها.
- **تسرب الذاكرة في بعض بيئات التشغيل.** على مستوى الكائنات، تهزم دورات المراجع جامعي القمامة القائمين على [عدّ المراجع](https://en.wikipedia.org/wiki/Reference_counting) وحده. وتستخدم محركات JavaScript جامعين بالتتبع وتتعامل مع هذا، لكن الذاكرات المؤقتة ومستمعي الأحداث الذين يربطون الكائنات في الاتجاهين ما زالوا يبقون بعضهم أحياء.
- **التآكل يتسارع.** حالما توجد دورة، لا تكلف إضافة حافة أخرى داخلها شيئًا، فتنمو الدورات حتى تصبح أجزاء كبيرة من النظام تشابكًا واحدًا، طريق نحو [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/).

## مثال

خدمة فوترة بوحدتين. تحتاج `customers.ts` الرصيد المستحق على العميل، الذي تحسبه من الفواتير المفتوحة. وتحتاج `invoices.ts` شروط دفع العميل لحساب تواريخ الاستحقاق وتعرّف فاتورة افتراضية لمبيعات العملاء العابرين.

```typescript
// customers.ts
import { Invoice, openInvoicesFor } from "./invoices.js";

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  outstandingCents(all: readonly Invoice[]): number {
    return openInvoicesFor(this.id, all).reduce((sum, inv) => sum + inv.amountCents, 0);
  }

  canBuy(amountCents: number, all: readonly Invoice[]): boolean {
    return this.outstandingCents(all) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts
import { Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export function openInvoicesFor(customerId: string, all: readonly Invoice[]): Invoice[] {
  return all.filter((inv) => inv.customer.id === customerId && !inv.paid);
}

// Evaluated at module load.
export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts
import { Customer } from "./customers.js"; // customers.ts imports invoices.ts, which evaluates first
// ReferenceError: Cannot access 'WALK_IN' before initialization
```

ترتيب التقييم يقرر كل شيء. إن استورد التطبيق `invoices.ts` أولًا، تنتظر `invoices.ts` حتى تنتهي `customers.ts`، ويوجد `WALK_IN`، وكل شيء على ما يرام. وإن استورد `customers.ts` أولًا، يبدأ المحمّل `invoices.ts` قبل أن تعمل `customers.ts`، ويكون `WALK_IN` ما زال في منطقته الميتة الزمنية، وينهار التطبيق عند بدء التشغيل. وتغيير يبدو بريئًا في ترتيب الاستيراد في `main.ts`، أو اختبار جديد يستورد `customers.ts` مباشرة، يقلب بين الاثنين. وتُظهر المجمّعات وCommonJS الفئة نفسها من الأخطاء، أحيانًا `undefined` صامتًا بدلًا من خطأ. وبعيدًا عن الانهيار، تبقى مشكلة التصميم: لا تستطيع اختبار فحوص الائتمان دون تحميل الفواتير، أو تواريخ استحقاق الفواتير دون تحميل العملاء.

## الحل بعد إعادة الهيكلة

اكسر كل دورة بتقرير الاتجاه الذي ينبغي أن تشير إليه التبعية وعكس الحواف التي تشير في الاتجاه الآخر أو إزالتها. هناك ثلاث حركات قياسية:

1. **اعكس حافة واحدة بواجهة.** تعلن الوحدة التي ينبغي أن تكون أكثر استقرارًا الواجهة التي تحتاجها؛ وتنفذها الوحدة الأخرى. وهذا [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/)، وموضع الواجهة هو [الواجهة المنفصلة](../الواجهة-المنفصلة/).
2. **استخرج الجزء المشترك.** إن احتاجت الوحدتان المفهوم نفسه، فانقله إلى وحدة ثالثة تعتمد عليها الاثنتان.
3. **استبدل بحافة الاستدعاء الراجع أحداثًا.** إن كانت الوحدة الأدنى مستوى لا تحتاج إلا إشعار الأعلى، فانشر حدثًا ودع الوحدة الأعلى تشترك، كما في [المراقب](../المراقب/).

هنا، `customers` المفهوم الأكثر استقرارًا. وينبغي ألا يعرف ما الفاتورة؛ بل يحتاج فقط «كم يدين هذا العميل؟».

```typescript
// customers.ts: depends on nothing in this service.
export interface BalanceSource {
  outstandingCents(customerId: string): number;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  canBuy(amountCents: number, balances: BalanceSource): boolean {
    return balances.outstandingCents(this.id) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts: depends on customers, never the reverse.
import { type BalanceSource, Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export class InvoiceLedger implements BalanceSource {
  constructor(private readonly invoices: readonly Invoice[]) {}
  outstandingCents(customerId: string): number {
    return this.invoices
      .filter((inv) => inv.customer.id === customerId && !inv.paid)
      .reduce((sum, inv) => sum + inv.amountCents, 0);
  }
}

export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts: the composition root wires the two together.
import { Customer } from "./customers.js";
import { Invoice, InvoiceLedger } from "./invoices.js";

const acme = new Customer("c-17", "Acme Bakery", 30, 500_000);
const ledger = new InvoiceLedger([
  new Invoice("inv-1", acme, 320_000, new Date("2026-11-02")),
  new Invoice("inv-2", acme, 90_000, new Date("2026-11-20"), true),
]);
console.log(acme.canBuy(150_000, ledger)); // true: 320,000 + 150,000 <= 500,000
console.log(acme.canBuy(200_000, ledger)); // false
```

صار الرسم الآن `main` إلى `invoices` إلى `customers`، بلا مسار عائد. ولم يعد ترتيب الاستيراد مهمًا. ويمكن اختبار `Customer` بـ`BalanceSource` مزيف من سطر واحد. وإن احتاجت وحدة تقارير مستقبلية أرصدة العملاء، فتعتمد على `BalanceSource`، لا على الفواتير.

حافظ على ذلك بالأدوات. أضف `import/no-cycle` إلى ESLint، أو شغّل `madge --circular src` أو dependency-cruiser في CI (التكامل المستمر) حتى تُفشل دورة جديدة البناء. وفي مستودع أحادي، أعلن اتجاهات التبعية المسموح بها بين الحزم (تدعم عدة أدوات مستودعات أحادية قواعد حدود الوحدات) حتى يبقى الرسم طبقيًا. ولقاعدة كود قائمة بدورات كثيرة، سجّل الدورات الحالية خط أساس، وافشل فقط على الجديدة، وأزل القديمة حين تلمسها. وإيجاد الدورات مشكلة رسوم: الدورات هي [المكونات المترابطة بقوة](https://en.wikipedia.org/wiki/Strongly_connected_component) في رسم الوحدات، التي تجدها خوارزمية Tarjan في زمن خطي.

## متى تستخدمه

الدورات مقبولة في بضعة أماكن ضيقة:

- **داخل وحدة متماسكة واحدة.** أصناف في الملف نفسه أو حزمة صغيرة تنمذج علاقة مجال ثنائية الاتجاه (عقدة شجرة وأبناؤها، طلب وبنوده) تستطيع الإشارة إلى بعضها. ومبدأ التبعيات اللادورية يتعلق بالرسم بين الوحدات والحزم، لا بكل صنف.
- **الدوال المتبادلة الاستدعاء الذاتي.** كثيرًا ما تستدعي المحللات والمفسرات `parseExpression` التي تستدعي `parseTerm` التي تستدعي `parseExpression`. أبقها في وحدة واحدة.
- **استيرادات الأنواع فقط.** حواف `import type` تُمحى وقت الترجمة ولا يمكن أن تسبب أخطاء تهيئة. وما زالت تربط الوحدات مفاهيميًا، فعاملها مشكلةً أصغر، لا تصريح مرور مجانيًا.
- **الكود المولَّد** مثل كيانات ORM (الربط الكائني العلائقي) المولَّدة من مخطط بعلاقات ثنائية الاتجاه، ما دام لا شيء مكتوب يدويًا يشارك في الدورة.

## متى لا تستخدمه

- **بين الحزم، أو المكتبات، أو الوحدات القابلة للنشر.** الدورات هنا تمنع الإصدار والترقيم المستقلين، وهو ما يهدم الغاية من فصلها.
- **عبر الطبقات المعمارية.** إن استوردت طبقة المجال من طبقة الويب، فقد انهارت [المعمارية الطبقية](../المعمارية-الطبقية/) بهدوء.
- **حين تشغّل أي وحدة في الدورة كودًا وقت التحميل.** الثوابت في المستوى الأعلى، والتسجيلات، والمزخرفات تجعل ترتيب التهيئة مهمًا، والدورات تجعله غير متوقع.
- **حين تمر الدورة عبر وحدة `utils` أو `common` مشتركة.** ينبغي أن تكون تلك الوحدات أوراقًا لا تعتمد على شيء في مجالك.
- **حين تملك فرق أعضاءً مختلفين من الدورة.** حينها يحتاج كل تغيير تنسيقًا عبر الفرق، وهي الكلفة التي كان يُفترض أن تزيلها النمطية.

## أنماط ذات صلة

- [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/): المبدأ الذي ينتهكه هذا النمط المضاد؛ يجب ألا يكون في رسم المكونات دورات.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): التقنية الرئيسية لعكس حافة واحدة من دورة.
- [الواجهة المنفصلة](../الواجهة-المنفصلة/): تضع واجهة في وحدة العميل والتنفيذ في مكان آخر، وهي طريقة ترتيب العكس فيزيائيًا.
- [المراقب](../المراقب/): يستبدل بتبعية الاستدعاء الراجع اشتراكًا، مزيلًا الحافة العكسية.
- [مبدأ التبعيات المستقرة](../مبدأ-التبعيات-المستقرة/): يخبرك أي اتجاه ينبغي أن تشير إليه الحافة المتبقية، نحو الوحدة الأكثر استقرارًا.
- [المعمارية الطبقية](../المعمارية-الطبقية/): بنية تمنع التبعيات الصاعدة، فتمنع معظم الدورات بطبيعة تكوينها.
- [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/): حيث تقود الدورات غير المضبوطة، مع انهيار مزيد من النظام في تشابك واحد.
- [جحيم التبعيات](../جحيم-التبعيات/): مشكلة تبعيات مختلفة، عن إصدارات غير متوافقة لحزم خارجية لا عن الدورات.

## المراجع وقراءات إضافية

- John Lakos، *Large-Scale C++ Software Design*، Addison-Wesley، 1996. التسوية بالمستويات وكلف التبعيات الفيزيائية الدورية. <https://www.informit.com/store/large-scale-c-plus-plus-software-design-9780201633627>
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. مبدأ التبعيات اللادورية وتقنيات كسر الدورات.
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017. مبادئ المكونات، ومنها التبعيات اللادورية.
- Hayden Melton وEwan Tempero، «An empirical study of cycles among classes in Java»، *Empirical Software Engineering* 12(4)، 2007. يجد الدورات منتشرة في قواعد كود Java الحقيقية. <https://doi.org/10.1007/s10664-006-9033-1>
- Robert Tarjan، «Depth-First Search and Linear Graph Algorithms»، *SIAM Journal on Computing*، 1972. الخوارزمية الكلاسيكية لإيجاد المكونات المترابطة بقوة.
- توثيق Node.js، «Modules: CommonJS modules»، بما فيه القسم عن الدورات. <https://nodejs.org/api/modules.html>
- eslint-plugin-import، توثيق قاعدة «import/no-cycle». <https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
- Madge، أداة لتصوير رسوم الوحدات وإيجاد التبعيات الدائرية. <https://github.com/pahen/madge>
- Wikipedia، «Circular dependency». <https://en.wikipedia.org/wiki/Circular_dependency>
- Wikipedia، «Acyclic dependencies principle». <https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
