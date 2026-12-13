---
title: اقتصاد الآلية
slug: اقتصاد-الآلية
category: security
kind: pattern
summary: أبقِ آليات الأمن صغيرة وبسيطة قدر الإمكان، حتى يمكن مراجعتها، واختبارها، والثقة بها.
aliases:
  - اقتصاد الآلية
  - أبقِ آلية الأمن بسيطة
  - قلّل قاعدة الحوسبة الموثوقة
  - Economy of Mechanism
  - Keep the Security Mechanism Simple
  - Minimize the Trusted Computing Base
tags:
  - security
  - simplicity
  - design
  - saltzer-schroeder
related:
  - أبقها-بسيطة
  - الوساطة-الكاملة
  - الدفاع-المتعمق
  - التصميم-المفتوح
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
  - قانون-غال
  - فصل-الامتيازات-بين-العمليات
---
# اقتصاد الآلية

## ملخص

يطلب منك اقتصاد الآلية إبقاء تصميم الكود ذي الصلة بالأمن صغيرًا وبسيطًا قدر الإمكان. تقع الثغرات الأمنية عادةً في مسارات لا يمارسها أحد في الاستخدام العادي، فلا تُكتشف إلا بالمراجعة والاختبار الدقيقين، وهذان لا يعملان إلا على كود صغير بما يكفي لفهمه كاملًا. وكل خيار، ووضع قديم، وتعميم ذكي في آلية أمنية مكان آخر يبحث فيه المهاجم.

## أسماء أخرى

أبقِ آلية الأمن بسيطة (Keep the Security Mechanism Simple). وقلّل [قاعدة الحوسبة الموثوقة](https://en.wikipedia.org/wiki/Trusted_computing_base) (TCB)، وهي الفكرة نفسها مطبقة على مجموعة المكوّنات التي يعتمد الأمن على صوابها.

## الغرض

جعل آليات الأمن صغيرة بما يكفي لفحصها سطرًا سطرًا، واختبارها بشمول، والاستدلال عليها بثقة، بإزالة كل ميزة ومسار لا تحتاجه الحماية بصرامة.

## المشكلة

ترسل منصة مدفوعات خطافات ويب إلى التجار وتتلقى خطافات ويب من معالج بطاقاتها. بدأ كود التحقق للخطافات الواردة صغيرًا: احسب HMAC (رمز مصادقة الرسائل المبني على التجزئة) للجسم وقارنه بترويسة. ثم وصلت المتطلبات واحدًا تلو الآخر. معالج أرسل التواقيع في ترويسة مختلفة. خوارزمية تجزئة ثانية «للمرونة». متغير base64 إلى جانب hex. وضع قديم لشريك قديم واحد يتخطى التحقق حين تكون ترويسة `X-Legacy-Partner` موجودة. علم ميزة لتعطيل التحقق في بيئة التجهيز، يُقرأ من متغير بيئة موجود أيضًا في الإنتاج. منطق إعادة محاولة أعاد تحليل الجسم بعد خطوة تطبيع JSON، فلم تكن البايتات المتحقق منها هي البايتات الموقعة.

كانت كل إضافة معقولة منفردة. ومعًا أنتجت 400 سطر بعشرات المسارات، معظمها لا يعمل إلا في ظروف نادرة. يمارس المختبِر الذي يفحص «التوقيع الصحيح مقبول، والخاطئ مرفوض» اثنين منها. ويحتاج المهاجم إيجاد مسار واحد فقط يُتخطى فيه التحقق أو يُضعف، وتقدم الترويسة القديمة، وعلم التجهيز، وخطوة التطبيع كلٌّ منها واحدًا.

سمّى Saltzer وSchroeder هذا المبدأ عام 1975 لهذا السبب بالضبط. يمارس الاستخدام العادي لنظام المسارات التي تمنح الوصول المشروع؛ ولا يمارس المسارات التي ينبغي أن ترفض الوصول غير المشروع. وتبقى الأخطاء في تلك المسارات غير مرئية حتى يبحث عنها أحد، والفحص سطرًا سطرًا عملي فقط حين تكون الأسطر قليلة.

## السياق والقوى المؤثرة

- **تتراكم المتطلبات.** يطلب كل شريك، وحالة حدية، وترحيل خيارًا إضافيًا.
- **تبدو العمومية جودة.** تبدو الخوارزميات القابلة للضبط، والصيغ القابلة للتوصيل، والبدائل الاحتياطية هندسة جيدة في كود الميزات.
- **المسارات النادرة مسارات غير مختبرة.** الكود الذي يعمل مرة في الشهر هو الكود الذي لم ينظر إليه أحد مؤخرًا.
- **يخفي التعقيد التفاعلات.** قد يتحد خياران آمنان منفردين في خيار غير آمن.
- **بعض التعقيد ضروري.** تدوير المفاتيح، وترحيل الخوارزميات، والتوافق مع الإصدارات السابقة احتياجات حقيقية، وادعاء غير ذلك يدفع التعقيد إلى مكان آخر.
- **البساطة تتطلب جهدًا.** رفض خيار، أو حذف وضع قديم، يكلف وقت تفاوض.

## الحل

عامل آلية الأمن مكوّنًا منفصلًا صغيرًا ودافع عن صغره بنشاط:

- **اعزلها.** ضع المنطق الحرج أمنيًا (المصادقة، والتفويض، وفحوص التواقيع، وحدود صندوق الرمل) في وحدة صغيرة بواجهة ضيقة، منفصلة عن كود الميزات حولها.
- **ادعم طريقة واحدة.** خوارزمية واحدة، وصيغة واحدة، وترويسة واحدة، ومسار كود واحد. أضف ثانية فقط حين يتطلبها متطلب ملموس، وأزل الأولى حين ينتهي الترحيل.
- **احذف الخيارات بدلًا من تعطيلها افتراضيًا.** الوضع غير الآمن المعطّل لا يزال وضعًا، يمكن بلوغه بخطأ ضبط.
- **فضّل البدائيات المفهومة جيدًا.** استخدم مقارنة الزمن الثابت وHMAC من مكتبة قياسية بدلًا من كتابة خاصتك.
- **اجعلها قابلة للاختبار كاملة.** ينبغي أن تكون الآلية صغيرة بما يكفي لتعداد مساراتها واختبار كلٍّ منها، بما فيها كل رفض.

المشاركون:

- **آلية الأمن**: الوحدة الصغيرة التي تتخذ قرار الحماية.
- **الواجهة**: السطح الضيق الذي يستخدمها عبره بقية النظام.
- **كود الميزات**: كل ما عدا ذلك، الذي قد يكون غنيًا بقدر حاجته، لأنه خارج القاعدة الموثوقة.

## البنية

```mermaid
flowchart LR
    subgraph Untrusted["Feature code (large, changes often)"]
        Handler["Webhook handler"]
        Parsing["JSON parsing and business logic"]
    end
    subgraph TCB["Security mechanism (small, changes rarely)"]
        Verify["verifyWebhook(rawBody, headers, now)"]
    end
    Handler -->|raw bytes, headers| Verify
    Verify -->|verified or rejected| Handler
    Handler -->|only after verification| Parsing
```

يمرر المعالج البايتات الخام والترويسات إلى دالة تحقق واحدة ويتصرف بناءً على نعم أو لا. ولا يحدث التحليل، والتوجيه، ومنطق العمل إلا بعد نجاح التحقق، فلا يقع شيء من تعقيدها داخل القاعدة الموثوقة.

## مثال

إليك مدقق خطافات الويب بعد أن طبق الفريق اقتصاد الآلية. يدعم خوارزمية واحدة، وترويسة واحدة، وترميزًا واحدًا، وسرّين فقط أثناء التدوير. ويتحقق من البايتات الخام المستلمة، قبل أي تحليل.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

export type VerifyResult = { ok: true } | { ok: false; reason: "missing-header" | "malformed-header" | "stale" | "bad-signature" };

const HEADER = "x-signature";        // format: t=<unix seconds>,v1=<hex sha256 hmac>
const TOLERANCE_SECONDS = 300;

export function verifyWebhook(
  rawBody: Uint8Array,
  headers: Readonly<Record<string, string | undefined>>,
  secrets: readonly string[],         // current secret, plus the previous one during rotation
  nowSeconds: number,
): VerifyResult {
  const header = headers[HEADER];
  if (!header) return { ok: false, reason: "missing-header" };

  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (!match) return { ok: false, reason: "malformed-header" };

  const timestamp = Number(match[1]);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return { ok: false, reason: "stale" };

  const received = Buffer.from(match[2], "hex");
  for (const secret of secrets) {
    const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
    if (timingSafeEqual(expected, received)) return { ok: true };
  }
  return { ok: false, reason: "bad-signature" };
}
```

يستخدمه المعالج بوابةً قبل أن يمس أي شيء آخر الحمولة.

```typescript
interface IncomingRequest { rawBody: Uint8Array; headers: Record<string, string | undefined> }
interface PaymentEvent { id: string; type: "charge.succeeded" | "charge.refunded"; chargeId: string }

declare function loadWebhookSecrets(): readonly string[];
declare function handlePaymentEvent(event: PaymentEvent): Promise<void>;

export async function onProcessorWebhook(req: IncomingRequest): Promise<{ status: number }> {
  const result = verifyWebhook(req.rawBody, req.headers, loadWebhookSecrets(), Math.floor(Date.now() / 1000));
  if (!result.ok) {
    console.warn("webhook rejected", { reason: result.reason });
    return { status: 401 };
  }
  const event = JSON.parse(new TextDecoder().decode(req.rawBody)) as PaymentEvent;
  await handlePaymentEvent(event);
  return { status: 200 };
}
```

لأن الآلية دالة نقية لأربعة مدخلات، تستطيع اختباراتها تغطية كل مسار، بما فيه كل رفض:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const body = new TextEncoder().encode('{"id":"evt_1","type":"charge.succeeded","chargeId":"ch_9"}');
const sign = (secret: string, t: number) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex")}`;

test("every path of verifyWebhook", () => {
  const now = 1_765_400_000;
  assert.deepEqual(verifyWebhook(body, {}, ["s1"], now), { ok: false, reason: "missing-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": "v1=abc" }, ["s1"], now), { ok: false, reason: "malformed-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now - 301) }, ["s1"], now), { ok: false, reason: "stale" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("other", now) }, ["s1"], now), { ok: false, reason: "bad-signature" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now) }, ["s1"], now), { ok: true });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("old", now) }, ["new", "old"], now), { ok: true }); // rotation
});
```

قارن هذا بنسخة الـ400 سطر. لا يوجد تجاوز قديم، لأن الشريك القديم رُحّل والوضع حُذف. ولا يوجد اختيار خوارزمية، فلا يستطيع مهاجم اختيار أضعف. ولا يوجد علم بيئة، فتشغّل بيئتا التجهيز والإنتاج الكود نفسه، وتحصل بيئة التجهيز على سرها الخاص بدلًا من ذلك. ويعمل التحقق على البايتات الخام، فلا تستطيع خطوة تطبيع جعل البيانات المتحقق منها تختلف عن البيانات الموقعة. والقاعدة الموثوقة كلها لأصالة خطافات الويب نحو 25 سطرًا يستطيع مراجع قراءتها في دقيقتين.

## متى تستخدمه

- للمصادقة، والتفويض، والتحقق من التواقيع، ومعالجة الجلسات، وأي كود يقرر هل يثق بالمدخلات.
- لصناديق الرمل، والمحللات عند حدود الثقة، وأي شيء يعالج بيانات غير موثوقة في سياق مميّز.
- لتصميم البروتوكولات التشفيرية وضبطها، حيث كان كل خيار إضافي تاريخيًا مصدرًا لهجمات خفض المستوى.
- عند مراجعة مكوّن أمني نمت فيه خيارات، أو أوضاع، أو أعلام مع الوقت.
- عند الاختيار بين بناء ميزة أمنية واعتماد مكتبة صغيرة مراجعة جيدًا.

## متى لا تستخدمه

- لا تطبقه على التطبيق كله بالصرامة نفسها. قد يكون كود الميزات غنيًا بقدر حاجة المنتج؛ والمغزى إبقاؤه خارج القاعدة الموثوقة.
- لا تزل المرونة الضرورية. تدوير المفاتيح (قائمة السرّين أعلاه) وترحيل الخوارزميات متطلبات حقيقية؛ ادعمها بأصغر آلية تعمل، وأزل المسار القديم حين ينتهي الترحيل.
- لا تخلط البسيط بالساذج. الآلية الصغيرة جدًا التي تتخطى الحماية من إعادة الإرسال أو تستخدم مقارنة غير ثابتة الزمن صغيرة وخاطئة.
- لا تضحِّ بالطبقات المستقلة من أجل الحد الأدنى. يضيف [الدفاع المتعمق](../الدفاع-المتعمق/) آليات عمدًا؛ أبقِ كل طبقة بسيطة بدلًا من إزالة الطبقات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمكن مراجعة الآليات الصغيرة واختبارها كاملة | يفقد بعض الشركاء والعملاء القدامى الدعم |
| خيارات أقل تعني هجمات خفض مستوى وإرباك أقل | يحتاج رفض الميزات دعمًا مؤسسيًا |
| تختفي المسارات النادرة بدلًا من إخفاء العلل | قد تعني المرونة الأقل ترحيلات مربكة لاحقًا |
| أسهل شرحًا، وتدقيقًا، وتحققًا رسميًا | قد ينقل دفع التعقيد خارج الآلية إلى المستدعين |
| استجابة أسرع للحوادث: أماكن أقل للبحث | قد تغري البساطة الفرق بكتابة بدائياتها الخاصة |

التوتر المحوري بين المرونة والضمان. كل خيار تضيفه إلى آلية أمنية يجعلها مفيدة لمستدعٍ إضافي وأصعب ثقة لهم جميعًا. احسم ذلك برسم خط صلب بين القاعدة الموثوقة وكل ما عداها: تبقى القاعدة الموثوقة صغيرة ومملة، وتعيش المرونة خارجها، ويحصل كل تغيير ينمّي القاعدة الموثوقة على مراجعة أمنية بالسؤال الصريح «هل نستطيع تلبية هذه الحاجة دون إضافة مسار؟»

## ملاحظات التنفيذ

- **عُدّ المسارات، لا الأسطر.** الدالة القصيرة بستة أعلام أعقد من دالة أطول بمسار واحد.
- **احذف الأوضاع القديمة بجدول.** ينبغي أن يكون لكل وضع توافق مالك وتاريخ نهاية.
- **تجنب مفاتيح «عطّل الأمن».** استخدم اعتمادات منفصلة لكل بيئة بدلًا من علم يطفئ الفحوص.
- **تحقق قبل التحليل.** شغّل آلية الأمن على المدخل الخام، ثم حلّله. فالمحللات كبيرة وليست جزءًا من القاعدة الموثوقة.
- **أعد استخدام البدائيات القياسية.** `timingSafeEqual` و`createHmac` صغيرتان، ومراجعتان، ومصانتان. والتشفير المخصص عكس الاقتصاد.
- **اربطه بالمبدأ العام.** ينطبق [أبقها بسيطة](../أبقها-بسيطة/) في كل مكان؛ ويطبقه اقتصاد الآلية بقوة خاصة على الكود الذي يحمي كل ما عداه. ويشرح [قانون غال](../قانون-غال/) لماذا تميل الآليات البسيطة العاملة إلى أن تأتي أولًا.
- **افصل الكود المميّز.** يقلّص [فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/) جزء البرنامج الذي يعمل بسلطة، وهذا اقتصاد الآلية على مستوى العملية.

## استخدامات معروفة

- صُمم WireGuard بقاعدة كود صغيرة عمدًا ومجموعة ثابتة واحدة من البدائيات التشفيرية، على النقيض من مجموعات التشفير القابلة للضبط في IPsec وOpenVPN؛ وتذكر ورقته قابلية المراجعة هدفًا.
- تبقي النواة المصغرة seL4 نواتها الموثوقة صغيرة بما يكفي لأن تنفيذها تُحقق منه رسميًا مقابل مواصفة.
- بُني خادم البريد qmail لـDaniel J. Bernstein لتقليل الكود الذي يعالج مدخلات غير موثوقة بامتياز، وتجادل مراجعته لأمنه بإزالة الكود بدلًا من إضافة دفاعات.
- أزال TLS 1.3 خيارات كثيرة موجودة في الإصدارات السابقة، منها تبادل مفاتيح RSA الساكن وإعادة التفاوض، مقلصًا سطح هجوم البروتوكول.
- كانت ثغرة [Heartbleed](https://en.wikipedia.org/wiki/Heartbleed) في OpenSSL في تنفيذ امتداد نبضات TLS، ميزة نادرًا ما تُحتاج، وكثيرًا ما تُذكر حجةً لآليات أمن أصغر.

## أنماط ذات صلة

- [أبقها بسيطة](../أبقها-بسيطة/): مبدأ التصميم العام؛ واقتصاد الآلية صيغته الحرجة أمنيًا.
- [الوساطة الكاملة](../الوساطة-الكاملة/): يجب أن يكون مراقب المراجع الذي يتوسط كل وصول صغيرًا بما يكفي للتحقق منه.
- [الدفاع المتعمق](../الدفاع-المتعمق/): الثقل الموازن الذي يضيف طبقات؛ أبقِ كلًّا منها اقتصادية.
- [التصميم المفتوح](../التصميم-المفتوح/): الآليات الصغيرة أسهل نشرًا ومراجعة من الآخرين.
- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): مسار سماح صغير مع رفض كل ما عداه هو اقتصاد الآلية في منطق القرار.
- [فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/): يقلّص القاعدة الموثوقة بتقسيم برنامج.
- [قانون غال](../قانون-غال/): الأنظمة المعقدة العاملة تتطور من بسيطة عملت.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Bruce Schneier، «A Plea for Simplicity»، *Information Security*، نوفمبر 1999. <https://www.schneier.com/essays/archives/1999/11/a_plea_for_simplicit.html>
- Daniel J. Bernstein، «Some thoughts on security after ten years of qmail 1.0»، 2007. <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Jason A. Donenfeld، «WireGuard: Next Generation Kernel Network Tunnel»، Network and Distributed System Security Symposium (NDSS)، 2017. <https://www.wireguard.com/papers/wireguard.pdf>
- Gerwin Klein وآخرون، «seL4: Formal Verification of an OS Kernel»، Proceedings of the 22nd ACM Symposium on Operating Systems Principles (SOSP)، 2009.
- Eric Rescorla، «The Transport Layer Security (TLS) Protocol Version 1.3»، RFC 8446، 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- MITRE، «CWE-637: Unnecessary Complexity in Protection Mechanism (Not Using 'Economy of Mechanism')». <https://cwe.mitre.org/data/definitions/637.html>
- Ross Anderson، *Security Engineering: A Guide to Building Dependable Distributed Systems*، الطبعة الثالثة، Wiley، 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- ويكيبيديا، «Trusted computing base». <https://en.wikipedia.org/wiki/Trusted_computing_base>
