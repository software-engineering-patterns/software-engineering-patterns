---
title: أصناف بديلة بواجهات مختلفة
slug: أصناف-بديلة-بواجهات-مختلفة
category: code-smells
kind: code-smell
summary: صنفان يؤديان المهمة نفسها لكنهما يكشفان أسماء طرق وتواقيع مختلفة، فلا يستطيع المستدعون تبديل أحدهما بالآخر ويجب أن يعاملوا كلًّا منهما حالة خاصة.
aliases:
  - أصناف بديلة بواجهات مختلفة
  - Alternative Classes with Different Interfaces
tags:
  - polymorphism
  - interfaces
  - refactoring
  - code-quality
related:
  - الشيفرة-المكررة
  - المحوّل
  - تغيير-تصريح-الدالة
  - استخراج-صنف-أعلى
  - نقل-دالة
  - التبديلات-المتكررة
  - مبدأ-استبدال-ليسكوف
  - الاستراتيجية
---
# أصناف بديلة بواجهات مختلفة

## ملخص

تظهر هذه الرائحة حين يؤدي صنفان (أو أكثر) الدور نفسه في نظامك، ومع ذلك يتحدث كلٌّ منهما لهجته الخاصة: لأحدهما `getRate(parcel)`، وللآخر `quote(weightKg, dims)`؛ ويعيد أحدهما سنتات، والآخر نصًا عشريًا. ولأن الواجهتين مختلفتان، لا يستطيع المستدعون معاملة الصنفين بشكل تبادلي، وتضيع الفائدة الكبرى للأصناف، [الاستبدال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)). يدرجها Fowler وBeck في *Refactoring* بعلاج بسيط: اجعل أسماء الطرق وتواقيعها متفقة، وانقل السلوك حتى تتطابق البروتوكولات، واستخرج أبًا أو واجهة مشتركة إن بقي تكرار.

## الأعراض

- صنفان بمسؤوليات متشابهة، كثيرًا بأسماء تلمح إلى ذلك: `CardBilling` و`InvoiceBilling`، و`ObjectStorageUploader` و`LocalDiskStore`، و`EmailNotifier` و`SmsSender`.
- يتفرع المستدعون بحسب أيهما لديهم: `if (carrier === "fast") ... else ...`، مع الخطوات نفسها مكتوبة مرتين بأسماء طرق مختلفة.
- المفهوم نفسه تحت أسماء مختلفة (`send` مقابل `dispatch`، و`fetch` مقابل `load`) أو بوحدات مختلفة (سنتات مقابل عشري، وميلي ثوانٍ مقابل ثوانٍ).
- معاملات بترتيب أو شكل مختلف لما هو منطقيًا العملية نفسها.
- إضافة تنفيذ ثالث تعني تعديل كل مستدعٍ بدلًا من كتابة صنف جديد واحد.
- لاختبارات المستدعين مجموعتان متطابقتان تقريبًا، واحدة لكل تنفيذ.

## لماذا يضر

المغزى كله من امتلاك صنفين يؤديان المهمة نفسها أن باقي النظام ينبغي ألا يهتم بأيهما يتحدث إليه. وحين تختلف واجهتاهما، يتسرب الاختلاف إلى كل مستدعٍ. يجب على كل مستدعٍ معرفة غرائب كليهما، فتحصل على [التبديلات المتكررة](../التبديلات-المتكررة/) على نوع التنفيذ مبعثرة عبر قاعدة الكود.

ولهذا الكلف المألوفة. إضافة تنفيذ ثالث تلمس كل تبديل. وتُصلح الأخطاء في فرع ولا تُصلح في الآخر. ويجب على القرّاء الترجمة بين مفردتين لمفهوم واحد، ما هو أبطأ ويدعو الأخطاء: هل `rate.amount` هنا بالسنتات أم بالدولارات؟

وثمة كلفة أدق أيضًا. واجهتان لدور واحد تعنيان عادةً أن أحدًا لم يقرر ما الدور. فعقده (ماذا يحدث عند الفشل، وأي وحدات يستخدم، وهل هو متزامن) معرّف ضمنيًا بصنفين مختلفين، وهما على الأرجح يختلفان في الحالات الحدية. وحتى تكتب واجهة واحدة، لا تستطيع كتابة مجموعة اختبارات واحدة يجب أن يجتازها كل تنفيذ.

## الأسباب

- **التأليف المستقل.** حل مطوران، أو فريقان، المشكلة نفسها في أوقات مختلفة دون رؤية عمل بعضهما.
- **واجهات طرف ثالث مغلفة.** لكل SDK لمزوّد تسمياته الخاصة، واحتفظت الأغلفة الرقيقة بمفردات المزوّد بدلًا من مفردات مجالك.
- **جاء التنفيذ الثاني متأخرًا.** كُتب الصنف الأول لمرة واحدة، بلا واجهة في الذهن؛ وحين وصل مزوّد ثانٍ، نسخ أحدهم شكل SDK الخاص به بدلًا من الصنف الأول.
- **التردد في تغيير صنف يعمل.** إعادة تسمية الطرق في صنف بمستدعين كثيرين تبدو خطرة، فيحصل الصنف الجديد على أسمائه الخاصة لتجنب لمس القديم.

## مثال

تدعم واجهة خلفية لتجارة إلكترونية شركتي شحن. ولكلٍّ منهما صنف عميل كتبه مطور مختلف.

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

class ParcelFastClient {
  async getRate(parcel: Parcel, to: Address): Promise<{ priceCents: number; days: number }> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { priceCents: number; days: number };
  }

  async createLabel(parcel: Parcel, to: Address): Promise<string> {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { trackingNumber: string };
    return body.trackingNumber;
  }
}

class SwiftShipApi {
  async quote(weightKg: number, dims: [number, number, number], postalCode: string, country: string) {
    const res = await fetch(`https://swiftship.example/v2/quote?w=${weightKg}&d=${dims.join("x")}&pc=${postalCode}&c=${country}`);
    return (await res.json()) as { total: string; transitDays: number }; // total like "12.40"
  }

  async ship(to: Address, weightKg: number, dims: [number, number, number]) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg, dims }),
    });
    return (await res.json()) as { tracking: { id: string } };
  }
}

// The caller has to know both dialects.
async function cheapestQuote(parcel: Parcel, to: Address, fast: ParcelFastClient, swift: SwiftShipApi) {
  const a = await fast.getRate(parcel, to);
  const b = await swift.quote(
    parcel.weightGrams / 1000,
    [parcel.lengthCm, parcel.widthCm, parcel.heightCm],
    to.postalCode,
    to.country,
  );
  const bCents = Math.round(Number(b.total) * 100);
  return a.priceCents <= bCents
    ? { carrier: "parcelfast", priceCents: a.priceCents, days: a.days }
    : { carrier: "swiftship", priceCents: bCents, days: b.transitDays };
}
```

كل مكان يشتري لافتة يكرر تحويلات الوحدات نفسها والتفرع نفسه. وحين تصل شركة شحن ثالثة، يحتاج `cheapestQuote` وأشقاؤه كلهم فرعًا ثالثًا.

يبدأ الإصلاح بتقرير ما الدور، بمصطلحات مجالك، وكتابته واجهةً. ثم تعيد تسمية كل صنف وتشكيله ليطابقها، باستخدام [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/)، وتنقل تحويلات الوحدات من المستدعين إلى الأصناف بـ[نقل دالة](../نقل-دالة/).

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

export interface RateQuote { carrier: string; priceCents: number; transitDays: number }

export interface Carrier {
  readonly name: string;
  quote(parcel: Parcel, to: Address): Promise<RateQuote>;
  createLabel(parcel: Parcel, to: Address): Promise<{ trackingNumber: string }>;
}

class ParcelFastCarrier implements Carrier {
  readonly name = "parcelfast";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { priceCents: number; days: number };
    return { carrier: this.name, priceCents: body.priceCents, transitDays: body.days };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { trackingNumber: string };
  }
}

class SwiftShipCarrier implements Carrier {
  readonly name = "swiftship";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const params = new URLSearchParams({
      w: String(parcel.weightGrams / 1000),
      d: SwiftShipCarrier.dims(parcel).join("x"),
      pc: to.postalCode,
      c: to.country,
    });
    const res = await fetch(`https://swiftship.example/v2/quote?${params}`);
    const body = (await res.json()) as { total: string; transitDays: number };
    return { carrier: this.name, priceCents: Math.round(Number(body.total) * 100), transitDays: body.transitDays };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg: parcel.weightGrams / 1000, dims: SwiftShipCarrier.dims(parcel) }),
    });
    const body = (await res.json()) as { tracking: { id: string } };
    return { trackingNumber: body.tracking.id };
  }

  private static dims(p: Parcel): [number, number, number] {
    return [p.lengthCm, p.widthCm, p.heightCm];
  }
}

// Callers now work with any number of carriers.
export async function cheapestQuote(parcel: Parcel, to: Address, carriers: readonly Carrier[]): Promise<RateQuote> {
  const quotes = await Promise.all(carriers.map((c) => c.quote(parcel, to)));
  return quotes.reduce((best, q) => (q.priceCents < best.priceCents ? q : best));
}

const carriers: Carrier[] = [new ParcelFastCarrier(), new SwiftShipCarrier()];
const best = await cheapestQuote(
  { weightGrams: 1200, lengthCm: 30, widthCm: 20, heightCm: 10 },
  { name: "Ada Lovelace", line1: "12 St James's Sq", city: "London", postalCode: "SW1Y 4JH", country: "GB" },
  carriers,
);
console.log(`Cheapest: ${best.carrier} at ${best.priceCents} cents`);
```

تغيرت ثلاثة أشياء. أسماء الطرق متفقة (`quote`، `createLabel`). والوحدات متفقة (سنتات، وأيام، وغرامات)، وكل صنف يجري تحويله الخاص. وثمة واجهة `Carrier` مصرّح بها، فيفرض مدقق الأنواع الاتفاق وتصبح شركة الشحن الثالثة صنفًا جديدًا واحدًا. وإن جاءت عملاء المزوّدين من SDK لا تستطيع تعديلها، تأتي النتيجة نفسها بتغليف كل SDK في [المحوّل](../المحوّل/)؛ والأصناف أعلاه، عمليًا، محوّلات.

يساعد [نظام الأنواع البنيوي](https://en.wikipedia.org/wiki/Structural_type_system) في TypeScript هنا: حالما تتطابق الأشكال، تصبح الأصناف قابلة للاستبدال حتى قبل إضافة `implements Carrier`. وأضف عبارة `implements` على أي حال، حتى يفشل تغيير مستقبلي في صنف يكسر الشكل المشترك عند الصنف، لا عند مستدعٍ بعيد.

## عمليات إعادة الهيكلة المفيدة

- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): أعد تسمية الطرق وأعد ترتيب المعاملات أو تشكيلها حتى تتطابق التواقيع.
- [نقل دالة](../نقل-دالة/): انقل السلوك (تحويلات الوحدات، وربط الاستجابات) من المستدعين إلى الأصناف حتى تتطابق البروتوكولات.
- [استخراج صنف أعلى](../استخراج-صنف-أعلى/): حالما تتفق الواجهات، اسحب الكود المشترك حقًا إلى أب مشترك، أو استخرج واجهة مشتركة إن كان العقد وحده مشتركًا.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): أزل التفرع في جانب المستدعي حالما تصبح الأصناف قابلة للاستبدال.
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/): حين يأخذ صنف قيمًا سائبة والآخر كائنًا، استقر على الكائن.

## متى تستخدمه

تحمّل واجهات مختلفة معقول حين:

- تتشابه الأصناف في المظهر فقط. `PaymentRefund` و`StoreCredit` كلاهما «يعيد المال»، لكن بقواعد، وجداول زمنية، وأنماط فشل مختلفة. وفرض واجهة واحدة سينتج عقدًا مليئًا بالمعاملات الاختيارية وأخطاء «غير مدعوم».
- يُستخدم كل صنف من مستدعٍ واحد بالضبط في مكان واحد، ولا احتمال واقعيًا لتبديلهما.
- تعيش في [السياق المحدود](../السياق-المحدود/) منفصلة حيث يتبع كل اسم لغة سياقه عن قصد.
- أحدها على وشك الحذف، مثلًا أثناء ترحيل من مزوّد قديم إلى جديد.

## متى لا تستخدمه

وحّد الواجهات حين:

- يتفرع المستدعون بحسب أي تنفيذ لديهم، أو يظهر التفرع نفسه في أكثر من مكان.
- تتوقع إضافة تنفيذ آخر (شركة شحن أخرى، أو مزوّد دفع، أو واجهة تخزين خلفية).
- تريد اختبار المستدعين مقابل بديل مزيف، أو تشغيل مجموعة اختبارات عقد واحدة مقابل كل تنفيذ.
- سببت وحدات أو أعراف مختلفة بين الأصناف خطأً بالفعل.

## أنماط ذات صلة

- [الشيفرة المكررة](../الشيفرة-المكررة/): صنفان يؤديان المهمة نفسها يكرران عادةً المنطق أيضًا؛ وتوحيد الواجهات الخطوة التي تتيح لك إزالته.
- [المحوّل](../المحوّل/): نمط التصميم لإعطاء صنف قائم الواجهة التي يتوقعها العملاء، حين لا تستطيع تغيير الصنف نفسه.
- [الاستراتيجية](../الاستراتيجية/): ما تصبحه الأصناف الموحدة حين يختار المستدعون واحدًا وقت التشغيل.
- [التبديلات المتكررة](../التبديلات-المتكررة/): العرض في جانب المستدعي لهذه الرائحة.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): حالما تتشارك الأصناف واجهة، يجب على كلٍّ منها احترام عقدها، لا تواقيعها فحسب.
- [الإرث المرفوض](../الإرث-المرفوض/): الإخفاق المعاكس، حيث تتشارك الأصناف واجهة لا تلائمها حقًا.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): أبقِ الواجهة المشتركة صغيرة بقدر ما يحتاج الدور.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (كُتب مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت، «Change Function Declaration». <https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. Adapter وStrategy.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يتضمن «Unify Interfaces with Adapter».
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003.
- Barbara Liskov وJeannette Wing، «A Behavioral Notion of Subtyping»، *ACM Transactions on Programming Languages and Systems*، 16(6)، 1994. <https://doi.org/10.1145/197320.197383>
- TypeScript Handbook، «Type Compatibility». <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
