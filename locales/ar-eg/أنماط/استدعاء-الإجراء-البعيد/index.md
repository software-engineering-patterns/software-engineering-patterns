---
title: استدعاء الإجراء البعيد
slug: استدعاء-الإجراء-البعيد
category: enterprise-integration
kind: pattern
summary: ادمج التطبيقات بالسماح لأحدها باستدعاء إجراء يكشفه آخر وانتظار نتيجته، كما لو كان الاستدعاء محليًا.
aliases:
  - استدعاء الإجراءات عن بعد
  - الاستدعاء الإجرائي البعيد
  - Remote Procedure Invocation
  - Remote Procedure Call
  - RPC
tags:
  - integration-styles
  - synchronous
  - eip
  - distributed-systems
related:
  - المراسلة
  - قاعدة-البيانات-المشتركة
  - نقل-الملفات
  - الطلب-والرد
  - الوكيل
  - قاطع-الدائرة
  - المهلة
  - مفتاح-عدم-التكرار
---
# استدعاء الإجراء البعيد

## ملخص

يتيح استدعاء الإجراءات عن بعد لتطبيق أن يطلب من آخر فعل شيء وينتظر الإجابة. يكشف التطبيق المالك عمليات، لا بيانات؛ ويستدعيها المستدعي عبر الشبكة من خلال بديل عميل يبدو كدالة عادية. وهو أكثر أساليب التكامل ألفة، لأنه يعيد استخدام نموذج البرمجة الذي يعرفه الجميع مسبقًا، وتلك الألفة قوته وفخه معًا.

## أسماء أخرى

الاستدعاء الإجرائي البعيد ([RPC](https://en.wikipedia.org/wiki/Remote_procedure_call)). وتُسمّى المتغيرات كائنية التوجه استدعاء الطرق عن بعد، أو الكائنات الموزعة، أو الخدمات البعيدة. وواجهات HTTP البرمجية بأسلوب الطلب والاستجابة، وgRPC، وSOAP، وJSON-RPC كلها أشكال حديثة للنمط نفسه.

## الغرض

تمكين تطبيق من استخدام وظائف تطبيق آخر وبياناته باستدعاء عملياته مباشرة وتزامنيًا، بينما يُبقي المالك بياناته وقواعد عمله مغلفة خلف تلك العمليات.

## المشكلة

يحتاج الدفع في متجر إلكتروني حجز المخزون قبل أخذ الدفعة. ويعيش المخزون في تطبيق الجرد، الذي يملكه فريق آخر. وتصدير مستويات المخزون ملفًا ليليًا قديم جدًا: بحلول المساء، يكون نصف الأصناف «المتاحة» قد نفد. وقراءة قاعدة بيانات الجرد مباشرة ستنجح اليوم، لكن فريق الجرد سيفقد القدرة على تغيير مخططه، وسيضطر الدفع إلى إعادة تطبيق قواعد الحجز (مخزون الأمان، والتخصيص لكل مستودع، والحجوزات للشراء والاستلام من المتجر) الموجودة مسبقًا في شيفرة الجرد.

ما يريده الدفع فعلًا قول «احجز وحدتين من KETTLE-1 للطلب 8812» واستعادة «محجوز، الحجز R-551، ينتهي خلال 15 دقيقة» أو «لا يكفي المخزون». يريد أن يطلب من مالك البيانات أداء العملية، ويريد الإجابة قبل الانتقال إلى الدفع.

## السياق والقوى المؤثرة

- **التغليف.** ينبغي أن يحمي التطبيق المالك بياناته وقواعده. وينبغي أن يعتمد المستدعون على العمليات، لا على الجداول.
- **الفورية.** تحتاج تفاعلات كثيرة إجابة الآن: سعرًا، أو تفويضًا، أو حجزًا. ولا يستطيع المستدعي المتابعة بدونها.
- **الألفة.** يعرف المطورون كيف يستدعون الدوال. والنموذج الذي يبدو كاستدعاء دالة سريع التبني.
- **الشبكة ليست استدعاء دالة.** قد تكون الاستدعاءات البعيدة بطيئة، وتخفق في منتصفها، وتنتهي مهلتها دون إخبارك هل حدثت، وتخفق بطرق لا يخفق بها الاستدعاء المحلي أبدًا. هذه [مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- **الاقتران الزمني.** يجب أن يكون التطبيقان كلاهما عاملين وسليمين في اللحظة نفسها لينجح الاستدعاء.
- **الثرثرة.** الواجهات المصممة ككائنات محلية (مُستخرِجات صغيرة كثيرة) تصبح بطيئة بشكل مؤلم حين يعبر كل استدعاء شبكة.
- **تطور العقد.** توقيعات العمليات عقد مشترك؛ وتغييرها يتطلب عناية من الطرفين.

## الحل

ينشر التطبيق المالك مجموعة إجراءات بواجهة معرّفة، عادةً في [لغة وصف واجهات](https://en.wikipedia.org/wiki/Interface_description_language) مثل Protocol Buffers، أو OpenAPI، أو WSDL. ويستدعي المستدعون إجراءً بإرسال طلب يحتوي اسم العملية والوسائط؛ وينفّذه المزوّد ويرسل نتيجة أو خطأ. وتولّد الأدوات بديل عميل ([الوكيل](../الوكيل/) بعيدًا) حتى يبدو الاستدعاء، في الشيفرة، كطريقة على كائن محلي.

المشاركون:

- **العميل**: التطبيق الذي يحتاج إنجاز شيء.
- **بديل العميل**: يرتّب الوسائط، ويرسل الطلب، وينتظر، ويفك ترتيب الاستجابة أو الخطأ. وهو حيث تنتمي المهل، وإعادات المحاولة، والمصادقة.
- **النقل**: HTTP/1.1، أو HTTP/2، أو بروتوكول آخر يحمل الطلب والاستجابة.
- **هيكل الخادم أو الموزِّع**: يتلقى الطلبات، ويجد الإجراء، ويفك ترتيب الوسائط، ويستدعيه.
- **تطبيق الخدمة**: منطق عمل المالك، الذي يحتفظ بالتحكم الحصري في بياناته.
- **عقد الواجهة**: العمليات، وأنواع وسائطها ونتائجها، ورموز أخطائها.

الفرق الأساسي عن [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/) ما يُشارَك: السلوك بدلًا من البيانات. والفرق الأساسي عن [المراسلة](../المراسلة/) الزمن: ينتظر المستدعي، ويجب أن يكون الطرفان عاملين معًا. وتستطيع المراسلة أيضًا حمل طلب ورده، كنمط [الطلب والرد](../الطلب-والرد/)، لكن هناك يبقى الطلب آمنًا في قناة إن كان المزوّد متعطلًا؛ ومع استدعاء الإجراءات عن بعد، يخفق.

## البنية

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant S as Client stub
    participant D as Dispatcher
    participant I as Inventory service
    C->>S: reserve({sku, quantity, orderId})
    S->>D: POST /rpc {"method":"reserve", "params":...}
    D->>I: reserve(params)
    I-->>D: Reservation
    D-->>S: {"result": {...}}
    S-->>C: Promise resolves with Reservation
    Note over S,D: On timeout the client cannot know whether reserve ran
```

يتحدث العميل إلى بديل يطبّق الواجهة نفسها للخدمة. ويحوّل البديل الاستدعاء إلى طلب، ويحوّله الموزِّع عائدًا إلى استدعاء، وتسافر النتيجة المسار نفسه عكسيًا. والملاحظة في المخطط الجزء الذي يخفيه وهم الاستدعاء المحلي: حين تضيع الاستجابة، لا يعرف العميل هل حدثت العملية، فيجب أن تكون العمليات التي تغيّر الحالة آمنة التكرار.

## مثال

يستخدم هذا المثال [JSON-RPC](https://en.wikipedia.org/wiki/JSON-RPC) 2.0 عبر HTTP لإبقاء الأجزاء المتحركة مرئية؛ وسيبدو gRPC أو واجهة HTTP برمجية محددة الأنواع نفسه من جانب المستدعي. تُشارَك الواجهة نوعًا في TypeScript، ويُولَّد بديل العميل وقت التشغيل بـ`Proxy`، ويفرض البديل مهلة ويحوّل الأخطاء البعيدة إلى استثناءات محددة الأنواع.

```typescript
// contract.ts: shared by client and server, the "interface description"
export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(request: { orderId: string; sku: string; quantity: number }): Promise<Reservation>;
  release(request: { reservationId: string }): Promise<{ released: boolean }>;
}

export const RpcErrorCodes = { OutOfStock: 1001, MethodNotFound: -32601, InternalError: -32603 } as const;

export interface JsonRpcRequest { jsonrpc: "2.0"; id: number; method: string; params: unknown }
export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: number; result: unknown }
  | { jsonrpc: "2.0"; id: number; error: { code: number; message: string; data?: unknown } };

export class RemoteError extends Error {
  constructor(public readonly code: number, message: string, public readonly data?: unknown) {
    super(message);
    this.name = "RemoteError";
  }
}
```

بديل العميل:

```typescript
type Remote<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => Promise<infer R> ? (...args: A) => Promise<R> : never;
};

export function createRpcClient<T extends object>(
  endpoint: string,
  options: { timeoutMs: number; token: string },
): Remote<T> {
  let nextId = 1;
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      // Without this guard, awaiting the client would treat it as a thenable.
      if (typeof method !== "string" || method === "then") return undefined;
      return async (params: unknown) => {
        const request: JsonRpcRequest = { jsonrpc: "2.0", id: nextId++, method, params };
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${options.token}` },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(options.timeoutMs),
        });
        if (!response.ok) throw new RemoteError(response.status, `HTTP ${response.status} calling ${method}`);
        const body = (await response.json()) as JsonRpcResponse;
        if ("error" in body) throw new RemoteError(body.error.code, body.error.message, body.error.data);
        return body.result;
      };
    },
  });
}
```

يوزّع جانب الخادم الطلبات على كائن تطبيق عادي، فيكتب فريق الجرد شيفرة عمل بسيطة:

```typescript
import { createServer } from "node:http";

export function createDispatcher<T extends object>(service: T) {
  return async (request: JsonRpcRequest): Promise<JsonRpcResponse> => {
    const handler = (service as Record<string, unknown>)[request.method];
    const isPublished = request.method !== "constructor" && Object.hasOwn(Object.getPrototypeOf(service), request.method);
    if (typeof handler !== "function" || !isPublished) {
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.MethodNotFound, message: "method not found" } };
    }
    try {
      const result: unknown = await handler.call(service, request.params);
      return { jsonrpc: "2.0", id: request.id, result };
    } catch (error) {
      if (error instanceof RemoteError) {
        return { jsonrpc: "2.0", id: request.id, error: { code: error.code, message: error.message, data: error.data } };
      }
      console.error(error);
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.InternalError, message: "internal error" } };
    }
  };
}

class InventoryServiceImpl implements InventoryService {
  // Reservations are keyed by orderId and sku, so a retried call returns the original reservation.
  private readonly reservations = new Map<string, Reservation>();
  private readonly available = new Map<string, number>([["KETTLE-1", 40]]);

  async reserve(req: { orderId: string; sku: string; quantity: number }): Promise<Reservation> {
    const key = `${req.orderId}:${req.sku}`;
    const existing = this.reservations.get(key);
    if (existing) return existing;
    const onHand = this.available.get(req.sku) ?? 0;
    if (onHand < req.quantity) {
      throw new RemoteError(RpcErrorCodes.OutOfStock, "out of stock", { sku: req.sku, available: onHand });
    }
    this.available.set(req.sku, onHand - req.quantity);
    const reservation: Reservation = {
      reservationId: crypto.randomUUID(),
      sku: req.sku,
      quantity: req.quantity,
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    this.reservations.set(key, reservation);
    return reservation;
  }

  async release(req: { reservationId: string }): Promise<{ released: boolean }> {
    for (const [key, r] of this.reservations) {
      if (r.reservationId === req.reservationId) {
        this.reservations.delete(key);
        this.available.set(r.sku, (this.available.get(r.sku) ?? 0) + r.quantity);
        return { released: true };
      }
    }
    return { released: false };
  }
}

const dispatch = createDispatcher(new InventoryServiceImpl());
createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const reply = await dispatch(JSON.parse(Buffer.concat(chunks).toString("utf8")) as JsonRpcRequest);
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
}).listen(8080);
```

ويستخدم الدفع البديل كما لو كان الجرد كائنًا محليًا، مع الاستمرار في معالجة الإخفاقات التي تجعله بعيدًا:

```typescript
const inventory = createRpcClient<InventoryService>("http://inventory.internal:8080/rpc", {
  timeoutMs: 800,
  token: process.env.INVENTORY_TOKEN ?? "",
});

export async function reserveForCheckout(orderId: string, sku: string, quantity: number) {
  try {
    return { ok: true as const, reservation: await inventory.reserve({ orderId, sku, quantity }) };
  } catch (error) {
    if (error instanceof RemoteError && error.code === RpcErrorCodes.OutOfStock) {
      return { ok: false as const, reason: "out-of-stock" };
    }
    // Timeout or network failure: the reservation may or may not exist. Retrying is safe
    // because reserve is idempotent per orderId and sku.
    throw error;
  }
}
```

الأسطر المثيرة هي التي لن يحتاجها استدعاء محلي أبدًا: مهلة، ورمز خطأ صريح لنتيجة عمل، و`reserve` متساوية القوى حتى لا تستطيع إعادة محاولة بعد إخفاق ملتبس حجز المخزون مرتين.

## متى تستخدمه

- حين يحتاج المستدعي إجابة قبل أن يستطيع المتابعة: عرض سعر، أو فحص ائتمان، أو حجز مخزون، أو تفويض.
- حين يجب أن يحتفظ التطبيق المالك بالتحكم في بياناته وقواعده، وينبغي أن يرى المستدعون عمليات لا جداول.
- حين يكون التفاعل استعلامًا أو أمرًا بحمولة صغيرة ونتيجة واضحة.
- حين يعمل الطرفان في المؤسسة نفسها، بشبكات موثوقة وأهداف توفر متقاربة.
- حين تكشف واجهة برمجية عامة لعملاء يتوقعون بروتوكول طلب واستجابة، مثل الواجهات الأمامية للويب والهاتف المحمول.

## متى لا تستخدمه

- حين لا يحتاج المستدعي النتيجة فورًا، مثلًا إرسال بريد تأكيد أو تحديث فهرس بحث. فاستخدم [المراسلة](../المراسلة/) حتى ينجو العمل من تعطل المستقبِل.
- حين تجعل سلسلة طويلة من الاستدعاءات المتزامنة توفرك حاصل ضرب توفر كل خدمة. فخمس خدمات بنسبة 99.9 بالمئة لكلٍّ تعطيك نحو 99.5 بالمئة في أحسن الأحوال.
- حين تستغرق العملية دقائق. فاستخدم [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/) أو المراسلة بدلًا من إبقاء اتصال مفتوحًا.
- حين يحتاج حدث واحد الوصول إلى تطبيقات مهتمة كثيرة. فاستدعاء كلٍّ منها تباعًا يقرن المرسل بكل مستقبِل؛ انشر حدثًا بدلًا من ذلك.
- حين تحتاج نقل بيانات بالجملة، مثل المستخرجات الليلية لملايين الصفوف. فـ[نقل الملفات](../نقل-الملفات/) أرخص.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يغلّف البيانات والقواعد خلف العمليات | يجب أن يكون المستدعي والمزوّد متاحين في الوقت نفسه |
| إجابات فورية متزامنة | يتراكم التأخير على طول سلاسل الاستدعاء |
| نموذج برمجة مألوف بأدوات قوية | يخفي أنماط إخفاق الشبكة خلف استدعاء يبدو محليًا |
| يمكن تحديد أنواع العقود وتوليد شيفرتها | تتطلب الإخفاقات الملتبسة عمليات متساوية القوى |
| سهل الاستدلال على تفاعل واحد | تؤدي الواجهات الثرثارة أداءً سيئًا عبر شبكة |
| يعمل جيدًا مع موازنات الحمل، والبوابات، والذاكرات المخبئية | إخفاقات متتالية حين تتباطأ تبعية |

التوتر المحوري بين الراحة والصدق حول الشبكة. ينجح استدعاء الإجراءات عن بعد لأن الاستدعاء البعيد يبدو كمحلي، ويخفق للسبب نفسه. وقد قدّم Jim Waldo وزملاؤه هذه الحجة في «A Note on Distributed Computing»: التأخير، والإخفاق الجزئي، والتزامن تجعل الاستدعاءات البعيدة والمحلية مختلفة جوهريًا، والواجهة التي تخفي الفرق تدعو الأخطاء. استخدم النمط، لكن صمّم الواجهات للشبكة: عمليات خشنة الحبيبات، ومهل صريحة، ورموز أخطاء محددة الأنواع، وكتابات متساوية القوى.

## ملاحظات التنفيذ

- **اضبط دائمًا مهلة.** يحتاج كل استدعاء بعيد [المهلة](../المهلة/)، وموعدًا نهائيًا ينتشر عبر الاستدعاءات اللاحقة حتى لا يواصل طلب العمل بعد أن تخلى عنه مستدعيه.
- **اجعل الكتابات متساوية القوى.** استخدم مفاتيح طبيعية أو [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) حتى تكون إعادة المحاولة بعد إخفاق ملتبس آمنة.
- **أعد المحاولة انتقائيًا.** طبّق [إعادة المحاولة](../إعادة-المحاولة/) على الأخطاء العابرة مع تراجع، ولا تطبّقها أبدًا على أخطاء العمل مثل «نفد المخزون».
- **احمِ من التبعيات البطيئة.** لُفّ الاستدعاءات في [قاطع الدائرة](../قاطع-الدائرة/) ووفّر بديلًا احتياطيًا حين يكون ذا معنى.
- **صمّم عمليات خشنة الحبيبات.** استدعاء واحد يحجز سلة كاملة يتفوق على عشرة استدعاءات يحجز كلٌّ منها بندًا.
- **أعطِ العقد إصدارات.** أضف حقولًا بدلًا من تغييرها، واحتفظ بالعمليات القديمة أثناء الترحيلات، واستخدم الأدوات (ترقيم حقول Protocol Buffers، ومقارنة OpenAPI) لالتقاط التغييرات الكاسرة.
- **لا تسرّب الداخليات.** اربط الاستثناءات الداخلية برموز أخطاء مستقرة؛ ولا ترسل تتبعات المكدس إلى المستدعين أبدًا.
- **الاختبار.** تلتقط اختبارات العقد، المشغّلة مقابل البديل والموزِّع الحقيقي كليهما، انحرافًا تفوّته اختبارات الوحدة على أي جانب.

## استخدامات معروفة

- gRPC، الذي يولّد بدائل العملاء وهياكل الخوادم من تعريفات Protocol Buffers ويعمل عبر HTTP/2.
- ONC RPC، المحدد في RFC 5531، الذي يقوم عليه نظام ملفات الشبكة (NFS).
- Java RMI، وCORBA، وخدمات ويب SOAP، أجيال سابقة للفكرة نفسها.
- JSON-RPC 2.0، المستخدم مثلًا في Language Server Protocol وكثير من واجهات عقد سلاسل الكتل البرمجية.
- أغلب واجهات HTTP البرمجية الداخلية بين الخدمات المصغرة، أيًا كان اسمها.

## أنماط ذات صلة

- [المراسلة](../المراسلة/): البديل اللاتزامني، حيث ينتظر الطلب في قناة بدلًا من الإخفاق حين يكون المستقبِل متعطلًا.
- [الطلب والرد](../الطلب-والرد/): طلب واستجابة محمولان عبر قنوات المراسلة، معطيًا تفاعلات شبيهة بـRPC دون اقتران زمني.
- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/): تشارك البيانات بدلًا من السلوك.
- [نقل الملفات](../نقل-الملفات/): يشارك البيانات بالجملة، وفق جدول.
- [الوكيل](../الوكيل/): بديل العميل وكيل بعيد للخدمة.
- [قاطع الدائرة](../قاطع-الدائرة/): يمنع مزوّدًا مخفقًا من جرّ مستدعيه معه.
- [المهلة](../المهلة/): تحد كم ينتظر المستدعي.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل الكتابات البعيدة المعادة آمنة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Remote Procedure Invocation»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EncapsulatedSynchronousIntegration.html>
- Andrew D. Birrell وBruce Jay Nelson، «Implementing Remote Procedure Calls»، *ACM Transactions on Computer Systems*، 2(1)، 1984. <https://doi.org/10.1145/2080.357392>
- Jim Waldo وGeoff Wyant وAnn Wollrath وSam Kendall، «A Note on Distributed Computing»، تقرير تقني لمختبرات Sun Microsystems، 1994.
- Chris Richardson، «Pattern: Remote Procedure Invocation (RPI)»، microservices.io. <https://microservices.io/patterns/communication-style/rpi.html>
- JSON-RPC Working Group، «JSON-RPC 2.0 Specification». <https://www.jsonrpc.org/specification>
- توثيق gRPC، «Core concepts, architecture and lifecycle». <https://grpc.io/docs/what-is-grpc/core-concepts/>
- R. Thurlow، «RPC: Remote Procedure Call Protocol Specification Version 2»، RFC 5531، 2009. <https://www.rfc-editor.org/rfc/rfc5531>
- Microsoft، «Interservice communication in microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/interservice-communication>
