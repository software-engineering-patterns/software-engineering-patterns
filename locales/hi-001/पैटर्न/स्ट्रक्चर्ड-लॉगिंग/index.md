---
title: स्ट्रक्चर्ड लॉगिंग
slug: स्ट्रक्चर्ड-लॉगिंग
category: devops
kind: pattern
summary: हर log घटना को एक free-text वाक्य के बजाय नामित fields के एक machine-पठनीय record के रूप में उत्सर्जित करें, सुसंगत नामों और संलग्न context के साथ।
aliases:
  - स्ट्रक्चर्ड लॉगिंग
  - संरचित लॉगिंग
  - अर्थगत लॉगिंग
  - संरचित घटनाएँ
  - Structured Logging
  - Semantic logging
  - Structured events
tags:
  - observability
  - logging
  - opentelemetry
  - operations
related:
  - लॉग-एग्रीगेशन
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - कोरिलेशन-आइडेंटिफ़ायर
  - एप्लिकेशन-मेट्रिक्स
  - एक्सेप्शन-ट्रैकिंग
  - ऑडिट-ट्रेल
  - माइक्रोसर्विस-चेसिस
---
# स्ट्रक्चर्ड लॉगिंग

## सारांश

Structured logging हर log घटना को एक formatted वाक्य के बजाय key-value fields के एक record के रूप में लिखता है, आमतौर पर प्रति पंक्ति एक JSON object। message छोटा और स्थिर रहता है (“payment declined”), और परिवर्तनशील विवरण नामित, typed fields बन जाते हैं (`order.id`, `amount_cents`, `decline_code`, `trace_id`)। machines फिर logs को विश्वसनीय रूप से फ़िल्टर, समूहित, और एकत्रित कर सकती हैं, और मनुष्यों को फिर भी एक पठनीय message मिलता है।

## अन्य नाम

अर्थगत लॉगिंग (Semantic logging), संरचित घटनाएँ (Structured events), या “wide events” जब हर record जानबूझकर कई fields रखता है। message-template logging (जैसे Serilog में) एक विविधता है जो एक मानव-पठनीय template रखती है और placeholders को fields के रूप में पकड़ती है।

## उद्देश्य

हर log घटना को इसके गुणों द्वारा query योग्य बनाएँ, सर्विसों में सुसंगत field नामों के साथ, ताकि logs नाज़ुक पाठ parsing के बिना सटीक प्रश्नों का उत्तर दे सकें।

## समस्या

एक order सर्विस ऐसे log करती है:

```text
2026-11-03 14:05:12 ERROR Order 81723 failed for customer c-4471 (3 lines): PaymentDeclined: insufficient funds
2026-11-03 14:05:13 INFO Placed order #81724 for c-9012 in 182ms
```

एक product manager पूछता है कि कल अपर्याप्त धनराशि के कारण कितने orders विफल हुए, पंक्तियों की संख्या द्वारा विभाजित। आप पहली पंक्ति से order ID, ग्राहक, पंक्ति गिनती, और कारण निकालने के लिए एक regular expression लिखते हैं। यह तब तक काम करता है जब तक कोई message को “Order 81725 could not be placed” में नहीं बदलता, या जब तक payments टीम एक अलग सर्विस में “declined (insufficient_funds)” log नहीं करती। दूसरी पंक्ति order ID से पहले `#` उपयोग करती है और अवधि अंत में रखती है, इसलिए latency के बारे में वही प्रश्न एक अलग regular expression चाहता है। timestamps में समय क्षेत्र नहीं।

हर प्रश्न एक parsing project बन जाता है, और हर शब्दांकन बदलाव चुपचाप उन dashboards और alerts को तोड़ता है जो पाठ पर निर्भर हैं। इस बीच, जिस [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/) सिस्टम के लिए आप भुगतान करते हैं वह केवल वाक्यों पर full-text खोज दे सकता है।

## संदर्भ और प्रभावी कारक

- **मनुष्य और machines दोनों logs पढ़ते हैं।** लोग एक incident के दौरान एक पठनीय message चाहते हैं; उपकरण फ़िल्टर और गिनने के लिए स्थिर fields चाहते हैं।
- **log statements लगातार बदलते हैं।** developers स्वतंत्र रूप से messages का शब्दांकन बदलते हैं, जो उन्हें parse करने वाली किसी भी चीज़ को तोड़ता है।
- **context बिखरा है।** अनुरोध handler trace ID और उपयोगकर्ता जानता है; तीन कॉल गहरा repository SQL समय जानता है। हर log पंक्ति को हर जगह parameters पिरोए बिना दोनों रखने चाहिए।
- **संगति टीमों में फैली है।** तीन सर्विसों में `orderId`, `order_id`, और `order.id` cross-service queries को दयनीय बनाते हैं।
- **मात्रा और लागत मायने रखती हैं।** fields जोड़ना bytes बढ़ाता है; उन्हें छोड़ना बाद में महँगे अनुमान पर मजबूर करता है।
- **संवेदनशील डेटा context में छिपता है।** सामान्य “अनुरोध के बारे में सब log करें” दृष्टिकोण passwords, tokens, और [personal data](https://en.wikipedia.org/wiki/Personal_data) पकड़ते हैं।

## समाधान

एक log घटना को गद्य नहीं, डेटा मानें। हर घटना में है:

- **एक स्थिर message** (“body”) जो बताता है कि क्या हुआ, बिना interpolated मानों के।
- **एक timestamp** उप-सेकंड सटीकता के साथ UTC में, और एक नाम और एक संख्या दोनों के साथ **एक गंभीरता**।
- **Attributes**: घटना के बारे में हर परिवर्तनशील चीज़ के लिए नामित, typed fields।
- **Context**: आसपास के दायरे से विरासत में मिले fields, जैसे [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) से trace और span IDs, अनुरोध ID, tenant, और operation।
- **Resource**: उत्सर्जक का वर्णन करने वाले fields, जैसे सर्विस नाम, संस्करण, वातावरण, और host।

OpenTelemetry Logs Data Model इस आकार को Timestamp, SeverityText, SeverityNumber, Body, Attributes, Resource, TraceId, और SpanId नामक fields के साथ औपचारिक बनाता है। इसे अपनाना, या Elastic Common Schema जैसा एक schema, आपको भाषाओं और टीमों में एक साझा शब्दावली देता है।

प्रतिभागी हैं:

- **Logger**: वह API जिसे application कोड बुलाता है, एक message और एक field map स्वीकार करता।
- **Bound context**: एक logger instance (एक “child logger”) या वर्तमान अतुल्यकालिक निष्पादन से संलग्न fields, हर घटना में स्वचालित रूप से मिलाए।
- **Serializer**: त्रुटियों, तिथियों, और domain objects को स्थिर field आकारों में बदलता है, और संवेदनशील keys redact करता है।
- **Sink**: encoded record लिखता है, आमतौर पर standard output में एक JSON पंक्ति, एक agent के इकट्ठा करने के लिए।
- **Schema**: सहमत field नाम और types, परिपाटी, code review, या lint नियमों द्वारा लागू।

Structured logging source पर हर घटना के आकार के बारे में है। [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/) इस बारे में है कि घटनाएँ कहाँ जाती हैं और कैसे संग्रहीत होती हैं। वे स्वतंत्र हैं, लेकिन हर एक दूसरे को कहीं अधिक मूल्यवान बनाता है।

## संरचना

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

अनुरोध handler एक बार अनुरोध-दायरे वाले fields को अतुल्यकालिक context से bind करता है। हर घटक अपने स्थिर fields के साथ एक child logger बनाता है। जब कोई भी कोड log करता है, घटना builder resource fields, context fields, logger fields, और call-site attributes मिलाता है, त्रुटियों को एक मानक आकार में serialize करता है, और एक JSON पंक्ति लिखता है। downstream उपकरण कभी एक वाक्य parse नहीं करते; वे fields पढ़ते हैं।

## उदाहरण

production में आप सामान्यतः Node.js के लिए pino जैसी एक स्थापित library उपयोग करेंगे; यह उत्कृष्ट प्रदर्शन के साथ इस पैटर्न को लागू करती है। नीचे का संक्षिप्त logger TypeScript के साथ Node.js में आवश्यक तंत्र दिखाता है: OpenTelemetry गंभीरता संख्याओं के साथ गंभीरता स्तर, child loggers, `AsyncLocalStorage` द्वारा `await` से ले जाया अनुरोध context, त्रुटि serialization, और key-आधारित redaction।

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

order सर्विस startup पर एक root logger बनाती है, handler में अनुरोध context bind करती है, और इसके नीचे कहीं से भी log करती है:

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

एक अस्वीकृत भुगतान अब इस जैसी एक पंक्ति उत्पन्न करता है (यहाँ पढ़ने के लिए लपेटी गई):

```json
{"service.name":"order-service","service.version":"3.12.0","deployment.environment":"production",
 "component":"checkout","trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","order.id":"81723",
 "exception.type":"PaymentDeclinedError","exception.message":"payment declined: insufficient_funds",
 "exception.stacktrace":"PaymentDeclinedError: payment declined: ...","decline_code":"insufficient_funds",
 "order.line_count":3,"duration_ms":412,"timestamp":"2026-11-03T14:05:12.381Z","level":"error","severity_number":17,
 "message":"order placement failed"}
```

product manager का प्रश्न एक query बन जाता है: `message = "order placement failed" AND decline_code = "insufficient_funds"`, `order.line_count` द्वारा समूहित। कोड में message का शब्दांकन बदलना अब एक स्थिरांक में एक दृश्य बदलाव है, और queries जिन fields पर निर्भर हैं वे वहीं रहते हैं। ध्यान दें कि `reserveInventory` ने उन्हें parameters के रूप में पाए बिना `trace_id` और `order.id` log किए; अतुल्यकालिक context उन्हें ले गया।

## कब उपयोग करें

- logs एक केंद्रीय store में भेजे जाते हैं और केवल एक terminal में पढ़े जाने के बजाय उपकरणों द्वारा खोजे, फ़िल्टर, या एकत्रित किए जाते हैं।
- एक से अधिक सर्विस या टीम log करती है, और आप cross-service queries को काम कराना चाहते हैं।
- आप एक trace, एक alert, या एक त्रुटि report से उस अनुरोध की ठीक log घटनाओं तक घूमना चाहते हैं।
- आप log घटनाओं से गिनतियाँ, dashboards, या alerts व्युत्पन्न करते हैं और उन्हें message शब्दांकन बदलाव से बचना है।
- आपको विश्वसनीय redaction चाहिए, क्योंकि संवेदनशील fields को वाक्यों के पैटर्न-मिलान की तुलना में key द्वारा हटाना आसान है।

## कब उपयोग न करें

- एक अल्पकालिक command-line उपकरण के लिए जिसका एकमात्र पाठक इसे चलाने वाला व्यक्ति है; सादा, मैत्रीपूर्ण पाठ बेहतर है, हालाँकि एक `--json` flag एक अच्छा अतिरिक्त है।
- जब एक metric आपकी बेहतर सेवा करेगा। अगर आप कभी केवल एक घटना गिनते हैं, तो [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) से एक counter लाखों संरचित records से सस्ता है।
- एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) के विकल्प के रूप में। संरचित logs audit-जैसे प्रश्नों के लिए सुविधाजनक हैं लेकिन उनमें अनुपालन द्वारा माँगी टिकाऊपन, अखंडता, और प्रतिधारण गारंटियाँ नहीं।
- “बस मामले में” पूरे अनुरोध या response bodies dump करने के लिए। संरचना थोक logging को सस्ता या सुरक्षित नहीं बनाती।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| field द्वारा विश्वसनीय फ़िल्टरिंग, समूहन, और एकत्रीकरण | एक pretty-printer के बिना कच्चा output पढ़ने में कम सुखद है |
| message शब्दांकन बदलाव अब dashboards नहीं तोड़ता | टीमों में field नामों पर सहमति चाहिए |
| context (trace ID, tenant) स्वचालित रूप से संलग्न होता है | records संक्षिप्त पाठ पंक्तियों से बड़े हैं |
| logs, traces, और त्रुटियों के बीच साफ़ घुमाव | उच्च-cardinality या संवेदनशील fields को अधिक log करना आसान |
| key द्वारा redaction सरल और भरोसेमंद है | serialization hot पथों पर कुछ CPU लागत जोड़ता है |

केंद्रीय तनाव समृद्धि और अनुशासन के बीच है। structured logging आपको सब कुछ संलग्न करने को ललचाता है, और कई fields वाली wide events अक्सर ठीक वही हैं जो आपको एक अपरिचित विफलता debug करने के लिए चाहिए। लेकिन अनुशासनहीन fields असंगत नाम, फूलता storage, और लीक व्यक्तिगत डेटा उत्पन्न करते हैं। समाधान सामान्य fields (सर्विस, trace, अनुरोध, उपयोगकर्ता या tenant, त्रुटि) के लिए एक छोटा साझा schema है, नए fields के लिए एक समीक्षा आदत, logger में ही लागू redaction, और टीमों के लिए अपने namespace के तहत domain fields जोड़ने की स्वतंत्रता।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **messages को स्थिर रखें।** परिवर्तनशील डेटा fields में रखें। lint नियम message के रूप में पास किए template literals को flag कर सकते हैं।
- **एक स्थापित library उपयोग करें।** pino, Serilog, Go का `log/slog`, Python का structlog, और एक JSON encoder के साथ Logback सभी प्रदर्शन, serialization, और स्तरों को अच्छी तरह संभालते हैं।
- **एक नामकरण परिपाटी अपनाएँ।** OpenTelemetry semantic conventions `service.name` और `exception.message` जैसे बिंदीदार नाम उपयोग करते हैं; एक परिपाटी चुनें और इसे हर जगह लागू करें।
- **context अंतर्निहित रूप से ले जाएँ।** Node.js में `AsyncLocalStorage`, Serilog और Microsoft.Extensions.Logging में scopes, या अन्यत्र context-bound loggers उपयोग करें, ताकि context हर function द्वारा एक logger पास करने पर निर्भर न हो।
- **traces के साथ सहसंबंधित करें।** हर घटना पर `trace_id` और `span_id` शामिल करें; OpenTelemetry log bridges यह स्वचालित रूप से कर सकते हैं।
- **त्रुटियों को सुसंगत रूप से serialize करें।** निश्चित fields में type, message, और stack [एक्सेप्शन ट्रैकिंग](../एक्सेप्शन-ट्रैकिंग/) और queries को विफलताओं को सही ढंग से समूहित करने देते हैं।
- **मनुष्यों के लिए स्थानीय रूप से pretty-print करें।** हमेशा JSON उत्सर्जित करें, और वातावरण द्वारा प्रारूप बदलने के बजाय development में इसे एक formatter से pipe करें।
- **आकार परखें।** sink inject करें, जैसा उदाहरण करता है, और महत्वपूर्ण घटनाओं के लिए unit tests में parsed records पर assert करें।

## ज्ञात उपयोग

- पीनो, विंस्टन, और बनियन Node.js के लिए JSON structured logging प्रदान करते हैं।
- सेरीलॉग ने .NET में पकड़े गुणों के साथ message templates को लोकप्रिय बनाया, और Microsoft.Extensions.Logging message templates और scopes के ज़रिए structured logging का समर्थन करता है।
- गो ने Go 1.21 में अपनी standard library में structured logging के लिए `log/slog` package जोड़ा।
- पायथन का structlog और Java का JSON encoders के साथ Logback उनके ecosystems में सामान्य हैं।
- ओपनटेलीमेट्री Logs Data Model और Elastic Common Schema कई vendors द्वारा उपयोग साझा field schemas परिभाषित करते हैं।
- सिसलॉग protocol (RFC 5424) में एक STRUCTURED-DATA तत्व शामिल है, संरचित log fields का एक शुरुआती मानकीकृत रूप।

## संबंधित पैटर्न

- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): संरचित घटनाओं को केंद्रीय रूप से इकट्ठा करता है; structured logging तय करता है कि हर घटना कैसी दिखती है।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): वे trace और span IDs प्रदान करता है जिन्हें संरचित घटनाएँ सहसंबंध के लिए ले जाती हैं।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): logging context में bind करने के सबसे महत्वपूर्ण fields में से एक।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): बेहतर उपकरण जब आपको केवल गिनतियाँ और दरें चाहिए।
- [एक्सेप्शन ट्रैकिंग](../एक्सेप्शन-ट्रैकिंग/): सुसंगत रूप से serialized त्रुटि fields पर निर्भर है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): व्यवसाय-महत्वपूर्ण घटना records के लिए एक मज़बूत गारंटी।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): हर सर्विस के लिए logger, schema, और context binding मानकीकृत करने की एक अच्छी जगह।

## संदर्भ और आगे पढ़ने के लिए

- OpenTelemetry, “Logs Data Model” विनिर्देश। <https://opentelemetry.io/docs/specs/otel/logs/data-model/>
- OpenTelemetry, “Logs” अवधारणाएँ। <https://opentelemetry.io/docs/concepts/signals/logs/>
- OpenTelemetry, “Semantic Conventions”। <https://opentelemetry.io/docs/specs/semconv/>
- Elastic, “Elastic Common Schema (ECS) Reference”। <https://www.elastic.co/guide/en/ecs/current/index.html>
- Jonathan Amsterdam, “Structured Logging with slog”, The Go Blog, 2023। <https://go.dev/blog/slog>
- Microsoft, “Logging in C#”, .NET दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/core/extensions/logging/overview>
- pino दस्तावेज़ीकरण। <https://getpino.io/>
- Node.js दस्तावेज़ीकरण, “Asynchronous context tracking”। <https://nodejs.org/api/async_context.html>
- OWASP, “Logging Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- Charity Majors, Liz Fong-Jones, और George Miranda, *Observability Engineering*, O'Reilly, 2022।
- Wikipedia, “Logging (computing)”। <https://en.wikipedia.org/wiki/Logging_(computing)>
