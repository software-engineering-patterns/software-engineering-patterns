---
title: معمارية النواة المصغرة
slug: معمارية-النواة-المصغرة
category: architecture
kind: pattern
summary: أبقِ نواة صغيرة مستقرة لا توفّر إلا الآليات الأساسية، وقدّم الميزات وحدات إضافية تكتشفها النواة وتحمّلها وتستدعيها عبر عقد ثابت.
aliases:
  - معمارية النواة المصغرة
  - النواة المصغرة
  - معمارية الإضافات
  - Microkernel Architecture
  - Microkernel
  - Plug-in architecture
tags:
  - posa
  - extensibility
  - plug-ins
  - modularity
related:
  - الإضافة
  - مُهيِّئ-المكوّنات
  - واجهة-الامتداد
  - الانعكاس
  - المعمارية-الطبقية
  - مبدأ-المفتوح-المغلق
  - محرك-القواعد
  - السمسار
---
# معمارية النواة المصغرة

## ملخص

تقسم معمارية النواة المصغرة النظام إلى نواة دنيا ومجموعة من الوحدات الإضافية. توفّر النواة الآليات القليلة التي تحتاجها كل ميزة (التسجيل، ودورة الحياة، والاتصال، والخدمات المشتركة) ولا شيء غيرها؛ وتوفّر الإضافات الميزات الفعلية وتتحدث إلى النواة عبر عقد منشور مرقّم الإصدار. وتوسّع النظام أو تخصصه بإضافة الإضافات، أو إزالتها، أو تبديلها، لا بتحرير النواة.

## أسماء أخرى

النواة المصغرة، ومعمارية الإضافات. يستخدم مارك ريتشاردز ونيل فورد «معمارية النواة المصغرة» للأسلوب على مستوى التطبيقات؛ ويأتي الاسم من أنظمة التشغيل، حيث تُبقي [النواة المصغرة](https://en.wikipedia.org/wiki/Microkernel) الجدولة، والذاكرة، والمراسلة فقط في النواة وتشغّل برامج التشغيل وأنظمة الملفات خوادم منفصلة.

## الغرض

جعل النظام قابلًا للتكيف مع المتطلبات المتغيرة ومع متغيرات نشر كثيرة بفصل نواة وظيفية دنيا عن الوظائف الموسعة والأجزاء الخاصة بالعملاء، حتى يتطور كلٌّ منها وفق جدوله.

## المشكلة

تصوّر خدمة تنفيذ طلبات لبائع تجزئة يشحن عبر عدة ناقلين. دعم الإصدار الأول ناقلًا واحدًا، باستدعاءات واجهته البرمجية مكتوبة مباشرة في تدفق الدفع. ثم جاء ناقل ثانٍ، ثم ساعٍ إقليمي للتوصيل في اليوم نفسه في مدينتين، ثم وكيل شحن للبضائع الضخمة. وأضاف كل تكامل فرعه في دالة تسعير الشحن، وصيغة ملصقاته، ومعالجة أخطائه، ومفاتيح تهيئته.

الآن منطق الشحن الأساسي (اختر أرخص خيار مؤهل، واحجزه، واحفظ رقم التتبع) مدفون بين أربعة تكاملات ناقلين. وإصلاح خلل للساعي الإقليمي يتطلب إصدار الخدمة كاملة. والشريك الذي يريد تكامل ناقله الخاص مضطر إلى تفريع قاعدة الشيفرة. واختبارات قاعدة أرخص خيار تشغّل محاكيات لكل ناقل لأنها كلها موصولة في دالة واحدة.

ما يتغير كثيرًا (الناقلون) وما نادرًا ما يتغير (قواعد اختيار الشحنة وحجزها) يعيشان في الشيفرة نفسها. ويحتاج النظام إلى حد فاصل تُركَّب فيه الناقلات الجديدة.

## السياق والقوى المؤثرة

- **الميزات تتفاوت عبر العملاء، أو الأسواق، أو عمليات النشر.** منتج أساسي واحد يُباع أو يُنشر بتهيئات كثيرة.
- **يجب أن تبقى النواة مستقرة.** تأتي الإضافات وتذهب؛ وينبغي ألا يتغير العقد الذي تعتمد عليه.
- **قد تكتب أطراف ثالثة امتدادات.** لا تستطيع مراجعة شيفرتها أو إعادة ترجمتها مع شيفرتك.
- **يجب احتواء الإخفاقات.** ينبغي ألا تُسقط إضافة معطلة النظام كله.
- **النواة الصغيرة جدًا تدفع التعقيد إلى الخارج.** إن قدّمت النواة القليل جدًا، تعيد كل إضافة تطبيق التسجيل، والتهيئة، وإعادات المحاولة.
- **النواة الكبيرة جدًا تُفشل الغرض.** كل ميزة تُضاف إلى النواة تجعلها أصعب تغييرًا وأصعب إصدارًا.

## الحل

افصل النظام إلى نواة وإضافات، واجعل الحد بينهما عقدًا صريحًا.

يصف POSA1 نكهة أنظمة التشغيل بخمسة مشاركين:

- **النواة المصغرة**: توفّر الآليات الأساسية مثل الاتصال، ومعالجة الموارد، وإدارة الإضافات.
- **الخوادم الداخلية**: توسّع النواة المصغرة بوظائف تعتمد على المنصة، مثل برامج تشغيل الأجهزة. ولا تستدعيها إلا النواة المصغرة.
- **الخوادم الخارجية**: تستخدم النواة المصغرة لتطبيق عرض معين للنظام، يُسمّى أحيانًا شخصية. ويمكن لخوادم خارجية مختلفة تقديم واجهات برمجية مختلفة فوق النواة نفسها.
- **المحوّلات**: تخفي الخوادم الخارجية عن العملاء، فيرى العملاء واجهة مستقرة واحدة.
- **العملاء**: التطبيقات التي تستخدم الخدمات عبر المحوّلات.

تبسّط الأنظمة على مستوى التطبيقات هذا عادةً إلى الدورين اللذين يصفهما ريتشاردز وفورد:

- **النظام الأساسي**: المنطق الأدنى اللازم لتشغيل النظام، مع سجل إضافات والعقد الذي تطبقه الإضافات.
- **الوحدات الإضافية**: مكوّنات مستقلة تطبّق العقد، وتحتوي معالجة متخصصة، ومن الأفضل ألا يعتمد بعضها على بعض.

العقد قلب التصميم. يحدد ما يجب أن توفّره الإضافة، وما الخدمات التي تقدّمها النواة في المقابل، وكيف يُتفاوض على الإصدارات. وتُكتشف الإضافات عبر سجل: ملف تهيئة، أو مسح دليل، أو بيان حزمة، أو تسجيل صريح عند البدء.

## البنية

```mermaid
flowchart LR
    Client[Checkout service] --> Core
    subgraph Core["Core system (fulfillment kernel)"]
        Registry[Plug-in registry]
        Contract[[Carrier contract v2]]
        Services[Core services: config, logging]
    end
    Registry --> P1[Parcel carrier plug-in]
    Registry --> P2[Same-day courier plug-in]
    Registry --> P3[Freight plug-in]
    P1 -. implements .-> Contract
    P2 -. implements .-> Contract
    P3 -. implements .-> Contract
    P1 -. uses .-> Services
```

لا يستدعي العميل أبدًا إلا النواة. عند البدء، تحمّل النواة بيانات الإضافات، وتتحقق من أن كلًّا منها يستهدف إصدار عقد تدعمه، وتفعّلها بمقبض إلى خدمات النواة، وتسجّلها في السجل. وحين يطلب العميل عروض أسعار الشحن، توزّع النواة الطلب على كل إضافة تستطيع معالجة الشحنة، وتعزل أي إضافة تفشل أو تنتهي مهلتها، وتطبّق القاعدة الأساسية (أرخص عرض مؤهل) على النتائج.

## مثال

تعرّف النواة العقد والخدمات التي تقدّمها. وتستقبل الإضافات تلك الخدمات عند التفعيل، فلا تستورد أبدًا دواخل النواة.

```typescript
// contract.ts: the only module plug-ins may import.
export const CARRIER_API_VERSION = 2;

export interface Shipment {
  orderId: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
  declaredValueCents: number;
}

export interface Quote {
  carrierId: string;
  serviceLevel: "standard" | "express" | "same-day" | "freight";
  priceCents: number;
  estimatedDays: number;
}

export interface CoreServices {
  config(key: string): string | undefined;
  log(level: "info" | "warn" | "error", message: string, fields?: Record<string, unknown>): void;
}

export interface CarrierPlugin {
  readonly carrierId: string;
  supports(shipment: Shipment): boolean;
  quote(shipment: Shipment, signal: AbortSignal): Promise<Quote[]>;
  book(shipment: Shipment, quote: Quote): Promise<{ trackingNumber: string }>;
}

export interface PluginManifest {
  name: string;
  apiVersion: number;
  activate(services: CoreServices): CarrierPlugin | Promise<CarrierPlugin>;
}
```

```typescript
// kernel.ts: the core system.
import { CARRIER_API_VERSION, type CarrierPlugin, type CoreServices, type PluginManifest, type Quote, type Shipment } from "./contract.js";

export class FulfillmentKernel {
  private readonly plugins = new Map<string, CarrierPlugin>();

  constructor(private readonly services: CoreServices, private readonly quoteTimeoutMs = 1_500) {}

  async register(manifest: PluginManifest): Promise<void> {
    if (manifest.apiVersion !== CARRIER_API_VERSION) {
      this.services.log("warn", "plug-in skipped: incompatible contract", { name: manifest.name, apiVersion: manifest.apiVersion });
      return;
    }
    const plugin = await manifest.activate(this.services);
    if (this.plugins.has(plugin.carrierId)) throw new Error(`Duplicate carrier id: ${plugin.carrierId}`);
    this.plugins.set(plugin.carrierId, plugin);
    this.services.log("info", "plug-in registered", { name: manifest.name, carrierId: plugin.carrierId });
  }

  async quotes(shipment: Shipment): Promise<Quote[]> {
    const eligible = [...this.plugins.values()].filter((p) => p.supports(shipment));
    const results = await Promise.allSettled(
      eligible.map((p) => p.quote(shipment, AbortSignal.timeout(this.quoteTimeoutMs))),
    );
    return results.flatMap((result, i) => {
      if (result.status === "fulfilled") return result.value;
      // One misbehaving plug-in must not break checkout.
      this.services.log("error", "quote failed", { carrierId: eligible[i]!.carrierId, reason: String(result.reason) });
      return [];
    });
  }

  async shipCheapest(shipment: Shipment): Promise<{ quote: Quote; trackingNumber: string }> {
    const [best] = (await this.quotes(shipment)).sort((a, b) => a.priceCents - b.priceCents);
    if (!best) throw new Error(`No carrier can ship order ${shipment.orderId}`);
    const { trackingNumber } = await this.plugins.get(best.carrierId)!.book(shipment, best);
    return { quote: best, trackingNumber };
  }
}
```

الإضافة وحدة منفصلة، وربما حزمة منفصلة، تصدّر بيانًا:

```typescript
// plugins/same-day-courier.ts
import { CARRIER_API_VERSION, type PluginManifest } from "../contract.js";

const SERVED_PREFIXES = ["941", "100"]; // San Francisco and Manhattan ZIP prefixes

export const manifest: PluginManifest = {
  name: "same-day-courier",
  apiVersion: CARRIER_API_VERSION,
  activate(services) {
    const baseUrl = services.config("SAME_DAY_COURIER_URL") ?? "https://api.courier.example.com";
    return {
      carrierId: "same-day-courier",
      supports: (s) => s.destinationCountry === "US" && SERVED_PREFIXES.some((p) => s.destinationPostalCode.startsWith(p)) && s.weightGrams <= 10_000,
      async quote(s, signal) {
        const res = await fetch(`${baseUrl}/v1/rates?zip=${s.destinationPostalCode}&grams=${s.weightGrams}`, { signal });
        if (!res.ok) throw new Error(`courier rates returned ${res.status}`);
        const { cents } = (await res.json()) as { cents: number };
        return [{ carrierId: "same-day-courier", serviceLevel: "same-day", priceCents: cents, estimatedDays: 0 }];
      },
      async book(s) {
        const res = await fetch(`${baseUrl}/v1/bookings`, { method: "POST", body: JSON.stringify({ orderId: s.orderId }) });
        if (!res.ok) throw new Error(`courier booking returned ${res.status}`);
        return (await res.json()) as { trackingNumber: string };
      },
    };
  },
};
```

عند البدء، يقرأ المضيف قائمة الإضافات المفعّلة من التهيئة ويحمّلها ديناميكيًا:

```typescript
import { FulfillmentKernel } from "./kernel.js";
import type { PluginManifest } from "./contract.js";

const services = {
  config: (key: string) => process.env[key],
  log: (level: string, message: string, fields?: Record<string, unknown>) => console.log(JSON.stringify({ level, message, ...fields })),
};

const kernel = new FulfillmentKernel(services);
const enabled = (process.env.CARRIER_PLUGINS ?? "parcel-carrier,same-day-courier").split(",");

for (const name of enabled) {
  const { manifest } = (await import(`./plugins/${name}.js`)) as { manifest: PluginManifest };
  await kernel.register(manifest);
}

const result = await kernel.shipCheapest({
  orderId: "ord_7781", destinationPostalCode: "94107", destinationCountry: "US", weightGrams: 1_200, declaredValueCents: 4_900,
});
console.log(`Booked ${result.quote.carrierId}, tracking ${result.trackingNumber}`);
```

(يعمل المضيف هنا على Node.js، الذي يوفّر `process.env`.) الناقل الجديد ملف جديد وتغيير تهيئة واحد. وتُختبر قاعدة أرخص عرض في النواة مرة واحدة، مقابل إضافات زائفة.

## متى تستخدمه

- حين يُنشر منتج بمتغيرات كثيرة (لكل عميل، أو لكل بلد، أو لكل إصدار) تختلف في مجالات محددة جيدًا.
- حين تحتاج أطراف ثالثة، أو فرق أخرى، إلى توسيع المنتج دون الوصول إلى مصدره.
- حين يمكن وصف الأجزاء المتغيرة بعقد مستقر: «ناقل»، أو «صيغة ملفات»، أو «مجموعة قواعد ضريبية»، أو «خادم لغة».
- حين تريد شحن الامتدادات وإصدارها باستقلال عن النواة.
- التطبيقات الشبيهة بالمنتجات مثل بيئات التطوير المتكاملة، والمتصفحات، وأدوات التصميم، ومحركات سير العمل، حيث القابلية للتوسيع ميزة يدفع المستخدمون ثمنها.

## متى لا تستخدمه

- حين يكون للنظام نشر واحد وفريق واحد، وستُشحن «الإضافات» معًا دائمًا. فالوحدات والواجهات العادية تمنحك الحدود الفاصلة نفسها بآليات أقل.
- حين لا تستطيع بعد أن تقول ما نقاط التوسيع. فالعقد المصمم مبكرًا جدًا يجمّد التجريد الخاطئ.
- حين تحتاج الإضافات إلى وصول عميق وثرثار إلى بيانات بعضها. فذلك يحوّل السجل إلى محور تبعيات والعقد إلى عقد مسرّب.
- حين تحتاج إلى توسيع كل جزء أو نشره باستقلال عبر الآلات. فذلك شأن [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/)؛ والنواة المصغرة عادةً وحدة نشر واحدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصل الميزات الجديدة إضافات دون لمس النواة | تصميم العقد صعب، وتغييره يكسر كل إضافة |
| المتغيرات الخاصة بالعملاء تهيئة، لا تفريعات | يضيف التحميل الديناميكي وفحوص الإصدار تعقيدًا عند البدء |
| يمكن تطوير الإضافات، واختبارها، وإصدارها باستقلال | تتشارك الإضافات عادةً عملية، فالعزل محدود دون بيئة معزولة |
| النواة الصغيرة أسهل فهمًا، وتأمينًا، وإبقاءً مستقرة | الميزات العابرة للإضافات (إضافة تحتاج إلى أخرى) محرجة |
| يمكن احتواء الإخفاقات لكل إضافة | قد يعاني الأداء من عدم المباشرة والتوزيع عبر النواة |

التوتر المحوري حجم النواة. فكل خدمة تضيفها إلى النواة توفّر جهد كتّاب الإضافات وتجعل النواة أصعب إبقاءً مستقرة. وكل خدمة تتركها تُبقي النواة صغيرة وتدفع التكرار إلى الإضافات. والقاعدة الجيدة ألا تضع قدرة في النواة إلا حين تحتاجها أغلب الإضافات ويُستبعد تغيرها، وأن ترقّم إصدار العقد صراحةً من الإصدار الأول.

## ملاحظات التنفيذ

- **رقّم إصدار العقد.** ضع إصدار واجهة برمجية في كل بيان وارفض حالات عدم التطابق أو كيّفها. وادعم إصدارًا سابقًا واحدًا على الأقل أثناء الترحيلات.
- **مرّر الخدمات إلى الداخل، ولا تدع الإضافات تستورد النواة.** تسليم كائن `CoreServices` إلى `activate` يُبقي التبعية موجهة نحو العقد فقط، وهذا [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/) على مستوى النظام.
- **احتوِ الإخفاقات.** استخدم المهل و`Promise.allSettled` كما في المثال. وللإضافات غير الموثوقة، شغّلها في عملية منفصلة، أو عامل، أو بيئة معزولة وتحدّث عبر الرسائل.
- **أبقِ الإضافات مستقلة.** إن كان يجب أن تتعاون إضافتان، وجّه التعاون عبر عقد تعرّفه النواة.
- **دورة الحياة مهمة.** تحتاج أنظمة كثيرة إلى `activate` و`deactivate`، وأحيانًا إعادة التحميل الساخن؛ انظر [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/) لذلك الجزء الديناميكي.
- **ميّزها عن الإضافة (PoEAA).** يتعلق نمط [الإضافة](../الإضافة/) عند مارتن فاولر باختيار تطبيق واحد لواجهة بالتهيئة وقت الربط. أما النواة المصغرة فبنية على مستوى النظام كله حول نواة وامتدادات كثيرة.

## استخدامات معروفة

- تُبقي أنظمة تشغيل مثل Mach وQNX وعائلة L4 نواة دنيا وتشغّل برامج التشغيل والخدمات في فضاء المستخدم.
- بيئة التطوير Eclipse مبنية على بيئة تشغيل OSGi، حيث كل ميزة تقريبًا، بما فيها أدوات Java، حزمة إضافية.
- يُبقي Visual Studio Code نواة محرر مدمجة ويقدّم دعم اللغات والأدوات عبر امتدادات تعمل في عملية مضيف امتدادات منفصلة.
- تكشف متصفحات الويب واجهات امتدادات تتيح لأطراف ثالثة إضافة سلوك دون تعديل المتصفح.
- أدوات البناء مثل webpack وESLint منظمة حول محرك أساسي مع إضافات وقواعد.

## أنماط ذات صلة

- [الإضافة](../الإضافة/): النمط الأصغر على مستوى الكائنات لاختيار تطبيق بالتهيئة؛ والنواة المصغرة تستخدم إضافات كثيرة.
- [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/): يضيف تحميل المكوّنات، وتفريغها، وإعادة تهيئتها وقت التشغيل.
- [واجهة الامتداد](../واجهة-الامتداد/): يتيح لمكوّن واحد كشف عدة واجهات مرقّمة الإصدار، ما يساعد على تطوير عقد الإضافات.
- [الانعكاس](../الانعكاس/): نمط POSA1 الآخر للأنظمة القابلة للتكيف، الذي يغيّر السلوك عبر الكائنات الفوقية بدلًا من الإضافات.
- [المعمارية الطبقية](../المعمارية-الطبقية/): تُستخدم كثيرًا داخل النواة، وهي نقيض في كيفية معالجة التنوع.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): المبدأ الذي تطبقه النواة المصغرة على مستوى نظام كامل.
- [محرك القواعد](../محرك-القواعد/): نواة متخصصة تؤدي فيها قواعد العمل دور الإضافات.
- [السمسار](../السمسار/): نمط POSA1 للاتصال الموزع، ويُجمع أحيانًا مع النواة المصغرة حين تعمل الإضافات خارج العملية.

## المراجع وقراءات إضافية

- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. يظهر نمط Microkernel تحت الأنظمة القابلة للتكيف. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Mark Richards وNeal Ford، *Fundamentals of Software Architecture: An Engineering Approach*، O'Reilly، 2020. يتضمن فصلًا عن أسلوب معمارية النواة المصغرة. <https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Mark Richards، *Software Architecture Patterns*، O'Reilly، 2015. تقرير قصير عرّف كثيرًا من مطوري التطبيقات بأسلوب النواة المصغرة.
- Jochen Liedtke، «On µ-Kernel Construction»، *Proceedings of the 15th ACM Symposium on Operating Systems Principles*، 1995.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. نمط Plugin.
- Visual Studio Code، توثيق «Extension API». <https://code.visualstudio.com/api>
- مجموعة عمل OSGi، مواصفات OSGi. <https://www.osgi.org/>
- ويكيبيديا، «Microkernel». <https://en.wikipedia.org/wiki/Microkernel>
- ويكيبيديا، «Plug-in (computing)». <https://en.wikipedia.org/wiki/Plug-in_(computing)>
