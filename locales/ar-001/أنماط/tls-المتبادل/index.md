---
title: TLS المتبادل
slug: tls-المتبادل
category: security
kind: pattern
summary: اجعل طرفي اتصال TLS كليهما يقدمان شهادات X.509 ويتحققان منها، حتى يعرف الخادم أي عبء عمل يستدعي قبل أن يقرأ بايتًا واحدًا من الطلب.
aliases:
  - TLS المتبادل
  - TLS ثنائي الاتجاه
  - مصادقة عميل TLS
  - المصادقة المتبادلة
  - Mutual TLS
  - mTLS
  - Two-Way TLS
  - TLS Client Authentication
  - Mutual Authentication
tags:
  - authentication
  - transport-security
  - zero-trust
  - service-to-service
related:
  - معمارية-انعدام-الثقة
  - شبكة-الخدمات
  - الحاوية-الجانبية
  - مفتاح-واجهة-برمجة-التطبيقات
  - رمز-الوصول
  - إدارة-الأسرار
  - التفريغ-إلى-البوابة
  - مبدأ-أقل-الامتيازات
---
# TLS المتبادل

## ملخص

في [أمن طبقة النقل](https://en.wikipedia.org/wiki/Transport_Layer_Security) (TLS) العادي، لا يثبت هويته بشهادة إلا الخادم. وفي TLS المتبادل (mTLS)، يقدم العميل أيضًا شهادة ويثبت أنه يحمل المفتاح الخاص المطابق أثناء المصافحة. ثم يستطيع الخادم مصادقة عبء العمل المستدعي وتفويضه من هوية تشفيرية، دون أن يعبر سر مشترك السلك.

## أسماء أخرى

mTLS، وTLS ثنائي الاتجاه (two-way TLS)، ومصادقة عميل TLS، ومصادقة شهادة العميل. وهو حالة خاصة من [المصادقة المتبادلة](https://en.wikipedia.org/wiki/Mutual_authentication).

## الغرض

مصادقة طرفي اتصال بمفاتيح لا تغادر مالكيها أبدًا، حتى لا تستطيع التحدث مع بعضها إلا أعباء العمل المعروفة، وتكون الهوية المستخدمة للتفويض مربوطة بالقناة المشفرة نفسها.

## المشكلة

تعمل خدمة المدفوعات لديك في عنقود بجانب أربعين خدمة أخرى. اليوم تثق بأي طلب يصل على الشبكة الداخلية، لأن «خدماتنا وحدها تستطيع بلوغها». ثم تعطي ثغرة في حاوية تحليلات تسويقية مهاجمًا صدفة داخل العنقود. ومن هناك يستدعي نقطة نهاية الاسترداد الداخلية لخدمة المدفوعات مباشرة. لا شيء يوقفه، لأن الشبكة كانت الفحص الوحيد.

تجرب إضافة مفاتيح واجهات برمجية مشتركة بين الخدمات. الآن هناك مئات الأسرار طويلة العمر في متغيرات البيئة، وتستطيع كل خدمة تحمل مفتاحًا انتحال مالك ذلك المفتاح، ونادرًا ما تُدوّر المفاتيح لأن التدوير يعني عمليات نشر منسقة، ويعمل مفتاح مُلتقط من سجل من أي مكان. ولا تزال لا تملك إجابة قوية عن «أي عبء عمل هذا، حقًا؟»

ما تريده أن يكون لكل عبء عمل هويته الخاصة، مثبتة بمفتاح خاص لا يرسله إلى أي مكان أبدًا، ومدوّرة تلقائيًا، ومفحوصة عند كل اتصال.

## السياق والقوى المؤثرة

- **الشبكة ليست حد ثقة.** الحركة الجانبية بعد عبء عمل مخترق واحد المسار الشائع في الاختراقات الحقيقية. وتفترض [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/) أن المهاجم بالداخل أصلًا.
- **يمكن إعادة إرسال أسرار الحامل.** يمكن سرقة رمز أو مفتاح يُرسل مع كل طلب أثناء النقل، أو من السجلات، أو من تفريغات الذاكرة، ثم استخدامه في مكان آخر.
- **التشفير مطلوب أصلًا.** تحمل الحركة بين الخدمات بيانات شخصية وبيانات دفع، فأنت تنشر TLS على أي حال.
- **تنتهي الشهادات ويجب تدويرها.** تحد الأعمار القصيرة الضرر من مفتاح مسروق لكنها تتطلب إصدارًا وإعادة تحميل مؤتمتين كليًا.
- **تشغيل بنية مفاتيح عامة صعب.** تحتاج [البنية التحتية للمفاتيح العامة](https://en.wikipedia.org/wiki/Public_key_infrastructure) جذرًا محميًا، وإصدارًا، وإلغاءً أو أعمارًا قصيرة، ومراقبة.
- **تكسر بعض القفزات TLS من الطرف إلى الطرف.** ترى موازنات الحمل والبوابات التي تنهي TLS شهادة العميل؛ ولا تراها الخدمات خلفها، ما لم تُمرر الهوية بأمان.

## الحل

أعطِ كل عبء عمل شهادة [X.509](https://en.wikipedia.org/wiki/X.509) صادرة عن [سلطة شهادات](https://en.wikipedia.org/wiki/Certificate_authority) (CA) خاصة تتحكم فيها. تسمّي الشهادة عبء العمل، مثلًا بمعرّف SPIFFE في الاسم البديل للفاعل مثل `spiffe://prod.example.com/ns/payments/sa/refund-worker`. اضبط كل خادم لطلب شهادة عميل، ولرفض الاتصالات التي لا تتسلسل شهادتها إلى سلطتك، ثم لتفويض النظير بالهوية في شهادته. واضبط كل عميل لتقديم شهادته والتحقق من شهادة الخادم بالطريقة المعتادة.

أثناء مصافحة TLS 1.3 (RFC 8446)، يرسل الخادم CertificateRequest؛ ويرد العميل بشهادته ورسالة CertificateVerify، توقيع على سجل المصافحة مصنوع بمفتاحه الخاص. يثبت ذلك التوقيع حيازة المفتاح لهذا الاتصال تحديدًا، فتكون شهادة ملتقطة وحدها بلا فائدة.

المشاركون:

- **سلطة الشهادات**: تصدر شهادات أعباء عمل قصيرة العمر بعد التحقق من هوية عبء العمل (عبر شهادة المنصة مثل حساب خدمة Kubernetes).
- **وكيل هوية أعباء العمل**: يجلب الشهادات والمفاتيح، ويجددها، ويسلمها إلى عبء العمل، فتُولّد المفاتيح الخاصة محليًا ولا تُنسخ هنا وهناك أبدًا.
- **عبء العمل العميل**: يقدم شهادته ويتحقق من شهادة الخادم.
- **عبء العمل الخادم**: يتطلب شهادة عميل، ويتحقق من السلسلة، ويستخرج الهوية، ويطبق سياسة تفويض.
- **سياسة التفويض**: تربط هويات العملاء بما يجوز لهم استدعاؤه، باتباع [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/).

يجيب mTLS عن «أي عبء عمل هذا؟» ولا يجيب بذاته عن «نيابة عن أي مستخدم؟» لذلك، احمل [رمز الوصول](../رمز-الوصول/) داخل قناة mTLS. ويذهب RFC 8705 أبعد فيربط رموز وصول OAuth بشهادة العميل، فلا يمكن استخدام رمز مسروق دون المفتاح الخاص المطابق.

## البنية

```mermaid
sequenceDiagram
    participant CA as Internal CA
    participant Agent as Identity agent
    participant Client as refund-worker
    participant Server as payments-api
    Agent->>CA: attest workload, request certificate
    CA-->>Agent: short-lived certificate (24 h)
    Agent-->>Client: certificate and key
    Client->>Server: ClientHello
    Server-->>Client: server certificate, CertificateRequest
    Client->>Server: client certificate, CertificateVerify (signature)
    Server->>Server: verify chain to CA, extract SPIFFE ID, check policy
    Client->>Server: POST /refunds (encrypted)
    Server-->>Client: 201 or 403
```

يحصل وكيل هوية على شهادة قصيرة العمر لكل عبء عمل من السلطة الداخلية. وحين يتصل عامل الاسترداد، يتبادل الطرفان الشهادات ويثبتان حيازة المفاتيح داخل المصافحة. وتتحقق الواجهة البرمجية للمدفوعات من سلسلة العميل، وتقرأ هوية عبء العمل من الشهادة، وعندها فقط تقرر هل يجوز لهذه الهوية استدعاء نقطة النهاية هذه.

## مثال

يتطلب خادم TypeScript هذا شهادات عملاء من السلطة الداخلية، ويربط معرّف SPIFFE في الشهادة بقائمة سماح لكل مسار، ويعيد تحميل الشهادات من القرص حين يدوّرها وكيل الهوية.

```typescript
import { readFileSync, watch } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:https";
import type { TLSSocket } from "node:tls";

const CERT_DIR = "/var/run/identity";

function tlsMaterial() {
  return {
    key: readFileSync(`${CERT_DIR}/svc.key`),
    cert: readFileSync(`${CERT_DIR}/svc.crt`),
    ca: readFileSync(`${CERT_DIR}/bundle.crt`), // internal CA only, not public roots
  };
}

// Which workload identities may call which routes.
const POLICY: Record<string, readonly string[]> = {
  "POST /v1/refunds": ["spiffe://prod.example.com/ns/payments/sa/refund-worker"],
  "GET /v1/payments": [
    "spiffe://prod.example.com/ns/payments/sa/refund-worker",
    "spiffe://prod.example.com/ns/orders/sa/checkout",
  ],
};

function peerIdentity(req: IncomingMessage): string | null {
  const socket = req.socket as TLSSocket;
  if (!socket.authorized) return null;
  const san = socket.getPeerCertificate().subjectaltname ?? "";
  const uris = san.split(", ").filter((entry) => entry.startsWith("URI:spiffe://"));
  return uris.length === 1 ? uris[0].slice("URI:".length) : null; // exactly one identity
}

function handle(req: IncomingMessage, res: ServerResponse) {
  const caller = peerIdentity(req);
  const route = `${req.method} ${req.url?.split("?")[0]}`;
  const allowed = POLICY[route];

  if (!caller) {
    res.writeHead(401).end();
    return;
  }
  if (!allowed?.includes(caller)) {
    console.warn(JSON.stringify({ event: "authz.denied", caller, route }));
    res.writeHead(403).end();
    return;
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, caller }));
}

const server = createServer(
  {
    ...tlsMaterial(),
    requestCert: true,         // ask every client for a certificate
    rejectUnauthorized: true,  // fail the handshake if it does not chain to our CA
    minVersion: "TLSv1.3",
  },
  handle,
);

// Certificates live for hours; pick up renewed files without restarting.
let reloadTimer: NodeJS.Timeout | undefined;
watch(CERT_DIR, () => {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => server.setSecureContext(tlsMaterial()), 500);
});

server.listen(8443);
```

يقدم الجانب المستدعي شهادته الخاصة عبر وكيل ويتحقق من الخادم مقابل حزمة السلطة الداخلية نفسها. ويجعل تثبيت `servername` التحقق من اسم المضيف صريحًا.

```typescript
import { Agent, request } from "node:https";
import { readFileSync } from "node:fs";

const agent = new Agent({
  key: readFileSync("/var/run/identity/svc.key"),
  cert: readFileSync("/var/run/identity/svc.crt"),
  ca: readFileSync("/var/run/identity/bundle.crt"),
  minVersion: "TLSv1.3",
  keepAlive: true,
});

export function requestRefund(paymentId: string, amountCents: number): Promise<number> {
  const body = JSON.stringify({ paymentId, amountCents });
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "payments-api.payments.svc",
        servername: "payments-api.payments.svc",
        port: 8443,
        path: "/v1/refunds",
        method: "POST",
        agent,
        headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) },
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode ?? 0));
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
```

خياران مهمان. لا يثق الخادم إلا بحزمة السلطة الداخلية، لا بجذور الويب العامة أبدًا؛ وإلا استطاع أي أحد بشهادة من سلطة عامة الاتصال. ويستخدم التفويض هوية عبء العمل الكاملة من الاسم البديل للفاعل لا الاسم الشائع، الملتبس والمهمل لهذا الغرض. وفي الإنتاج، يحتاج وكيل عميل طويل العمر أيضًا إعادة بناء حين تُدوّر شهادته؛ وتزيل حاوية جانبية في [شبكة الخدمات](../شبكة-الخدمات/) هذا الهم من كود التطبيق كليًا.

## متى تستخدمه

- لحركة خدمة إلى خدمة داخل منصة حيث تريد هوية أعباء عمل وتشفيرًا عند كل قفزة، جزءًا من موقف انعدام الثقة.
- لواجهات الأعمال البرمجية بين الشركات حيث يستطيع الشركاء إدارة الشهادات، مثل الخدمات المصرفية المفتوحة وشبكات الدفع.
- للأجهزة في الميدان (مستشعرات إنترنت الأشياء، ومحطات نقاط البيع) التي تتلقى شهادة عند التصنيع أو التسجيل.
- لعمليات نشر OAuth التي تحتاج رموزًا مقيدة بالمرسل، باستخدام RFC 8705 لربط الرموز بشهادة عميل.
- للاتصالات بقواعد البيانات، ووسطاء الرسائل، والذواكر المؤقتة التي تدعم مصادقة العملاء القائمة على الشهادات.

## متى لا تستخدمه

- للتطبيقات القائمة على المتصفح بمستخدمين عاديين. قابلية استخدام شهادات العملاء في المتصفحات ضعيفة؛ استخدم الجلسات مع [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/) بدلًا من ذلك.
- للواجهات البرمجية العامة ذات المستهلكين الصغار المستقلين الكثيرين الذين لا يستطيعون تشغيل أدوات دورة حياة الشهادات. [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/) أو اعتمادات عملاء OAuth أسهل تبنيًا بكثير.
- حين لا تملك أتمتة للإصدار والتدوير. تسبب الشهادات المُدارة يدويًا بأعمار سنة انقطاعات حين تنتهي وتقدم حماية ضعيفة حين تُسرق.
- طبقة تفويض وحيدة حين تتصرف الاستدعاءات نيابة عن مستخدمين نهائيين. يحدد mTLS الخدمة المستدعية، لا الشخص؛ أضف رموزًا تحمل سياق المستخدم.
- حين يُنهى TLS عند وسيط لا تستطيع ضبطه للتحقق من هوية العميل وتمريرها بأمان.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| إثبات الحيازة: الشهادة المسروقة بلا فائدة دون المفتاح الخاص | يتطلب بنية مفاتيح عامة: حماية السلطة، والإصدار، والتدوير، وتوزيع حزم الثقة |
| لا أسرار مشتركة تُرسل على السلك أو تُخزن في الضبط | انتهاء الشهادات سبب كلاسيكي للانقطاعات |
| تشفير ومصادقة في آلية واحدة | تصحيح إخفاقات المصافحة أصعب من قراءة 401 |
| تُفحص الهوية قبل أن تبلغ أي بايتات طلب كود التطبيق | تكسر الوكلاء المنهية لـTLS الهوية من الطرف إلى الطرف ما لم تُضبط بعناية |
| تحد الشهادات قصيرة العمر نطاق ضرر سرقة المفاتيح | يحدد أعباء العمل، لا المستخدمين؛ ولا يزال يحتاج رموزًا لسياق المستخدم |

التوتر المحوري بين القوة والعبء التشغيلي. يعطيك mTLS تقريبًا أقوى هوية خدمة عملية متاحة، لكن فقط إن كانت الشهادات قصيرة العمر ومدوّرة تلقائيًا، وتلك الأتمتة نظام حقيقي لبنائه أو تبنيه. والفرق التي تتبنى mTLS دونها تنتهي بشهادات طويلة العمر منسوخة هنا وهناك ككلمات المرور، فتحصل على كلفة بنية مفاتيح عامة بأمن مفتاح واجهة برمجية. إن لم تستطع الأتمتة، فابدأ بشبكة خدمات أو نظام هوية منصة يفعل ذلك لك.

## ملاحظات التنفيذ

- **أتمت دورة الحياة.** استخدم نظام هوية أعباء عمل مثل SPIFFE/SPIRE، أو cert-manager، أو السلطة المدمجة في شبكة خدمات. واستهدف أعمار شهادات تُقاس بالساعات أو الأيام.
- **استخدم حزمة ثقة مخصصة.** لا تثق إلا بسلطتك الداخلية (وخليفتها في التدوير) لشهادات العملاء. وانشر الجذرين القديم والجديد أثناء تدوير السلطة.
- **فوّض بناءً على الاسم البديل للفاعل.** طابق أسماء URI أو DNS البديلة بدقة. وارفض الشهادات بصفر أو عدة هويات أعباء عمل.
- **عالج الإنهاء عمدًا.** إن أنهت بوابة mTLS، فاجعلها تمرر الهوية المتحقق منها في ترويسة تكتب فوقها عند كل طلب، واجعل الواجهة الخلفية لا تقبل تلك الترويسة إلا من البوابة، ومثاليًا عبر قفزة mTLS أخرى. وهذه صورة من [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/).
- **احمِ المفاتيح الخاصة.** ولّدها على عبء العمل، وأبقها في الذاكرة أو وحدة تخزين tmpfs، ولا تضعها في الصور أو Git أبدًا. وتنتمي مفاتيح السلطة طويلة العمر إلى وحدة أمن عتادية، مُدارة عبر [إدارة الأسرار](../إدارة-الأسرار/).
- **راقب الانتهاء.** صدّر العمر المتبقي لكل شهادة مقياسًا وأطلق إنذارًا قبل بلوغه الصفر بوقت كافٍ.
- **اختبر مسارات الإخفاق.** ينبغي أن تثبت اختبارات التكامل رفض انعدام الشهادة، والشهادة المنتهية، والشهادة من سلطة أخرى، والهوية الصالحة غير المفوضة كلها.

## استخدامات معروفة

- يفعّل Istio وLinkerd نمط mTLS بين أعباء العمل في الشبكة تلقائيًا، مصدرين شهادات أعباء العمل ومدوّرينها عبر سلطاتهما الخاصة.
- يعرّف SPIFFE صيغة هوية أعباء عمل قياسية (معرّفات SPIFFE وSVIDs)، وSPIRE تنفيذه المرجعي.
- يدعم وكيل Envoy التحقق من شهادات العملاء، ومطابقة الأسماء البديلة، وتمرير تفاصيل شهادة العميل إلى المنبع.
- تدعم خدمتا Amazon API Gateway وAzure API Management نمط TLS المتبادل لمصادقة العملاء على الواجهات البرمجية العامة.
- يستخدم Kubernetes نفسه شهادات العملاء لمصادقة kubelet والمسؤولين لدى خادم الواجهة البرمجية.

## أنماط ذات صلة

- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): النموذج الأوسع؛ وmTLS آليته المعتادة لمصادقة أعباء العمل.
- [شبكة الخدمات](../شبكة-الخدمات/): تنقل mTLS، وتدوير الشهادات، والسياسة القائمة على الهوية خارج كود التطبيق.
- [الحاوية الجانبية](../الحاوية-الجانبية/): شكل النشر الذي تستخدمه الشبكة لإنهاء mTLS وبدئه بجانب كل عبء عمل.
- [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/): اعتماد حامل أبسط دون إثبات حيازة؛ جيد للمستهلكين العامين، وأضعف للثقة الداخلية.
- [رمز الوصول](../رمز-الوصول/): يحمل سياق المستخدم والنطاق عبر قناة mTLS، مربوطًا اختياريًا بالشهادة حسب RFC 8705.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): إنهاء mTLS العميل عند الطرف وتمرير الهوية المتحقق منها.
- [إدارة الأسرار](../إدارة-الأسرار/): تحمي مفاتيح السلطة والمفاتيح الخاصة طويلة العمر النادرة التي لا تستطيع تجنبها.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): سبب ربط السياسة كل هوية بأضيق مجموعة مسارات.

## المراجع وقراءات إضافية

- B. Campbell وJ. Bradley وN. Sakimura وT. Lodderstedt، «OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens»، RFC 8705، IETF، 2020. <https://www.rfc-editor.org/rfc/rfc8705>
- E. Rescorla، «The Transport Layer Security (TLS) Protocol Version 1.3»، RFC 8446، IETF، 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- D. Cooper وآخرون، «Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile»، RFC 5280، IETF، 2008. <https://www.rfc-editor.org/rfc/rfc5280>
- Scott Rose وOliver Borchert وStu Mitchell وSean Connelly، *Zero Trust Architecture*، NIST SP 800-207، 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- مشروع SPIFFE، «SPIFFE Overview». <https://spiffe.io/docs/latest/spiffe-about/overview/>
- توثيق Istio، مفاهيم «Security». <https://istio.io/latest/docs/concepts/security/>
- OWASP Cheat Sheet Series، «Transport Layer Security Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html>
- Amazon Web Services، «Mutual TLS authentication for REST APIs in API Gateway». <https://docs.aws.amazon.com/apigateway/latest/developerguide/rest-api-mutual-tls.html>
- توثيق Envoy، نظرة معمارية عامة على «TLS». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/security/ssl>
- ويكيبيديا، «Mutual authentication». <https://en.wikipedia.org/wiki/Mutual_authentication>
