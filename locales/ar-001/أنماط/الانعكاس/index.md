---
title: الانعكاس
slug: الانعكاس
category: architecture
kind: pattern
summary: قسّم النظام إلى مستوى فوقي يصف بنيته وسلوكه ومستوى أساسي يستشير ذلك الوصف، حتى يستطيع النظام تغيير نفسه وقت التشغيل عبر بروتوكول محدد.
aliases:
  - الانعكاس
  - التطبيق المفتوح
  - معمارية المستوى الفوقي
  - Reflection
  - Open Implementation
  - Meta-Level Architecture
tags:
  - posa
  - adaptability
  - metaprogramming
  - metaobject-protocol
related:
  - تخطيط-البيانات-الوصفية
  - معمارية-النواة-المصغرة
  - المعترض
  - الوكيل
  - كائن-النوع
  - مُهيِّئ-المكوّنات
  - تأثير-المنصة-الداخلية
  - التأمل-الوكيل
---
# الانعكاس

## ملخص

يقسم نمط الانعكاس المعماري التطبيق قسمين. يحمل المستوى الفوقي كائنات فوقية تصف جوانب مختارة من النظام، مثل بنى الأنواع، أو سلوك الاستدعاء، أو قواعد الاستمرارية. ويحمل المستوى الأساسي منطق التطبيق ويؤدي عمله باستشارة تلك الكائنات الفوقية بدلًا من تثبيت الجوانب التي تصفها في الشيفرة. وبروتوكول الكائنات الفوقية (MOP) هو الواجهة المضبوطة التي تغيّر عبرها الكائنات الفوقية، ومن ثم سلوك النظام العامل، دون تحرير شيفرة المستوى الأساسي.

## أسماء أخرى

التطبيق المفتوح، ومعمارية المستوى الفوقي. هذا المدخل هو النمط المعماري من POSA1. وهو مرتبط بـ[البرمجة الانعكاسية](https://en.wikipedia.org/wiki/Reflective_programming) ميزةً لغوية (التي يستخدمها كثيرًا) ومتميز عنها، ولا علاقة له بنمط [التأمل (الوكيل)](../التأمل-الوكيل/) للنماذج اللغوية الكبيرة، حيث ينقد النموذج مخرجاته.

## الغرض

توفير آلية لتغيير بنية نظام برمجي وسلوكه ديناميكيًا. جعل جوانب مختارة من النظام واعية بذاتها وقابلة للتعديل عبر واجهة محددة جيدًا، حتى يستطيع النظام التكيف مع متطلبات جديدة دون إعادة ترجمة أو تعديلات مبعثرة عبر الشيفرة.

## المشكلة

تخيّل منتج إدارة مخزون يُباع لبائعي تجزئة لسلع مختلفة جدًا. يريد بائع كتب حقل ISBN بقاعدة مجموع اختباري. ويريد بقّال علامة سريع التلف، وتاريخ «يُفضَّل استهلاكه قبل»، وقاعدة تمنع تخزين المواد سريعة التلف بدونه. ويريد متجر إلكترونيات أرقامًا تسلسلية، ويريد كتابة كل تغيير في سعر سلعة عالية القيمة في سجل تدقيق.

إن كان كلٌّ من ذلك شيفرة، فكل عميل جديد يعني تغيير شيفرة، وإصدارًا، وترحيلًا. جرّب فريق المنتج التوريث الفرعي (`BookProduct`، و`GroceryProduct`) فغرق في التركيبات. وجرّب عمود JSON حر الشكل ففقد التحقق كليًا. وكانت شيفرة التحقق، والتسلسل، والتدقيق، ونماذج التحرير تحتاج كلٌّ منها إلى معرفة حقول المنتج، فاحتفظ كلٌّ منها بنسخته من تلك المعرفة، وتباعدت النسخ.

ما يحتاجه النظام مكان واحد يصف بنية المنتج والسياسات المحيطة بها، وطريقة لتقرأ الشيفرة العامة ذلك الوصف، وطريقة آمنة لتغييره بينما يعمل النظام.

## السياق والقوى المؤثرة

- **المتطلبات تتغير في أبعاد قابلة للتنبؤ.** تتفاوت الحقول، وقواعد التحقق، والسياسات العابرة لكل عميل أو عبر الزمن؛ أما سير العمل الأساسي فلا.
- **ينبغي ألا تتطلب التغييرات إصدارًا.** التهيئة بواسطة المسؤولين أو المستأجرين ميزة بيعية.
- **أجزاء كثيرة من الشيفرة تحتاج إلى المعرفة نفسها.** يسأل التحقق، والتخزين، وواجهة المستخدم، والتدقيق كلها «كيف يبدو هذا النوع؟»
- **يجب أن يبقى تغيير النظام آمنًا.** التعديل غير المقيد وقت التشغيل قد يُفسد البيانات أو يكسر الثوابت.
- **عدم المباشرة يكلّف أداءً ووضوحًا.** الشيفرة التي تسأل كائنًا فوقيًا ماذا تفعل أبطأ وأصعب قراءة من شيفرة تفعله ببساطة.
- **ليس كل شيء ينبغي أن يكون قابلًا للتغيير.** كلما فتحت أكثر، صار الاستدلال على النظام أصعب.

## الحل

اجعل الجوانب المتغيرة من النظام صريحة بيانات، وابنِ الأجزاء المستقرة لتفسير تلك البيانات.

المشاركون:

- **المستوى الفوقي**: مجموعة من الكائنات الفوقية. يغلّف كلٌّ منها معلومات عن جانب واحد من النظام: بنية نوع، أو سلوك استدعاء دالة، أو تخطيط استمرارية، أو سياسة معاملات. وتمنح معًا النظام نموذجًا لنفسه، في عملية تُسمّى أحيانًا التجسيد.
- **المستوى الأساسي**: منطق التطبيق. يُكتب مقابل الكائنات الفوقية، فيتبع سلوكه ما تقوله حاليًا. تسأل شيفرة التحقق العامة الكائن الفوقي للنوع أي الحقول موجودة؛ وتسأل طبقة الاستدعاء الكائن الفوقي للسلوك هل تدقّق استدعاءً.
- **بروتوكول الكائنات الفوقية (MOP)**: واجهة فحص الكائنات الفوقية وتغييرها. وهو الطريقة الوحيدة لتعديل المستوى الفوقي، ويتحقق من اتساق كل تغيير قبل تطبيقه، ثم يُخطر كل ما يعتمد على الشكل القديم.

يظهر نوعان من الانعكاس معًا عادةً. **الانعكاس البنيوي** يصف ماهية الأشياء (الأنواع، والحقول، والعلاقات). و**الانعكاس السلوكي** يصف كيف تحدث الأشياء (استدعاء الطرق، والاستمرارية، والجدولة). ويأتي مصطلح «بروتوكول الكائنات الفوقية» من نظام كائنات Common Lisp، حيث أتاح غريغور كيزاليس وزملاؤه للمبرمجين تغيير كيفية عمل الأصناف وإرسال الطرق نفسها؛ انظر [بروتوكول الكائنات الفوقية](https://en.wikipedia.org/wiki/Metaobject_protocol).

## البنية

```mermaid
flowchart TB
    Admin[Administrator or tenant setup] -->|change requests| MOP
    subgraph Meta["Meta level"]
        MOP[Metaobject protocol] --> TypeMeta[Type metaobjects]
        MOP --> CallMeta[Invocation metaobjects]
    end
    subgraph Base["Base level"]
        Validator[Generic validator] --> TypeMeta
        Store[Product store] --> TypeMeta
        Proxy[Service proxy] --> CallMeta
        Proxy --> Service[Inventory service]
    end
```

لا يلمس المسؤولون أبدًا شيفرة المستوى الأساسي أو الكائنات الفوقية مباشرة؛ بل يمرون عبر MOP، الذي يتحقق من التغيير ويرفع الإصدار. وتقرأ مكوّنات المستوى الأساسي الكائنات الفوقية الحالية في كل عملية. ولأن المحقق والمخزن يقرآن الكائن الفوقي للنوع نفسه، لا يمكنهما الاختلاف حول شكل المنتج. ويقرأ وكيل الخدمة الكائن الفوقي للاستدعاء ليقرر أي السياسات (التدقيق، مثلًا) تغلّف كل استدعاء.

## مثال

يصف المستوى الفوقي أنواع المنتجات والسياسات لكل عملية. وMOP الكاتب الوحيد.

```typescript
type FieldKind = "string" | "number" | "boolean" | "date";

interface FieldMeta {
  readonly name: string;
  readonly kind: FieldKind;
  readonly required: boolean;
  readonly check?: (value: unknown, record: Readonly<Record<string, unknown>>) => string | undefined;
}

interface TypeMeta {
  readonly typeName: string;
  readonly version: number;
  readonly fields: ReadonlyMap<string, FieldMeta>;
}

interface InvocationMeta {
  audited: boolean;
}

type MetaListener = (typeName: string, version: number) => void;

class MetaObjectProtocol {
  private readonly types = new Map<string, TypeMeta>();
  private readonly invocations = new Map<string, InvocationMeta>();
  private readonly listeners: MetaListener[] = [];

  defineType(typeName: string, fields: FieldMeta[]): void {
    if (this.types.has(typeName)) throw new Error(`Type ${typeName} already defined`);
    this.commit({ typeName, version: 1, fields: new Map(fields.map((f) => [f.name, f])) });
  }

  addField(typeName: string, field: FieldMeta): void {
    const current = this.type(typeName);
    if (current.fields.has(field.name)) throw new Error(`${typeName}.${field.name} exists`);
    // A new required field would invalidate stored records, so the MOP refuses it.
    if (field.required) throw new Error("New fields must be optional; backfill, then tighten");
    this.commit({ ...current, version: current.version + 1, fields: new Map([...current.fields, [field.name, field]]) });
  }

  setInvocationPolicy(operation: string, policy: InvocationMeta): void {
    this.invocations.set(operation, { ...policy });
  }

  type(typeName: string): TypeMeta {
    const meta = this.types.get(typeName);
    if (!meta) throw new Error(`Unknown type ${typeName}`);
    return meta;
  }

  invocation(operation: string): InvocationMeta {
    return this.invocations.get(operation) ?? { audited: false };
  }

  onChange(listener: MetaListener): void {
    this.listeners.push(listener);
  }

  private commit(meta: TypeMeta): void {
    this.types.set(meta.typeName, meta);
    for (const listener of this.listeners) listener(meta.typeName, meta.version);
  }
}
```

لا يسمّي المستوى الأساسي أبدًا حقل منتج. بل يسأل الكائنات الفوقية.

```typescript
type ProductRecord = Record<string, unknown> & { sku: string };

function validate(meta: TypeMeta, record: Readonly<Record<string, unknown>>): string[] {
  const errors: string[] = [];
  for (const field of meta.fields.values()) {
    const value = record[field.name];
    if (value === undefined || value === null) {
      if (field.required) errors.push(`${field.name} is required`);
      continue;
    }
    const ok =
      field.kind === "date" ? value instanceof Date && !Number.isNaN(value.getTime()) : typeof value === field.kind;
    if (!ok) errors.push(`${field.name} must be a ${field.kind}`);
    else {
      const problem = field.check?.(value, record);
      if (problem) errors.push(`${field.name}: ${problem}`);
    }
  }
  for (const key of Object.keys(record)) if (!meta.fields.has(key)) errors.push(`unknown field ${key}`);
  return errors;
}

class InventoryService {
  private readonly products = new Map<string, ProductRecord>();
  constructor(private readonly mop: MetaObjectProtocol) {}

  saveProduct(typeName: string, record: ProductRecord): void {
    const errors = validate(this.mop.type(typeName), record);
    if (errors.length) throw new Error(`Invalid ${typeName}: ${errors.join("; ")}`);
    this.products.set(record.sku, { ...record });
  }

  setPrice(sku: string, priceCents: number): void {
    const product = this.products.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    product.priceCents = priceCents;
  }
}

// Behavioral reflection: a proxy consults invocation metaobjects on every call.
function reflective<T extends object>(target: T, serviceName: string, mop: MetaObjectProtocol, audit: (entry: string) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const member = Reflect.get(obj, prop, receiver);
      if (typeof member !== "function" || typeof prop !== "string") return member;
      return (...args: unknown[]) => {
        if (mop.invocation(`${serviceName}.${prop}`).audited) audit(`${serviceName}.${prop}(${JSON.stringify(args)})`);
        return member.apply(obj, args);
      };
    },
  });
}
```

هنا يُهيَّأ مستأجر بقّال ثم يُغيَّر وقت التشغيل، دون إصدار شيفرة:

```typescript
const mop = new MetaObjectProtocol();
mop.onChange((type, version) => console.log(`schema ${type} is now v${version}; refresh edit forms`));

mop.defineType("Product", [
  { name: "sku", kind: "string", required: true },
  { name: "name", kind: "string", required: true },
  { name: "priceCents", kind: "number", required: true, check: (v) => ((v as number) < 0 ? "cannot be negative" : undefined) },
  { name: "perishable", kind: "boolean", required: false },
]);

const service = reflective(new InventoryService(mop), "inventory", mop, (entry) => console.log("AUDIT", entry));
service.saveProduct("Product", { sku: "MILK-1L", name: "Whole milk 1 L", priceCents: 129, perishable: true });

// Later, the grocer asks for best-before dates and price auditing.
mop.addField("Product", {
  name: "bestBefore",
  kind: "date",
  required: false,
  check: (_v, record) => (record.perishable === true ? undefined : "only perishable items have a best-before date"),
});
mop.setInvocationPolicy("inventory.setPrice", { audited: true });

service.saveProduct("Product", { sku: "EGG-12", name: "Eggs, dozen", priceCents: 349, perishable: true, bestBefore: new Date("2027-01-04") });
service.setPrice("EGG-12", 379); // logs: AUDIT inventory.setPrice(["EGG-12",379])
```

لاحظ أن MOP رفض إضافة حقل إلزامي. فحراسة الاتساق المهمة الرئيسية للبروتوكول: وهي ما يفصل المعمارية الانعكاسية عن خريطة تهيئة عامة قابلة للتغيير.

## متى تستخدمه

- حين يجب أن يتكيف النظام مع أنواع، أو حقول، أو سياسات جديدة لكل مستأجر أو لكل تثبيت، وتستطيع التنبؤ بأي الجوانب تتفاوت.
- حين تحتاج عدة مكوّنات عامة (التحقق، والتخزين، والنماذج، والتدقيق، والتصدير) إلى المعرفة البنيوية نفسها ويجب أن تبقى متفقة.
- حين يجب أن تسري التغييرات وقت التشغيل، دون إعادة ترجمة أو إعادة نشر.
- حين تبني إطار عمل، أو منصة، أو أداة يعرّف مستخدموها أنواعهم، مثل مخطِّط كائنات علائقي، أو منشئ نماذج، أو منتج قليل الشيفرة.

## متى لا تستخدمه

- حين يكون التنوع صغيرًا ومعروفًا مسبقًا. فبضعة أصناف أو [الاستراتيجية](../الاستراتيجية/) أوضح وأسرع.
- حين لا يستطيع فريقك الاستثمار في الأدوات (محررات المخططات، وفحوص الترحيل، ورؤية الكائنات الفوقية الحالية). فدونها، لا أحد يعرف ما يفعله النظام العامل.
- حين تُغرى بجعل كل شيء قابلًا للتهيئة. فذلك يقود إلى [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/)، نسخة بطيئة مليئة بالأخطاء من لغة البرمجة داخل التطبيق.
- حين يكون الأداء حرجًا على مسار ساخن يحسب فيه كل بحث، ما لم تخزّن الكائنات الفوقية مؤقتًا أو تترجمها.
- حين تكون الأنواع الثابتة شبكة أمانك الرئيسية. فشيفرة المستوى الأساسي التي تقرأ الكائنات الفوقية تفقد أغلب الفحص وقت الترجمة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتغير السلوك وقت التشغيل دون تعديلات شيفرة أو إصدارات | أصعب قراءة: ما تفعله الشيفرة يعتمد على بيانات في مكان آخر |
| وصف واحد للبنية يتشاركه كل مكوّن عام | ينتقل فحص الأنواع من وقت الترجمة إلى وقت التشغيل |
| يدعم مستأجرين أو متغيرات كثيرة من قاعدة شيفرة واحدة | عدم المباشرة وعمليات البحث تكلّف أداءً |
| يمنح MOP مكانًا واحدًا محروسًا لكل التغييرات | يتيح MOP الضعيف لتغييرات غير متسقة إفساد النظام |
| يشجع مكوّنات مستوى أساسي عامة قابلة لإعادة الاستخدام | يتطلب التصحيح فحص الشيفرة والكائنات الفوقية الحالية معًا |

التوتر المحوري بين المرونة وقابلية الفهم. فكل جانب ترفعه إلى الكائنات الفوقية يمكن أن يتغير دون إصدار، وكلٌّ منها شيء لم يعد القارئ يستطيع تعلّمه بمجرد قراءة الشيفرة. اعكس فقط الأبعاد التي رأيتها تتغير أكثر من مرة، وأبقِ MOP صارمًا، واجعل المستوى الفوقي الحالي سهل الفحص، والإصدار، والمقارنة.

## ملاحظات التنفيذ

- **اختر الجوانب المعكوسة عن قصد.** ينصح POSA1 بتعريف نموذج للتطبيق أولًا، ثم تحديد أي الجوانب تتفاوت فعلًا، وتجسيد تلك فقط.
- **رقّم إصدار الكائنات الفوقية.** احفظ إصدارًا مع كلٍّ منها ومع كل سجل، حتى تستطيع ترحيل البيانات والتراجع.
- **أبقِ الكائنات الفوقية غير قابلة للتغيير** واستبدلها عند التغيير، كما يفعل المثال. فذلك يتجنب التحديثات الجزئية التي تراها عمليات المستوى الأساسي المتزامنة.
- **خزّن المنتجات المشتقة مؤقتًا.** ترجم الكائنات الفوقية إلى محققات أو استعلامات حين تتغير، بدلًا من تفسيرها في كل استدعاء.
- **اعرف أدوات لغتك.** في TypeScript، يمنحك `Proxy` و`Reflect` اعتراضًا سلوكيًا؛ وتُلحق المزخرفات و`reflect-metadata` بيانات وصفية ثابتة بالأصناف. هذه آليات؛ والنمط هو الفصل إلى مستوى أساسي، ومستوى فوقي، وبروتوكول.
- **اختبر البروتوكول.** اختبر وحدويًا أن MOP يرفض التغييرات غير المتسقة، وشغّل اختبارات قائمة على الخصائص لمكوّنات المستوى الأساسي مقابل كائنات فوقية مولّدة عشوائيًا.

## استخدامات معروفة

- يتيح بروتوكول الكائنات الفوقية في نظام كائنات Common Lisp، الموصوف في *The Art of the Metaobject Protocol*، للبرامج تغيير كيفية تصرف الأصناف، والنسخ، والدوال العامة.
- تكشف أنظمة Smalltalk الأصناف، والطرق، والسياقات كائنات تستطيع البرامج فحصها وتعديلها.
- تدعم واجهة الانعكاس في Java مع الوكلاء الديناميكيين أطر عمل مثل Spring وHibernate، التي تقرأ التعليقات التوضيحية بيانات وصفية وتعترض الاستدعاءات.
- تحتفظ مخطِّطات الكائنات العلائقية ببيانات التخطيط الوصفية على مستوى فوقي وتستخدمها لتوليد SQL، وهذا نمط [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/) الأضيق.

## أنماط ذات صلة

- [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/): تطبيق مركّز للفكرة نفسها على التخطيط الكائني العلائقي.
- [معمارية النواة المصغرة](../معمارية-النواة-المصغرة/): نهج POSA1 الآخر للأنظمة القابلة للتكيف؛ يضيف السلوك عبر الإضافات بدلًا من وصفه بالكائنات الفوقية.
- [المعترض](../المعترض/): طريقة منظمة لإدخال سلوك في معالجة إطار عمل، وكثيرًا ما تقودها كائنات فوقية سلوكية.
- [الوكيل](../الوكيل/): الآلية المعتادة للانعكاس السلوكي على استدعاءات الطرق.
- [كائن النوع](../كائن-النوع/): يمثّل الأنواع كائنات وقت التشغيل، وهو جوهر الانعكاس البنيوي.
- [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/): يغيّر أي المكوّنات تعمل، بينما يغيّر الانعكاس كيف تتصرف.
- [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/): النمط المضاد الذي ينتظر التصميم المفرط الانعكاس.
- [التأمل (الوكيل)](../التأمل-الوكيل/): نمط للنماذج اللغوية الكبيرة لا علاقة له يتشارك الاسم.

## المراجع وقراءات إضافية

- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. يظهر نمط Reflection تحت الأنظمة القابلة للتكيف. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Gregor Kiczales وJim des Rivières وDaniel G. Bobrow، *The Art of the Metaobject Protocol*، MIT Press، 1991.
- Pattie Maes، «Concepts and Experiments in Computational Reflection»، *OOPSLA '87 Conference Proceedings*، ACM، 1987.
- Brian Cantwell Smith، *Procedural Reflection in Programming Languages*، أطروحة دكتوراه، Massachusetts Institute of Technology، 1982.
- MDN Web Docs، «Proxy». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- MDN Web Docs، «Reflect». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect>
- ويكيبيديا، «Metaobject». <https://en.wikipedia.org/wiki/Metaobject>
- ويكيبيديا، «Reflective programming». <https://en.wikipedia.org/wiki/Reflective_programming>
