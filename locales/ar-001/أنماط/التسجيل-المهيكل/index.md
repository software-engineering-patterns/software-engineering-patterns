---
title: التسجيل المهيكل
slug: التسجيل-المهيكل
category: devops
kind: pattern
summary: أصدر كل حدث سجل سجلًا قابلًا للقراءة آليًا من حقول مسماة، بأسماء متسقة وسياق مرفق، بدلًا من جملة نصية حرة.
aliases:
  - التسجيل المهيكل
  - التسجيل الدلالي
  - الأحداث المهيكلة
  - Structured Logging
  - Semantic logging
  - Structured events
tags:
  - observability
  - logging
  - opentelemetry
  - operations
related:
  - تجميع-السجلات
  - التتبع-الموزع
  - معرّف-الارتباط
  - مقاييس-التطبيق
  - تتبع-الاستثناءات
  - مسار-التدقيق
  - هيكل-الخدمات-المصغرة
---
# التسجيل المهيكل

## ملخص

يكتب التسجيل المهيكل كل حدث سجل سجلًا من حقول مفتاح وقيمة، عادةً كائن JSON واحدًا في كل سطر، بدلًا من جملة منسقة. تبقى الرسالة قصيرة وثابتة («payment declined»)، وتصبح التفاصيل المتغيرة حقولًا مسماة ذات أنواع (`order.id`، و`amount_cents`، و`decline_code`، و`trace_id`). فتستطيع الآلات حينئذ ترشيح السجلات، وتجميعها، وحساب مجاميعها بموثوقية، ويحصل البشر مع ذلك على رسالة مقروءة.

## أسماء أخرى

التسجيل الدلالي (Semantic logging)، والأحداث المهيكلة (Structured events)، أو «الأحداث العريضة» (wide events) حين يحمل كل سجل عمدًا حقولًا كثيرة. والتسجيل بقوالب الرسائل (كما في Serilog) شكل منه يحتفظ بقالب مقروء للبشر ويلتقط العناصر النائبة حقولًا.

## الغرض

جعل كل حدث سجل قابلًا للاستعلام بخصائصه، بأسماء حقول متسقة عبر الخدمات، حتى تستطيع السجلات الإجابة عن أسئلة دقيقة دون تحليل نصي هش.

## المشكلة

تسجّل خدمة طلبات هكذا:

```text
2026-11-03 14:05:12 ERROR Order 81723 failed for customer c-4471 (3 lines): PaymentDeclined: insufficient funds
2026-11-03 14:05:13 INFO Placed order #81724 for c-9012 in 182ms
```

يسأل مدير منتج كم طلبًا فشل أمس لعدم كفاية الرصيد، مقسمة حسب عدد البنود. فتكتب تعبيرًا نمطيًا يستخرج معرّف الطلب، والعميل، وعدد البنود، والسبب من السطر الأول. ويعمل إلى أن يغيّر أحدهم الرسالة إلى «Order 81725 could not be placed»، أو إلى أن يسجّل فريق المدفوعات «declined (insufficient_funds)» في خدمة أخرى. ويستخدم السطر الثاني `#` قبل معرّف الطلب ويضع المدة في النهاية، فيحتاج السؤال نفسه عن الكمون تعبيرًا نمطيًا مختلفًا. والطوابع الزمنية بلا منطقة زمنية.

يصبح كل سؤال مشروع تحليل، ويكسر كل تغيير في الصياغة بصمت اللوحات والإنذارات التي تعتمد على النص. وفي الأثناء، لا يستطيع نظام [تجميع السجلات](../تجميع-السجلات/) الذي تدفع ثمنه أن يقدم إلا بحثًا بالنص الكامل في جمل.

## السياق والقوى المؤثرة

- **البشر والآلات كلاهما يقرأ السجلات.** يريد الناس رسالة مقروءة أثناء الحادثة؛ وتريد الأدوات حقولًا مستقرة للترشيح والعد.
- **عبارات السجل تتغير باستمرار.** يعيد المطورون صياغة الرسائل بحرية، وهو ما يكسر أي شيء يحللها.
- **السياق مبعثر.** يعرف معالج الطلب معرّف الأثر والمستخدم؛ ويعرف المستودع على عمق ثلاثة استدعاءات توقيت SQL. وينبغي أن يحمل كل سطر سجل الاثنين دون تمرير المعاملات في كل مكان.
- **الاتساق يمتد عبر الفرق.** وجود `orderId`، و`order_id`، و`order.id` في ثلاث خدمات يجعل الاستعلامات عبر الخدمات بائسة.
- **الحجم والكلفة مهمان.** إضافة الحقول تزيد البايتات؛ وتركها يفرض لاحقًا تخمينًا مكلفًا.
- **البيانات الحساسة تختبئ في السياق.** تلتقط الأساليب العامة من نوع «سجّل كل شيء عن الطلب» كلمات المرور، والرموز، و[البيانات الشخصية](https://en.wikipedia.org/wiki/Personal_data).

## الحل

عامل حدث السجل بيانات، لا نثرًا. لكل حدث:

- **رسالة ثابتة** («المتن» أو body) تسمي ما حدث، دون قيم مُقحمة.
- **طابع زمني** بتوقيت UTC بدقة دون الثانية، و**درجة خطورة** باسم ورقم معًا.
- **سمات**: حقول مسماة ذات أنواع لكل ما هو متغير في الحدث.
- **سياق**: حقول موروثة من النطاق المحيط، مثل معرّفات الأثر والامتداد من [التتبع الموزع](../التتبع-الموزع/)، ومعرّف الطلب، والمستأجر، والعملية.
- **مورد**: حقول تصف المُصدِر، مثل اسم الخدمة، وإصدارها، والبيئة، والمضيف.

يضفي OpenTelemetry Logs Data Model صفة رسمية على هذا الشكل بحقول مسماة Timestamp، وSeverityText، وSeverityNumber، وBody، وAttributes، وResource، وTraceId، وSpanId. وتبنّيه، أو مخطط مثل Elastic Common Schema، يعطيك مفردات مشتركة عبر اللغات والفرق.

المشاركون:

- **المسجّل**: الواجهة البرمجية التي يستدعيها كود التطبيق، وتقبل رسالة وخريطة حقول.
- **السياق المربوط**: حقول مرفقة بنسخة مسجّل («مسجّل ابن») أو بالتنفيذ اللاتزامني الحالي، تُدمج في كل حدث آليًا.
- **المسلسِل**: يحوّل الأخطاء، والتواريخ، وكائنات النطاق إلى أشكال حقول مستقرة، وينقّح المفاتيح الحساسة.
- **المصبّ**: يكتب السجل المرمّز، عادةً سطر JSON واحدًا إلى المخرج القياسي، ليجمعه وكيل.
- **المخطط**: أسماء الحقول وأنواعها المتفق عليها، تُفرض بالاصطلاح، أو مراجعة الكود، أو قواعد الفحص.

التسجيل المهيكل يتعلق بشكل كل حدث عند المصدر. و[تجميع السجلات](../تجميع-السجلات/) يتعلق بوجهة الأحداث وكيفية تخزينها. وهما مستقلان، لكن كلًّا منهما يجعل الآخر أعلى قيمة بكثير.

## البنية

```mermaid
flowchart LR
    H[Request handler] -->|binds trace_id, order.id| CTX[Async context]
    H --> CL[Child logger<br/>component=checkout]
    R[Repository deeper in call stack] --> CL2[Child logger<br/>component=inventory-client]
    CL --> E[Event builder]
    CL2 --> E
    CTX --> E
    RES[Resource: service.name, version, env] --> E
    E --> SER[Serialize errors, redact keys]
    SER --> OUT[One JSON line on stdout]
    OUT --> AGG[Collector and log store]
```

يربط معالج الطلب الحقول الخاصة بنطاق الطلب بالسياق اللاتزامني مرة واحدة. وينشئ كل مكون مسجّلًا ابنًا بحقوله الثابتة. وحين يسجّل أي كود، يدمج باني الحدث حقول المورد، وحقول السياق، وحقول المسجّل، وسمات موقع الاستدعاء، ويسلسل الأخطاء بشكل معياري، ويكتب سطر JSON واحدًا. ولا تحلل الأدوات اللاحقة جملة أبدًا؛ بل تقرأ حقولًا.

## مثال

في الإنتاج تستخدم عادةً مكتبة راسخة مثل pino لـNode.js؛ فهي تطبق هذا النمط بأداء ممتاز. ويُظهر المسجّل المدمج أدناه الآليات الأساسية في Node.js مع TypeScript: مستويات خطورة بأرقام خطورة OpenTelemetry، ومسجّلات أبناء، وسياق طلب محمول عبر `await` بواسطة `AsyncLocalStorage`، وسلسلة الأخطاء، والتنقيح المبني على المفاتيح.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

type Level = "debug" | "info" | "warn" | "error";
type Fields = Readonly<Record<string, unknown>>;

// Severity numbers from the OpenTelemetry Logs Data Model.
const SEVERITY: Record<Level, number> = { debug: 5, info: 9, warn: 13, error: 17 };
const SENSITIVE_KEY = /(password|authorization|token|secret|card_number|cvv)/i;

const logContext = new AsyncLocalStorage<Fields>();

export function withLogContext<T>(fields: Fields, work: () => T): T {
  return logContext.run({ ...logContext.getStore(), ...fields }, work);
}

function serializeValue(key: string, value: unknown): Fields {
  if (SENSITIVE_KEY.test(key)) return { [key]: "[REDACTED]" };
  if (value instanceof Error) {
    return {
      "exception.type": value.name,
      "exception.message": value.message,
      "exception.stacktrace": value.stack,
    };
  }
  if (value instanceof Date) return { [key]: value.toISOString() };
  return value === undefined ? {} : { [key]: value };
}

export class Logger {
  constructor(
    private readonly bound: Fields,
    private readonly minLevel: Level = "info",
    private readonly sink: (line: string) => void = (line) => process.stdout.write(`${line}\n`),
  ) {}

  child(fields: Fields): Logger {
    return new Logger({ ...this.bound, ...fields }, this.minLevel, this.sink);
  }

  debug(message: string, fields?: Fields): void { this.emit("debug", message, fields); }
  info(message: string, fields?: Fields): void { this.emit("info", message, fields); }
  warn(message: string, fields?: Fields): void { this.emit("warn", message, fields); }
  error(message: string, fields?: Fields): void { this.emit("error", message, fields); }

  private emit(level: Level, message: string, fields: Fields = {}): void {
    if (SEVERITY[level] < SEVERITY[this.minLevel]) return;
    const attributes = Object.entries(fields).reduce<Record<string, unknown>>(
      (acc, [key, value]) => Object.assign(acc, serializeValue(key, value)),
      {},
    );
    const record = {
      ...this.bound,
      ...logContext.getStore(),
      ...attributes,
      // Reserved fields last so call sites cannot overwrite them.
      timestamp: new Date().toISOString(),
      level,
      severity_number: SEVERITY[level],
      message,
    };
    this.sink(JSON.stringify(record));
  }
}
```

تنشئ خدمة الطلبات مسجّلًا جذريًا واحدًا عند الإقلاع، وتربط سياق الطلب في المعالج، وتسجّل من أي مكان تحته:

```typescript
interface OrderLine { sku: string; quantity: number }
interface PlaceOrderRequest { orderId: string; customerId: string; traceId: string; lines: OrderLine[] }

class PaymentDeclinedError extends Error {
  constructor(public readonly declineCode: string) {
    super(`payment declined: ${declineCode}`);
    this.name = "PaymentDeclinedError";
  }
}

declare function reserve(sku: string, quantity: number): Promise<void>;
declare function charge(orderId: string, customerId: string): Promise<void>;

const rootLogger = new Logger({
  "service.name": "order-service",
  "service.version": "3.12.0",
  "deployment.environment": "production",
});

async function reserveInventory(lines: readonly OrderLine[]): Promise<void> {
  const log = rootLogger.child({ component: "inventory-client" });
  for (const line of lines) {
    log.debug("reserving line", { sku: line.sku, quantity: line.quantity }); // dropped at info level
    await reserve(line.sku, line.quantity);
  }
  log.info("inventory reserved", { "order.line_count": lines.length }); // still carries trace_id and order.id
}

export async function placeOrder(request: PlaceOrderRequest): Promise<void> {
  await withLogContext({ trace_id: request.traceId, "order.id": request.orderId }, async () => {
    const log = rootLogger.child({ component: "checkout" });
    const startedAt = performance.now();
    log.info("order received", { "customer.id": request.customerId, "order.line_count": request.lines.length });

    try {
      await reserveInventory(request.lines);
      await charge(request.orderId, request.customerId);
      log.info("order placed", { duration_ms: Math.round(performance.now() - startedAt) });
    } catch (error) {
      log.error("order placement failed", {
        error,
        decline_code: error instanceof PaymentDeclinedError ? error.declineCode : undefined,
        "order.line_count": request.lines.length,
        duration_ms: Math.round(performance.now() - startedAt),
      });
      throw error;
    }
  });
}
```

ينتج الدفع المرفوض الآن سطرًا مثل هذا (ملفوفًا هنا للقراءة):

```json
{"service.name":"order-service","service.version":"3.12.0","deployment.environment":"production",
 "component":"checkout","trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","order.id":"81723",
 "exception.type":"PaymentDeclinedError","exception.message":"payment declined: insufficient_funds",
 "exception.stacktrace":"PaymentDeclinedError: payment declined: ...","decline_code":"insufficient_funds",
 "order.line_count":3,"duration_ms":412,"timestamp":"2026-11-03T14:05:12.381Z","level":"error","severity_number":17,
 "message":"order placement failed"}
```

يصبح سؤال مدير المنتج استعلامًا: `message = "order placement failed" AND decline_code = "insufficient_funds"`، مجمّعًا حسب `order.line_count`. وإعادة صياغة الرسالة في الكود الآن تغيير مرئي لثابت، والحقول التي تعتمد عليها الاستعلامات تبقى في مكانها. ولاحظ كيف سجّلت `reserveInventory` الحقلين `trace_id` و`order.id` دون أن تستلمهما معاملات؛ فقد حملهما السياق اللاتزامني.

## متى تستخدمه

- تُشحن السجلات إلى مخزن مركزي ويُبحث فيها، أو تُرشّح، أو تُجمّع بالأدوات بدلًا من قراءتها في طرفية فقط.
- تسجّل أكثر من خدمة أو فريق، وتريد أن تعمل الاستعلامات عبر الخدمات.
- تريد الانتقال من أثر، أو إنذار، أو تقرير خطأ إلى أحداث السجل الدقيقة لذلك الطلب.
- تشتق أعدادًا، أو لوحات، أو إنذارات من أحداث السجل وتحتاجها أن تنجو من إعادة صياغة الرسائل.
- تحتاج تنقيحًا موثوقًا، لأن الحقول الحساسة أسهل في الإزالة بالمفتاح منها بمطابقة الأنماط في الجمل.

## متى لا تستخدمه

- لأداة سطر أوامر قصيرة العمر قارئها الوحيد هو من يشغّلها؛ فالنص البسيط الودود أفضل، وإن كان العلم `--json` إضافة لطيفة.
- حين يخدمك مقياس بشكل أفضل. إن كنت لا تفعل بالحدث إلا عدّه، فعدّاد من [مقاييس التطبيق](../مقاييس-التطبيق/) أرخص من ملايين السجلات المهيكلة.
- بديلًا عن [مسار التدقيق](../مسار-التدقيق/). السجلات المهيكلة ملائمة للأسئلة الشبيهة بالتدقيق لكنها تفتقر إلى ضمانات المتانة، والسلامة، والاحتفاظ التي يحتاجها الامتثال.
- لتفريغ أجسام الطلبات أو الاستجابات كاملة «احتياطًا». فالهيكلة لا تجعل التسجيل بالجملة رخيصًا أو آمنًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ترشيح، وتجميع، وحساب مجاميع موثوق بالحقل | المخرجات الخام أقل لطفًا في القراءة دون منسّق |
| لم تعد إعادة صياغة الرسائل تكسر اللوحات | يتطلب اتفاقًا على أسماء الحقول عبر الفرق |
| يُرفق السياق (معرّف الأثر، والمستأجر) آليًا | السجلات أكبر من الأسطر النصية المقتضبة |
| انتقالات نظيفة بين السجلات، والآثار، والأخطاء | من السهل الإفراط في تسجيل حقول عالية التعدد أو حساسة |
| التنقيح بالمفتاح بسيط ويُعتمد عليه | تضيف السلسلة بعض كلفة المعالج على المسارات الساخنة |

التوتر المحوري بين الثراء والانضباط. يغريك التسجيل المهيكل بإرفاق كل شيء، والأحداث العريضة ذات الحقول الكثيرة كثيرًا ما تكون بالضبط ما تحتاجه لتصحيح إخفاق غير مألوف. لكن الحقول غير المنضبطة تنتج أسماء غير متسقة، وتخزينًا متضخمًا، وبيانات شخصية مسرّبة. والحل مخطط مشترك صغير للحقول الشائعة (الخدمة، والأثر، والطلب، والمستخدم أو المستأجر، والخطأ)، وعادة مراجعة للحقول الجديدة، وتنقيح مفروض في المسجّل نفسه، وحرية للفرق في إضافة حقول النطاق تحت فضاء أسمائها الخاص.

## ملاحظات التنفيذ

- **أبقِ الرسائل ثابتة.** ضع البيانات المتغيرة في حقول. وتستطيع قواعد الفحص التنبيه إلى القوالب النصية الممررة رسالةً.
- **استخدم مكتبة راسخة.** تتعامل pino، وSerilog، و`log/slog` في Go، وstructlog في Python، وLogback مع مرمّز JSON كلها جيدًا مع الأداء، والسلسلة، والمستويات.
- **تبنّ اصطلاح تسمية.** تستخدم الاصطلاحات الدلالية لـOpenTelemetry أسماء منقطة مثل `service.name` و`exception.message`؛ اختر اصطلاحًا واحدًا وطبقه في كل مكان.
- **احمل السياق ضمنيًا.** استخدم `AsyncLocalStorage` في Node.js، أو النطاقات في Serilog وMicrosoft.Extensions.Logging، أو مسجّلات مربوطة بالسياق في غيرها، حتى لا يعتمد السياق على تمرير كل دالة لمسجّل.
- **اربط بالآثار.** ضمّن `trace_id` و`span_id` في كل حدث؛ وتستطيع جسور السجلات في OpenTelemetry فعل ذلك آليًا.
- **سلسل الأخطاء باتساق.** النوع، والرسالة، والمكدس في حقول ثابتة تتيح لـ[تتبع الاستثناءات](../تتبع-الاستثناءات/) والاستعلامات تجميع الإخفاقات بشكل صحيح.
- **نسّق للبشر محليًا.** أصدر JSON دائمًا، ومرّره عبر منسّق في التطوير بدلًا من تبديل الصيغ حسب البيئة.
- **اختبر الشكل.** احقن المصبّ، كما يفعل المثال، وتحقق من السجلات المحللة في اختبارات الوحدة للأحداث المهمة.

## استخدامات معروفة

- توفر pino، وwinston، وBunyan تسجيلًا مهيكلًا بصيغة JSON لـNode.js.
- نشر Serilog قوالب الرسائل مع الخصائص الملتقطة في .NET، ويدعم Microsoft.Extensions.Logging التسجيل المهيكل عبر قوالب الرسائل والنطاقات.
- أضافت Go الحزمة `log/slog` للتسجيل المهيكل إلى مكتبتها القياسية في Go 1.21.
- مكتبة structlog في Python وLogback في Java مع مرمّزات JSON شائعتان في منظومتيهما.
- يعرّف OpenTelemetry Logs Data Model وElastic Common Schema مخططات حقول مشتركة يستخدمها مورّدون كثيرون.
- يتضمن بروتوكول syslog (RFC 5424) عنصر STRUCTURED-DATA، وهو شكل معيّر مبكر لحقول السجل المهيكلة.

## أنماط ذات صلة

- [تجميع السجلات](../تجميع-السجلات/): يجمع الأحداث المهيكلة مركزيًا؛ ويقرر التسجيل المهيكل كيف يبدو كل حدث.
- [التتبع الموزع](../التتبع-الموزع/): يوفر معرّفات الأثر والامتداد التي تحملها الأحداث المهيكلة للربط.
- [معرّف الارتباط](../معرّف-الارتباط/): أحد أهم الحقول التي تُربط في سياق التسجيل.
- [مقاييس التطبيق](../مقاييس-التطبيق/): الأداة الأفضل حين لا تحتاج إلا الأعداد والمعدلات.
- [تتبع الاستثناءات](../تتبع-الاستثناءات/): يعتمد على حقول أخطاء مسلسلة باتساق.
- [مسار التدقيق](../مسار-التدقيق/): ضمان أقوى لسجلات الأحداث الحرجة للأعمال.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): مكان جيد لتوحيد المسجّل، والمخطط، وربط السياق لكل خدمة.

## المراجع وقراءات إضافية

- OpenTelemetry، مواصفة «Logs Data Model». <https://opentelemetry.io/docs/specs/otel/logs/data-model/>
- OpenTelemetry، مفاهيم «Logs». <https://opentelemetry.io/docs/concepts/signals/logs/>
- OpenTelemetry، «Semantic Conventions». <https://opentelemetry.io/docs/specs/semconv/>
- Elastic، «Elastic Common Schema (ECS) Reference». <https://www.elastic.co/guide/en/ecs/current/index.html>
- Jonathan Amsterdam، «Structured Logging with slog»، The Go Blog، 2023. <https://go.dev/blog/slog>
- Microsoft، «Logging in C#»، توثيق .NET. <https://learn.microsoft.com/en-us/dotnet/core/extensions/logging/overview>
- توثيق pino. <https://getpino.io/>
- توثيق Node.js، «Asynchronous context tracking». <https://nodejs.org/api/async_context.html>
- OWASP، «Logging Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- Charity Majors وLiz Fong-Jones وGeorge Miranda، *Observability Engineering*، O'Reilly، 2022.
- Wikipedia، «Logging (computing)». <https://en.wikipedia.org/wiki/Logging_(computing)>
