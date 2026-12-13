---
title: طبقة مكافحة الفساد
slug: طبقة-مكافحة-الفساد
category: microservices
kind: pattern
summary: ضع طبقة ترجمة بين نموذجك ونظام أجنبي أو قديم، حتى تتوقف مفاهيم النظام الآخر، ورموزه، وغرائبه عند الحد بدلًا من التسرب إلى تصميمك.
aliases:
  - طبقة مكافحة الفساد
  - طبقة مضادة للفساد
  - Anti-Corruption Layer
  - ACL
  - Anticorruption Layer
tags:
  - domain-driven-design
  - integration
  - legacy-modernization
  - microservices
  - bounded-context
related:
  - السياق-المحدود
  - خريطة-السياقات
  - الممتثل
  - خدمة-المضيف-المفتوح
  - اللغة-المنشورة
  - المحوّل
  - الواجهة
  - تطبيق-شجرة-التين-الخانقة
---
# طبقة مكافحة الفساد

## ملخص

طبقة مكافحة الفساد (ACL) مكوّن حدودي يترجم بين نموذجك ونموذج نظام آخر يجب أن تتكامل معه، عادةً تطبيق قديم أو منصة طرف ثالث. تتحدث شيفرتك إلى الطبقة بمصطلحاتك؛ وتتحدث الطبقة إلى النظام الآخر بمصطلحاته وتحوّل في الاتجاهين. وحين يتغير النظام الآخر أو يُستبدل، يُحتوى الضرر في مكان واحد.

## أسماء أخرى

ACL. ويكتبها كتاب Eric Evans *Domain-Driven Design* «Anticorruption Layer». ولا تخلط الاختصار بقوائم التحكم في الوصول (access control lists).

## الغرض

عزل [السياق المحدود](../السياق-المحدود/) عن نموذج نظام يعتمد عليه، حتى تستطيع تصميم نموذجك بنظافة حتى حين يكون نموذج النظام الآخر غير مريح، أو قديمًا، أو خارج سيطرتك.

## المشكلة

تبني خدمة تنفيذ طلبات جديدة تتتبع الشحنات للعملاء. ولا تزال طلبات الشركة وعمليات مستودعاتها تعمل على نظام [تخطيط موارد المؤسسة](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) عمره عشرون عامًا، وللعامين القادمين يجب أن تقرأ خدمة التنفيذ حالة الشحن منه.

تُرجع الواجهة البرمجية للتكامل في ERP سجلات مثل هذا:

```json
{ "ORDNO": "0000481516", "STAT": "03", "WHSE": "W2", "SHPDT": "00000000",
  "CARR": "UPSG", "TRKNO": "", "LINES": [{ "ITMNO": "TOOL-0042", "QTY": "0005", "UOM": "EA" }] }
```

الحالة `"03"` تعني «مُلتقط»، ما لم يكن المستودع `W9`، حيث تعني «أُعيد إلى المخزون» لأسباب تاريخية. وتاريخ شحن `"00000000"` يعني «لم يُشحن». والكميات سلاسل مبطّنة بالأصفار. ورموز الناقلين اختصار من أربعة أحرف من جدول يصونه فريق ERP في جدول بيانات.

أسرع طريقة للتكامل استخدام هذه السجلات مباشرة: تمرير `STAT` في كل مكان، ومقارنته بـ`"03"` في شيفرة إشعارات العملاء، وتحليل `SHPDT` في صفحة التتبع، والبحث عن الناقلين في ثلاثة أماكن مختلفة. وخلال عام، تمتلئ الخدمة الجديدة برموز ERP. يتحدث خبراء نطاقك عن «الشحنات قيد النقل»، لكن الشيفرة تتحدث عن «STAT 04 مع SHPDT غير صفري». وقد صارت الخدمة الجديدة بهدوء امتدادًا للقديمة. وحين يُستبدل ERP أخيرًا، يجب أن يتغير كل واحد من تلك الأماكن، ولا أحد يتذكر لماذا `W9` خاص.

## السياق والقوى المؤثرة

- **لا تستطيع تغيير النظام الآخر.** يخص فريقًا آخر، أو مورّدًا، أو الماضي.
- **لا تزال تحتاج بياناته وسلوكه.** التكامل ليس اختياريًا.
- **ينبغي أن يعكس نموذجك نطاقك.** لخدمة التنفيذ [اللغة المشتركة](../اللغة-المشتركة/) خاصة بها، والشيفرة التي تعكس لغة ERP تآكلها.
- **سيتغير النظام الآخر أو يختفي.** تهدف جهود التحديث عادةً إلى إيقاف النظام القديم، فينبغي أن يكون التكامل سهل القطع.
- **الترجمة تكلف جهدًا وتأخيرًا.** طبقة من شيفرة الربط شيفرة أكثر للكتابة، والاختبار، والتشغيل.
- **الدلالات دقيقة.** ليس أصعب جزء إعادة تسمية الحقول، بل التوفيق بين معانٍ مختلفة (ما الذي يُعد «مشحونًا»، وأي مستودع يملك إرجاعًا).

## الحل

أنشئ طبقة تخص سياقك المحدود وتقع بينه وبين النظام الخارجي. داخل سياقك، يُعبَّر عن كل شيء بنموذجك. ومهمة الطبقة توفير واجهات نموذجك، منفذة باستدعاء النظام الخارجي والترجمة.

يصف Evans الطبقة بأنها تُبنى عادةً من ثلاثة أنواع من القطع، تنطبق على المشاركين:

- **الواجهة الموجهة للنطاق (المنفذ)**: واجهة معرّفة بمصطلحات نموذجك، مثل `ShipmentTracking`. ولا تعتمد شيفرة تطبيقك إلا عليها.
- **الواجهة المبسطة**: عميل مبسط للنظام الخارجي يخفي بروتوكوله، ومصادقته، وترقيمه، وصيغ أخطائه. ولا يزال يتحدث النموذج الخارجي. انظر [الواجهة](../الواجهة/).
- **المترجم**: دوال نقية تحوّل السجلات والرموز الخارجية إلى كائنات نطاقك، وأوامرك إلى طلبات خارجية. وهنا تعيش القرارات الدلالية.
- **المهايئ**: الفئة التي تنفذ منفذك بجمع الواجهة المبسطة والمترجم. انظر [المحوّل](../المحوّل/).
- **النظام الخارجي**: النظام القديم أو نظام الطرف الثالث، دون تغيير.

يمكن أن تعمل الطبقة داخل خدمتك، وهي الحالة الشائعة لمستهلك واحد، أو خدمةً منفصلة حين تحتاج عدة خدمات جديدة الترجمة نفسها. ويصف Azure Architecture Center من Microsoft الخيارين ويشير إلى أن الخدمة المنفصلة تضيف قفزة شبكة وشيئًا آخر للتوسيع والتشغيل.

طبقة مكافحة الفساد إحدى العلاقات على [خريطة السياقات](../خريطة-السياقات/)، وأسهل فهمها بالمقابلة. يستسلم فريق لاحق [الممتثل](../الممتثل/) ويعتمد النموذج الأعلى كما هو: رخيص، ومقبول حين يكون النموذج الأعلى جيدًا. و[خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) مع [اللغة المنشورة](../اللغة-المنشورة/) هي الجانب الأعلى يجعل نفسه سهل الاستهلاك. وطبقة مكافحة الفساد هي الخيار الدفاعي للفريق اللاحق حين يكون النموذج الأعلى ملائمًا بشكل رديء ولن يتغير الأعلى. وهي أيضًا أكثر من [المحوّل](../المحوّل/): يحوّل المهايئ واجهة إلى أخرى، بينما تحوّل طبقة مكافحة الفساد نموذجًا إلى آخر، كثيرًا عبر واجهات كثيرة وبقرارات دلالية حقيقية. وهي أكثر من [القارئ المتسامح](../القارئ-المتسامح/)، الذي لا يفعل إلا جعل التحليل مرنًا أمام التغيير؛ فطبقة مكافحة الفساد تغيّر ما تعنيه البيانات بمصطلحاتك.

## البنية

```mermaid
flowchart LR
    subgraph Fulfillment context
        APP[Notification and tracking code] --> PORT[ShipmentTracking port]
        subgraph Anti-corruption layer
            AD[ErpShipmentTracking adapter] --> TR[ErpShipmentTranslator]
            AD --> FA[ErpClient facade]
        end
        PORT -.implemented by.-> AD
    end
    FA -->|ERP records and codes| ERP[(Legacy ERP)]
```

تستدعي شيفرة التطبيق المنفذ `ShipmentTracking` وتتلقى كائنات `Shipment` بحالات مثل `"in-transit"`. ويجلب المهايئ السجلات الخام عبر الواجهة المبسطة ويسلّمها إلى المترجم. وكل رمز ERP، وسلسلة مبطّنة، واستثناء مستودع يُعالج داخل الحد المتقطع. ولا شيء على يسار الطبقة يستورد نوع ERP.

## مثال

نموذج سياق التنفيذ نفسه صغير ومعبّر عنه بلغته:

```typescript
// fulfillment/domain/shipment.ts
export type ShipmentStatus = "awaiting-pick" | "picked" | "in-transit" | "returned" | "canceled" | "on-hold";

export interface Shipment {
  orderId: string;
  status: ShipmentStatus;
  shippedOn: Date | null;
  carrier: { name: string; trackingUrl: string | null } | null;
  items: Array<{ sku: string; quantity: number }>;
}

export interface ShipmentTracking {
  forOrder(orderId: string): Promise<Shipment | null>;
  requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void>;
}
```

تعرف الواجهة المبسطة بروتوكول ERP لكنها لا تحاول تفسير بياناته:

```typescript
// fulfillment/erp-acl/erp-client.ts
export interface ErpOrderRecord {
  ORDNO: string;
  STAT: string;
  WHSE: string;
  SHPDT: string;
  CARR: string;
  TRKNO: string;
  LINES: Array<{ ITMNO: string; QTY: string; UOM: string }>;
}

export class ErpClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async getOrder(erpOrderNumber: string): Promise<ErpOrderRecord | null> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}`, {
      headers: { "x-api-key": this.apiKey },
      signal: AbortSignal.timeout(3_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`ERP returned ${response.status}`);
    return (await response.json()) as ErpOrderRecord;
  }

  async submitHold(erpOrderNumber: string, holdCode: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}/hold`, {
      method: "POST",
      headers: { "x-api-key": this.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ HOLDCD: holdCode }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`ERP hold failed with ${response.status}`);
  }
}
```

يحمل المترجم كل قرار دلالي بشأن ERP، في دوال نقية سهلة الاختبار:

```typescript
// fulfillment/erp-acl/erp-shipment-translator.ts
import type { Shipment, ShipmentStatus } from "../domain/shipment.js";
import type { ErpOrderRecord } from "./erp-client.js";

const CARRIERS: Record<string, { name: string; tracking: (n: string) => string }> = {
  UPSG: { name: "UPS Ground", tracking: (n) => `https://www.ups.com/track?tracknum=${n}` },
  FDXE: { name: "FedEx Express", tracking: (n) => `https://www.fedex.com/fedextrack/?trknbr=${n}` },
  LTL1: { name: "Regional freight", tracking: () => "" },
};

export class UntranslatableRecordError extends Error {}

export const erpOrderNumber = (orderId: string): string => orderId.replace(/^ORD-/, "").padStart(10, "0");
export const orderIdFromErp = (ordno: string): string => `ORD-${ordno.replace(/^0+/, "")}`;

function status(record: ErpOrderRecord): ShipmentStatus {
  // W9 is the returns warehouse; there, "03" historically means back in stock.
  if (record.WHSE === "W9" && record.STAT === "03") return "returned";
  switch (record.STAT) {
    case "01":
    case "02": return "awaiting-pick";
    case "03": return "picked";
    case "04": return "in-transit";
    case "09": return "canceled";
    case "99": return "on-hold";
    default: throw new UntranslatableRecordError(`unknown ERP status ${record.STAT} on ${record.ORDNO}`);
  }
}

function date(yyyymmdd: string): Date | null {
  if (!/^\d{8}$/.test(yyyymmdd) || yyyymmdd === "00000000") return null;
  const [y, m, d] = [yyyymmdd.slice(0, 4), yyyymmdd.slice(4, 6), yyyymmdd.slice(6, 8)];
  return new Date(`${y}-${m}-${d}T00:00:00Z`);
}

export function toShipment(record: ErpOrderRecord): Shipment {
  const carrier = CARRIERS[record.CARR.trim()];
  const trackingNumber = record.TRKNO.trim();
  return {
    orderId: orderIdFromErp(record.ORDNO),
    status: status(record),
    shippedOn: date(record.SHPDT),
    carrier: carrier
      ? { name: carrier.name, trackingUrl: trackingNumber ? carrier.tracking(trackingNumber) || null : null }
      : null,
    items: record.LINES.filter((l) => l.UOM === "EA").map((l) => ({
      sku: l.ITMNO.trim(),
      quantity: Number.parseInt(l.QTY, 10),
    })),
  };
}

export function toHoldCode(reason: "customer-request" | "fraud"): string {
  return reason === "fraud" ? "FR" : "CX";
}
```

ينفذ المهايئ منفذ النطاق بتركيب الاثنين:

```typescript
// fulfillment/erp-acl/erp-shipment-tracking.ts
import type { Shipment, ShipmentTracking } from "../domain/shipment.js";
import { ErpClient } from "./erp-client.js";
import { erpOrderNumber, toHoldCode, toShipment } from "./erp-shipment-translator.js";

export class ErpShipmentTracking implements ShipmentTracking {
  constructor(private readonly erp: ErpClient) {}

  async forOrder(orderId: string): Promise<Shipment | null> {
    const record = await this.erp.getOrder(erpOrderNumber(orderId));
    return record ? toShipment(record) : null;
  }

  async requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void> {
    // In the ERP, a cancellation request is a hold with a reason code; fulfillment staff release or cancel it.
    await this.erp.submitHold(erpOrderNumber(orderId), toHoldCode(reason));
  }
}
```

تُقرأ شيفرة التطبيق كالنطاق، بلا أثر لـERP:

```typescript
// fulfillment/app/notify-shipment.ts
import type { ShipmentTracking } from "../domain/shipment.js";

export async function shipmentNotice(tracking: ShipmentTracking, orderId: string): Promise<string> {
  const shipment = await tracking.forOrder(orderId);
  if (!shipment) return "We could not find that order.";
  if (shipment.status !== "in-transit") return `Your order is ${shipment.status.replace("-", " ")}.`;
  const where = shipment.carrier?.trackingUrl ? ` Track it at ${shipment.carrier.trackingUrl}` : "";
  return `Your order shipped on ${shipment.shippedOn?.toDateString() ?? "an unknown date"} via ${shipment.carrier?.name ?? "our carrier"}.${where}`;
}

// main.ts
const tracking = new ErpShipmentTracking(new ErpClient("https://erp.internal", process.env.ERP_API_KEY ?? ""));
console.log(await shipmentNotice(tracking, "ORD-481516"));
```

حين يُستبدل ERP بخدمة إدارة طلبات جديدة، تكتب تنفيذًا ثانيًا لـ`ShipmentTracking` وتبدّله. ويبقى نموذج النطاق، وشيفرة الإشعارات، واختبارات كليهما دون مساس.

## متى تستخدمه

- حين يجب أن تتكامل مع نظام قديم نموذجه مربك، أو غير متسق، أو مليء برموز ستلوث تصميمك.
- حين تعتمد على منصة طرف ثالث (مزوّد مدفوعات، أو ERP، أو CRM) يعكس نموذجها رؤية مورّدها للعالم لا رؤيتك.
- حين تقتطع خدمات من متراصّ بـ[تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) ولا يزال يجب أن تقرأ الخدمات الجديدة بيانات النظام القديم أو تكتبها أثناء الانتقال.
- حين لا يستطيع الفريق الأعلى أو لا يريد تغيير واجهته لأجلك، ويختلف نموذجه اختلافًا ذا معنى عن نموذج نطاقك.
- حين تتوقع استبدال النظام الخارجي لاحقًا وتريد ألا يلمس البديل إلا مكوّنًا واحدًا.

## متى لا تستخدمه

- حين يكون النموذج الأعلى جيدًا، أو قريبًا بما يكفي من نموذجك. فأن تكون [الممتثل](../الممتثل/) أرخص ومحترم تمامًا.
- حين يقدم الأعلى أصلًا [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) بـ[اللغة المنشورة](../اللغة-المنشورة/) نظيفة تلائم احتياجاتك.
- حين يكون التكامل صغيرًا وقصير العمر، مثل استيراد بيانات لمرة واحدة. فنص ربط بسيط يكفي.
- حين يكون التأخير حرجًا وستتطلب الترجمة رحلات إضافية أو تجميعًا لا تستطيع تحمّله.
- حين لا يملك فريقك نموذجًا مميزًا بعد. فالترجمة إلى نموذج غير موجود تنتج طبقة حقول معاد تسميتها بلا قيمة حماية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُبقي نموذج نطاقك ولغته نظيفين | تضيف شيفرة، واختبارات، وربما خدمة للصون |
| تركّز المعرفة بالنظام الخارجي في مكان واحد | قد تضيف الترجمة تأخيرًا، خصوصًا خدمةً منفصلة |
| تجعل استبدال النظام الخارجي تغييرًا محليًا | قد تكبر المترجمات إن كان النموذج الخارجي مترامي الأطراف |
| دوال المترجم النقية سهلة الاختبار وحدويًا | لا تزال الفروق الدلالية تحتاج قرارات بشرية؛ والطبقة تعطيها موطنًا فقط |
| تحد نطاق انفجار تغييرات الأعلى | بعض المفاهيم تُترجم بشكل رديء في الاتجاهين، مسببةً رحلات ذهاب وإياب فاقدة |

التوتر المحوري بين سلامة النموذج وكلفة التكامل. كل مفهوم تترجمه الطبقة مفهوم لا يحتاج نطاقك الانحناء حوله، وكلٌّ منها شيفرة ربط يجب أن يكتبها أحد ويصونها. أنفق الجهد حيث يكون النموذج الخارجي أكثر تعارضًا مع نموذجك وحيث تعتمد عليه شيفرتك أكثر، وامتثل حيث تكون المفاهيم الخارجية ملائمة جيدًا أصلًا.

## ملاحظات التنفيذ

- **عرّف المنفذ من نطاقك إلى الداخل.** اكتب `ShipmentTracking` كأن ERP غير موجود، ثم اجعل ERP يلائمه. فإن ذكر المنفذ رموزًا خارجية، فالطبقة تسرّب.
- **أبقِ المترجم نقيًا.** لا إدخال وإخراج في دوال الترجمة؛ فهذا يجعل اختبارها بسجلات خارجية مسجلة تافهًا.
- **أخفق بصوت عالٍ عند الرموز غير المعروفة** التي تعتمد عليها، ووجّهها إلى المراقبة. فالافتراضي الصامت (معاملة حالة غير معروفة بأنها «بانتظار الالتقاط») يخفي مشكلات حقيقية.
- **سجّل القرارات الدلالية.** التعليقات مثل ملاحظة `W9` في المترجم هي الذاكرة المؤسسية التي لم يدوّنها النظام القديم قط.
- **ترجم في الاتجاهين.** تستحق الأوامر الصادرة (الإلغاءات، والتعليقات) العناية نفسها للبيانات الواردة.
- **فكّر في الأحداث.** حين يستطيع النظام الخارجي نشر التغييرات، أو تستطيع التقاطها بـ[التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/)، تستطيع الطبقة ترجمتها إلى [حدث النطاق](../حدث-النطاق/) خاصة بك والاحتفاظ بنموذج قراءة محلي، ما يزيل الاقتران وقت التشغيل.
- **انشر منفصلًا لسبب فقط.** خدمة طبقة مكافحة فساد مشتركة منطقية حين تحتاج عدة خدمات ترجمة متطابقة؛ وإلا أبقِها داخل العملية لتجنب قفزة إضافية.
- **اختبر بعينات حقيقية.** اجمع سجلات مجهّلة من النظام الخارجي، بما فيها الغريبة، واستخدمها تجهيزات للمترجم.

## استخدامات معروفة

- قدّم Eric Evans النمط في *Domain-Driven Design* (2003)، في جزء الكتاب عن صون سلامة النموذج بين السياقات المحدودة، ووضّحه بنطاق شحن البضائع الذي يمتد عبر الكتاب.
- يوثّق Azure Architecture Center من Microsoft النمط لترحيل الأنظمة القديمة ولتكامل الأنظمة ذات الدلالات المختلفة.
- يفهرسه microservices.io لـChris Richardson بين أنماط إعادة الهيكلة للانتقال من متراصّ إلى خدمات مصغرة.
- يناقش كتاب Sam Newman *Monolith to Microservices* وكتاب Vaughn Vernon *Implementing Domain-Driven Design* كلاهما طبقات مكافحة الفساد تكاملًا دفاعيًا قياسيًا بين السياقات المحدودة.

## أنماط ذات صلة

- [السياق المحدود](../السياق-المحدود/): الحد الذي تحميه طبقة مكافحة الفساد.
- [خريطة السياقات](../خريطة-السياقات/): حيث تسجل أن سياقًا يحمي نفسه من آخر بطبقة مكافحة فساد.
- [الممتثل](../الممتثل/): الخيار المعاكس، اعتماد النموذج الأعلى بلا ترجمة.
- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/): طريقة الأعلى لجعل نفسه سهل الاستهلاك، ما قد يجعل طبقة مكافحة الفساد غير ضرورية.
- [اللغة المنشورة](../اللغة-المنشورة/): نموذج مشترك موثق جيدًا تترجم منه السياقات اللاحقة.
- [المحوّل](../المحوّل/): يحوّل واجهة إلى أخرى؛ وتستخدم طبقة مكافحة الفساد المهايئات لكنها تترجم نماذج كاملة.
- [الواجهة](../الواجهة/): تبسّط الوصول إلى النظام الخارجي داخل الطبقة.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): تتيح طبقات مكافحة الفساد للخدمات الجديدة التعايش مع النظام القديم أثناء ترحيل تدريجي.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft، «Anti-corruption Layer pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Chris Richardson، «Pattern: Anti-corruption layer»، microservices.io. <https://microservices.io/patterns/refactoring/anti-corruption-layer.html>
- Sam Newman، *Monolith to Microservices*، O'Reilly Media، 2019. <https://samnewman.io/books/monolith-to-microservices/>
- Martin Fowler، «BoundedContext»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Gregor Hohpe وBobby Woolf، «Message Translator»، *Enterprise Integration Patterns*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
