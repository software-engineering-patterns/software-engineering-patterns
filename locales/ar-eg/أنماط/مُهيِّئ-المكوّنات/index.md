---
title: مُهيِّئ المكوّنات
slug: مُهيِّئ-المكوّنات
category: object-oriented-design
kind: pattern
summary: اسمح لتطبيق بربط تطبيقات المكوّنات وتهيئتها وتعليقها واستئنافها وفك ربطها وقت التشغيل، مدفوعًا بالتهيئة، دون إيقاف التطبيق أو إعادة بنائه.
aliases:
  - مُهيِّئ المكوّنات
  - مُهيِّئ الخدمات
  - Component Configurator
  - Service Configurator
tags:
  - posa
  - dynamic-loading
  - runtime-reconfiguration
  - lifecycle
related:
  - الإضافة
  - معمارية-النواة-المصغرة
  - واجهة-الامتداد
  - مفتاح-الميزة
  - السجل
  - حقن-التبعيات
  - الاستراتيجية
---
# مُهيِّئ المكوّنات

## ملخص

يمنح مُهيِّئ المكوّنات كل قطعة قابلة للاستبدال في التطبيق واجهة دورة حياة موحدة (التهيئة، والإنهاء، والتعليق، والاستئناف، والإبلاغ) ويضع مُهيِّئًا مسؤولًا عن تحميل تلك القطع وبدئها وإيقافها وتفريغها وقت التشغيل وفق سكربت تهيئة. ويستطيع المشغّلون إضافة معالج بروتوكول جديد، أو تبديل محرك تسعير، أو إيقاف تكامل سيئ السلوك مؤقتًا بينما تواصل العملية خدمة الحركة. والنمط يتعلق بدورة حياة المكوّنات العاملة، وهذا ما يميزه عن الأنماط التي لا تختار تطبيقًا إلا مرة واحدة عند بدء التشغيل.

## أسماء أخرى

مُهيِّئ الخدمات (Service Configurator)، وهو الاسم المستخدم في أوراق سابقة لدوغلاس شميت (Douglas Schmidt) وفي إطار `ACE_Service_Config` في طقم أدوات ACE.

## الغرض

السماح للتطبيق بربط تطبيقات مكوّناته وفك ربطها وقت التشغيل دون الحاجة إلى تعديل التطبيق أو إعادة ترجمته أو إعادة ربطه ساكنًا، والسماح بإعادة تهيئة المكوّنات في عمليات مختلفة دون إيقاف العمليات العاملة وإعادة تشغيلها. وهذه إعادة صياغة للغرض المذكور في *Pattern-Oriented Software Architecture, Volume 2* (POSA2).

## المشكلة

تخيّل بوابة إشعارات ترسل تأكيدات الطلبات، وتحديثات الشحن، وإعادة تعيين كلمات المرور لمنصة بيع بالتجزئة. تتحدث إلى مزوّد بريد إلكتروني، ومجمّع SMS (Short Message Service)، وخدمة إشعارات للهواتف. وتعمل البوابة عملية طويلة العمر تحمل آلاف الاتصالات المفتوحة وطابورًا في الذاكرة للرسائل التي تنتظر إعادة المحاولة.

يعلن مجمّع الرسائل القصيرة عن إصدار جديد من واجهته البرمجية، وتريد الأعمال إضافة مجمّع ثانٍ لسوق جديدة. وفي التصميم الحالي، تُستورد القنوات وتُبنى في `main.ts`. وكل تغيير يعني تحرير شيفرة، وبناء، ونشرًا، وإعادة تشغيل. وتُسقط إعادة التشغيل طابور إعادة المحاولة في الذاكرة ما لم يتذكر أحدهم تفريغه أولًا، وفي موسم الذروة يكون لدى فريق العمليات تجميد للتغييرات على أي حال، فتُطلق السوق الجديدة متأخرة أسبوعين.

ثم، في إحدى الأمسيات، تبدأ خدمة الإشعارات بإعادة أخطاء وتسرّب مكتبة عميلها الذاكرة أثناء إعادة المحاولة. يريد فريق العمليات إيقاف قناة الإشعارات وحدها مؤقتًا، تاركًا البريد الإلكتروني والرسائل القصيرة تستمر، واستئنافها حين يتعافى المورّد. ولا توجد طريقة لفعل ذلك سوى نشر بالقناة معلّقة في تعليق.

المشكلة الكامنة أن قرار «أي المكوّنات تعمل في هذه العملية، وبأي حالة» ثابت وقت البناء، بينما الأشخاص الذين يحتاجون إلى تغييره يعملون وقت التشغيل.

## السياق والقوى المؤثرة

- **إعادة تشغيل العمليات طويلة العمر مكلفة.** فهي تحمل اتصالات، وذواكر مؤقتة، وعملًا جاريًا؛ وتكلّف إعادات التشغيل التوافرية وأحيانًا البيانات.
- **أي المكوّنات تعمل، وبأي إعدادات، يتغير بعد النشر.** الأسواق الجديدة، وتغييرات المورّدين، والحوادث، والتجارب كلها تتطلبه.
- **ينبغي أن تُطوَّر المكوّنات وتُشحن باستقلال.** ينبغي ألا تتطلب قناة جديدة إعادة بناء البوابة.
- **يحتاج المشغّلون إلى تحكم دون شيفرة.** ينبغي أن يكفي ملف تهيئة، أو أمر إداري، أو إشارة.
- **المكوّنات تحمل موارد.** يجب أن يهيّئ تحميل أحدها إياه بشكل سليم؛ ويجب أن يحرر تفريغه اتصالاته ومؤقتاته وذاكرته.
- **الإدارة الموحدة تحتاج إلى واجهة موحدة.** لا يستطيع المُهيِّئ معرفة غرائب كل مكوّن.
- **للديناميكية مخاطر.** قد تترك التغييرات وقت التشغيل العملية في حالة لم يختبرها أحد، وقد يُدخل التحميل الديناميكي شيفرة لم تُراجع معًا قط.

## الحل

عرّف واجهة مكوّن بطرق دورة حياة يستطيع المُهيِّئ استدعاءها على أي مكوّن. واحزم كل مكوّن ملموس بحيث يمكن تحميله ديناميكيًا (مكتبة مشتركة، أو وحدة JavaScript، أو حزمة). واحتفظ بالمكوّنات المحمّلة في مستودع. ويقرأ مُهيِّئ المكوّنات توجيهات التهيئة، ويقارنها بما يعمل، ويحمّل المكوّنات ويهيّئها ويعلّقها ويستأنفها وينهيها ويفرغها لتطابق.

المشاركون هم:

- **المكوّن**: الواجهة الموحدة، عادةً `init(args)` و`fini()` و`suspend()` و`resume()` و`info()`.
- **المكوّنات الملموسة**: التطبيقات، كلٌّ منها محزوم للتحميل الديناميكي وغير مدرك لكيفية تحميله.
- **مستودع المكوّنات**: يتتبع المكوّنات المحمّلة وحالتها حتى يمكن إيجادها وإدارتها والإبلاغ عنها.
- **مُهيِّئ المكوّنات**: يفسّر توجيهات التهيئة (حمّل هذه الوحدة بهذه الوسائط، وأزل تلك، وعلّق أخرى) ويقود دورة الحياة عبر المستودع.
- **مصدر التهيئة**: سكربت أو ملف توجيهات، مع مُطلق لإعادة قراءته (إشارة، أو مراقب ملفات، أو نقطة نهاية إدارية).

الآلية الكامنة هي [التحميل الديناميكي](https://en.wikipedia.org/wiki/Dynamic_loading): القدرة على إدخال شيفرة جديدة إلى عملية عاملة، وإزالتها مرة أخرى في الحالة المثلى. ويضيف النمط انضباط دورة الحياة الذي يجعل التحميل الديناميكي آمنًا بما يكفي للاستخدام.

## البنية

```mermaid
classDiagram
    class Component {
        <<interface>>
        +init(args) Promise
        +fini() Promise
        +suspend() Promise
        +resume() Promise
        +info() string
    }
    class EmailChannel
    class SmsChannel
    class PushChannel
    class ComponentRepository {
        +insert(name, component)
        +remove(name)
        +find(name) Component
        +all()
    }
    class ComponentConfigurator {
        +apply(directives) Promise
        +reload() Promise
    }
    Component <|.. EmailChannel
    Component <|.. SmsChannel
    Component <|.. PushChannel
    ComponentConfigurator --> ComponentRepository : manages
    ComponentRepository o--> Component : holds
    ComponentConfigurator ..> Component : loads dynamically and drives lifecycle
```

عند بدء التشغيل ومع كل إشارة إعادة تحميل، يقرأ المُهيِّئ التوجيهات، ويحسب الفرق عن المحتويات الحالية للمستودع، ويطبّقه: يستورد الوحدات الجديدة ويستدعي `init`، ويستدعي `fini` على المزالة، ويستدعي `suspend` أو `resume` حيث لم تتغير إلا الحالة. ويبحث بقية التطبيق عن المكوّنات في المستودع ولا يستوردها مباشرة أبدًا.

## مثال

تعرّف بوابة الإشعارات مكوّن قناة بطرق دورة الحياة الخمس. ويسرد ملف التهيئة القنوات التي تعمل، ومن أي وحدة، وبأي وسائط، وهل كلٌّ منها نشطة.

```typescript
// component.ts
export interface Component {
  init(args: Record<string, string>): Promise<void>;
  fini(): Promise<void>;
  suspend(): Promise<void>;
  resume(): Promise<void>;
  info(): string;
}

export interface NotificationChannel extends Component {
  send(to: string, subject: string, body: string): Promise<void>;
}

export type ComponentState = "active" | "suspended";

export interface Directive {
  name: string;
  module: string;                  // path or package specifier to import
  args: Record<string, string>;
  state: ComponentState;
}
```

المكوّن الملموس وحدة عادية تصديرها الافتراضي مصنع. ويملك موارده ويحرّرها في `fini`:

```typescript
// channels/sms-aggregator.ts
import type { NotificationChannel } from "../component.js";

export default function create(): NotificationChannel {
  let endpoint = "";
  let apiKey = "";
  let paused = false;
  let controller = new AbortController();

  return {
    async init(args) {
      endpoint = args.endpoint ?? "";
      apiKey = args.apiKey ?? "";
      if (!endpoint || !apiKey) throw new Error("sms-aggregator requires endpoint and apiKey");
    },
    async fini() {
      controller.abort(); // cancel in-flight requests
    },
    async suspend() {
      paused = true;
    },
    async resume() {
      paused = false;
      controller = new AbortController();
    },
    info() {
      return `SMS via ${new URL(endpoint).host}${paused ? " (suspended)" : ""}`;
    },
    async send(to, _subject, body) {
      if (paused) throw new Error("sms channel is suspended");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ to, text: body }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`sms send failed: ${response.status}`);
    },
  };
}
```

يدير المستودع والمُهيِّئ أي مكوّن عبر الواجهة. ويحسب المُهيِّئ الفرق بين التهيئة المرغوبة وما يعمل، فتكون إعادة تحميل ملف لم يتغير عملية بلا أثر:

```typescript
// configurator.ts
import { readFile } from "node:fs/promises";
import type { Component, ComponentState, Directive } from "./component.js";

interface Entry { component: Component; directive: Directive; state: ComponentState }

export class ComponentRepository<C extends Component = Component> {
  private readonly entries = new Map<string, Entry>();

  find(name: string): C | undefined {
    const entry = this.entries.get(name);
    return entry?.state === "active" ? (entry.component as C) : undefined;
  }
  get(name: string): Entry | undefined { return this.entries.get(name); }
  set(name: string, entry: Entry): void { this.entries.set(name, entry); }
  delete(name: string): void { this.entries.delete(name); }
  names(): string[] { return [...this.entries.keys()]; }
  report(): string[] { return [...this.entries.values()].map((e) => e.component.info()); }
}

export class ComponentConfigurator {
  constructor(private readonly repository: ComponentRepository, private readonly configPath: string) {}

  async reload(): Promise<void> {
    const directives = JSON.parse(await readFile(this.configPath, "utf8")) as Directive[];
    await this.apply(directives);
  }

  async apply(directives: readonly Directive[]): Promise<void> {
    const wanted = new Map(directives.map((d) => [d.name, d]));

    for (const name of this.repository.names()) {
      const current = this.repository.get(name)!;
      const next = wanted.get(name);
      const changed = !next || next.module !== current.directive.module ||
        JSON.stringify(next.args) !== JSON.stringify(current.directive.args);
      if (changed) {
        await current.component.fini();
        this.repository.delete(name);
      }
    }

    for (const directive of directives) {
      const existing = this.repository.get(directive.name);
      if (!existing) {
        const loaded = (await import(directive.module)) as { default: () => Component };
        const component = loaded.default();
        await component.init(directive.args);
        if (directive.state === "suspended") await component.suspend();
        this.repository.set(directive.name, { component, directive, state: directive.state });
      } else if (existing.state !== directive.state) {
        await (directive.state === "suspended" ? existing.component.suspend() : existing.component.resume());
        this.repository.set(directive.name, { ...existing, directive, state: directive.state });
      }
    }
  }
}
```

التوصيل: تعيد البوابة تحميل تهيئتها عند `SIGHUP`، إشارة Unix التقليدية لـ«أعد قراءة تهيئتك»، وتبحث عن القنوات بالاسم لكل رسالة.

```typescript
// main.ts
import type { NotificationChannel } from "./component.js";
import { ComponentConfigurator, ComponentRepository } from "./configurator.js";

const channels = new ComponentRepository<NotificationChannel>();
const configurator = new ComponentConfigurator(channels, "/etc/notify/components.json");

await configurator.reload();
process.on("SIGHUP", () => {
  configurator.reload()
    .then(() => console.info("reconfigured:", channels.report()))
    .catch((error) => console.error("reconfiguration failed; keeping previous components", error));
});

export async function notify(channelName: string, to: string, subject: string, body: string): Promise<void> {
  const channel = channels.find(channelName);
  if (!channel) throw new Error(`channel ${channelName} is not active`);
  await channel.send(to, subject, body);
}
```

ملف التهيئة بيانات عادية. ولإيقاف إشعارات الهواتف مؤقتًا أثناء حادثة لدى المورّد، يغيّر مشغّل `"state": "active"` إلى `"suspended"` ويرسل `SIGHUP`؛ ولإضافة مجمّع رسائل قصيرة ثانٍ، يضيف مدخلًا يشير إلى وحدة مثبتة حديثًا.

```json
[
  { "name": "email", "module": "./channels/email-provider.js", "args": { "region": "us-east" }, "state": "active" },
  { "name": "sms", "module": "./channels/sms-aggregator.js", "args": { "endpoint": "https://sms.example.com/v2/messages", "apiKey": "from-secret-store" }, "state": "active" },
  { "name": "push", "module": "./channels/push-service.js", "args": {}, "state": "suspended" }
]
```

تحذير صريح: تخزّن بيئات تشغيل JavaScript الوحدات المستوردة مؤقتًا، فيعني «فك الربط» هنا إنهاء المكوّن وإسقاط المراجع إليه. وتحميل نسخة متغيرة من ملف الوحدة نفسه يتطلب عادةً محددًا جديدًا (مثل مسار بإصدار). أما البيئات الأصيلة التي تستخدم `dlclose` أو محمّلات الأصناف في OSGi فتستطيع تفريغ الشيفرة حقًا؛ وأغلب مضيفات JavaScript لا تستطيع.

## متى تستخدمه

- حين يجب أن تغيّر عملية طويلة العمر المكوّنات التي تشغّلها، أو إعداداتها، دون إعادة تشغيل.
- حين يحتاج المشغّلون إلى إيقاف تكاملات منفردة واستئنافها أثناء الحوادث.
- حين تُطوَّر المكوّنات وتُصدَر وتُشحن منفصلة عن التطبيق المضيف.
- حين يُنشر الملف التنفيذي المضيف نفسه بتهيئات مختلفة (مواقع، أو عملاء، أو عتاد مختلف)، وينبغي أن يحمّل كلٌّ منها ما يحتاجه فقط.
- حين تبني إطار خوادم أو منصة توسّعها أطراف ثالثة بخدمات.

## متى لا تستخدمه

- حين يُختار التطبيق مرة واحدة عند بدء التشغيل ولا يتغير أبدًا. فنمط [الإضافة](../الإضافة/) الأبسط (أو [حقن التبعيات](../حقن-التبعيات/) العادي) يكفي.
- حين تجعل منصة نشرك إعادات التشغيل رخيصة وآمنة أصلًا (عمليات نشر متدحرجة خلف موازن حمل، وخدمات عديمة الحالة). فإعادة النشر كثيرًا ما تكون أبسط وأفضل اختبارًا من إعادة التهيئة الحية.
- حين لا تحتاج إلا إلى تشغيل مسارات الشيفرة وإيقافها. فـ[مفتاح الميزة](../مفتاح-الميزة/) يقلب السلوك دون تحميل الشيفرة أو تفريغها.
- حين تحظر قواعد الأمن تحميل شيفرة لم تكن جزءًا من الإصدار المراجع الموقّع.
- حين تتشارك المكوّنات حالة كثيرة بحيث يتطلب إنهاء أحدها بأمان تنسيقها كلها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| غيّر المكوّنات العاملة دون إعادة تشغيل العملية | تضاعف التهيئات وقت التشغيل التركيبات التي يجب أن تختبرها |
| تجعل دورة الحياة الموحدة الإدارة والإبلاغ عامين | يجب أن يطبّق كل مكوّن دورة الحياة بشكل صحيح، بما فيها تنظيف الموارد |
| يمكن تطوير المكوّنات وشحنها باستقلال | يُضعف التحميل الديناميكي فحوص وقت الترجمة ويعقّد تصحيح الأخطاء |
| يكتسب المشغّلون تحكمًا دقيقًا أثناء الحوادث | تفريغ الشيفرة غير موثوق على بعض المنصات (ذواكر الوحدات، والمراجع العالقة) |
| يمكن تفصيل عمليات النشر لكل موقع دون إعادة بناء | قد تكسر تهيئة سيئة عملية سليمة؛ فتحتاج إلى التحقق والتراجع |

التوتر المحوري بين المرونة وقت التشغيل وقابلية التنبؤ. كل إعادة تهيئة تنتج حالة عملية لم يرها أي خط بناء قط. ويؤتي النمط ثماره حين تكون إعادات التشغيل مكلفة حقًا والتغييرات متكررة حقًا؛ وإلا فعمليات النشر غير القابلة للتغيير أسهل في الاستدلال. وإن تبنيته، فتحقق من التهيئة قبل تطبيقها، وطبّق التغييرات ذريًا حيث تستطيع، وسجّل كل انتقال في دورة الحياة.

## ملاحظات التنفيذ

- **تحقق قبل التطبيق.** حلّل التهيئة كلها وتحقق منها أولًا، وحمّل الوحدات الجديدة قبل إنهاء القديمة، حتى لا يتركك خطأ مطبعي بلا قناة رسائل قصيرة إطلاقًا.
- **هدّئ قبل الإنهاء.** المكوّن الجاري إزالته قد يحمل عملًا جاريًا. علّقه، وانتظر تفريغ العمليات الجارية، ثم استدعِ `fini`.
- **سلسل إعادة التهيئة.** قد تتسابق عمليتا إعادة تحميل متداخلتان؛ ضعهما في طابور أو ارفض الثانية.
- **أبقِ `info` مفيدة.** حالة من سطر واحد لكل مكوّن، مكشوفة عبر نقطة نهاية إدارية، هي الطريقة التي يعرف بها المشغّلون ما يعمل فعلًا.
- **ضع إصدارات في مسارات الوحدات.** لأن JavaScript تخزّن الوحدات مؤقتًا، حمّل الإصدارات الجديدة من مسارات بإصدارات وعامل القديمة مهملات بمجرد عدم الإشارة إليها.
- **قرّر هل يجوز للمكوّنات الاعتماد على بعضها.** إن فعلت، فيجب أن يرتب المُهيِّئ التهيئة والإنهاء؛ ويناقش POSA2 هذا جزءًا صعبًا من النمط.
- **اختبر دورة الحياة، لا السلوك فقط.** لكل مكوّن، اختبر `init` بوسائط سيئة، و`suspend` أثناء إرسال، و`fini` يتبعها جمع المهملات.

## استخدامات معروفة

- إطار Service Configurator في ACE (`ACE_Service_Config`)، الذي يقرأ ملفات `svc.conf` بتوجيهات `dynamic` و`remove` و`suspend` و`resume`؛ ويبني POSA2 النمط عليه.
- إطار OSGi، حيث تمر الحزم عبر التثبيت، والبدء، والإيقاف، والتحديث، وإلغاء التثبيت وقت التشغيل.
- وحدات نواة Linux القابلة للتحميل، التي تُحمَّل وتُزال بـ`modprobe` و`rmmod` بينما تعمل النواة.
- التحكم في خدمات Windows، حيث يبدأ مدير التحكم في الخدمات الخدمات ويوقفها ويعلّقها ويستأنفها عبر واجهة تحكم موحدة؛ ويستشهد بها POSA2 استخدامًا معروفًا.
- الخادم الفائق `inetd` في Unix، الذي يقرأ تهيئته عند `SIGHUP` ويبدأ الخدمات عند الطلب.

## أنماط ذات صلة

- [الإضافة](../الإضافة/): تختار تطبيقًا من التهيئة، عادةً مرة واحدة عند بدء التشغيل؛ ويضيف مُهيِّئ المكوّنات التحكم في دورة الحياة وقت التشغيل.
- [معمارية النواة المصغرة](../معمارية-النواة-المصغرة/): نواة دنيا توسّعها خوادم داخلية وخارجية؛ ومُهيِّئ المكوّنات طريقة طبيعية لإدارة تلك الخوادم.
- [واجهة الامتداد](../واجهة-الامتداد/): تتيح لمكوّن محمّل كشف عدة واجهات، فيكتشف العملاء ما يقدّمه مكوّن مهيأ حديثًا.
- [مفتاح الميزة](../مفتاح-الميزة/): يبدّل السلوك وقت التشغيل دون تحميل شيفرة؛ وكثيرًا ما يكون بديلًا أخف.
- [السجل](../السجل/): مستودع المكوّنات سجل للمكوّنات العاملة.
- [حقن التبعيات](../حقن-التبعيات/): يوصل التطبيقات عند بدء التشغيل؛ ويعيد مُهيِّئ المكوّنات توصيلها أثناء العمل.
- [الاستراتيجية](../الاستراتيجية/): كثيرًا ما يؤدي المكوّن المهيأ دور الاستراتيجية للشيفرة التي تستخدمه.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. الوصف القانوني لمُهيِّئ المكوّنات. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt وStephen D. Huston، *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*، Addison-Wesley، 2003. يتناول إطار Service Configurator في ACE بعمق.
- The ADAPTIVE Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. لنمط الإضافة الأبسط عند بدء التشغيل. <https://martinfowler.com/eaaCatalog/plugin.html>
- ويكيبيديا، «Dynamic loading». <https://en.wikipedia.org/wiki/Dynamic_loading>
- ويكيبيديا، «OSGi». <https://en.wikipedia.org/wiki/OSGi>
- ويكيبيديا، «Loadable kernel module». <https://en.wikipedia.org/wiki/Loadable_kernel_module>
