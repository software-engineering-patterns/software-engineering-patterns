---
title: थ्रेड-लोकल स्टोरेज
slug: थ्रेड-लोकल-स्टोरेज
category: concurrency
kind: pattern
summary: हर thread (या हर asynchronous कॉल श्रृंखला) को एक तार्किक रूप से वैश्विक variable की उसकी अपनी प्रति दें, एक साझा पहुँच बिंदु के ज़रिए पहुँची, ताकि उसे locking की ज़रूरत न हो और वह समवर्ती requests के बीच कभी न रिसे।
aliases:
  - थ्रेड-लोकल स्टोरेज
  - थ्रेड-स्थानीय भंडारण
  - थ्रेड-विशिष्ट भंडारण
  - एसिंक-स्थानीय भंडारण
  - संदर्भ प्रसार
  - Thread-Local Storage
  - Thread-Specific Storage
  - Async Local Storage
  - Context Propagation
tags:
  - concurrency
  - posa2
  - context
  - observability
related:
  - सिंगलटन
  - मॉनिटर-ऑब्जेक्ट
  - थ्रेड-पूल
  - कॉपी-ऑन-राइट
  - डबल-चेक्ड-लॉकिंग
  - स्ट्रक्चर्ड-कॉनकरेंसी
---
# थ्रेड-लोकल स्टोरेज

## सारांश

थ्रेड-स्थानीय भंडारण कई threads को एक तार्किक रूप से वैश्विक नाम, जैसे `currentRequest` या `errno`, उपयोग करने देता है जबकि हर thread वास्तव में अपनी निजी प्रति पढ़ता और लिखता है। क्योंकि कोई प्रति साझा नहीं होती, कोई lock आवश्यक नहीं। Node.js जैसे asynchronous runtimes में, वही विचार एक thread के बजाय async कॉलों की एक श्रृंखला पर लागू होता है, और async-स्थानीय भंडारण या संदर्भ प्रसार जैसे नामों से जाना जाता है।

## अन्य नाम

थ्रेड-विशिष्ट भंडारण (Thread-Specific Storage), POSA2 में उपयोग किया गया नाम। एसिंक लोकल स्टोरेज (Node.js), `AsyncLocal<T>` (.NET), संदर्भ variables (पाइथन का `contextvars`), और संदर्भ प्रसार (OpenTelemetry) asynchronous प्रकार हैं।

## उद्देश्य

कई threads को हर thread के लिए स्थानीय एक object प्राप्त करने के लिए एक तार्किक रूप से वैश्विक पहुँच बिंदु उपयोग करने दें, हर पहुँच पर locking ओवरहेड उठाए बिना और object को हर फ़ंक्शन signature से गुज़ारे बिना।

## समस्या

एक multi-tenant scheduling सर्विस सैकड़ों clinics के लिए booking requests संभालती है। हर log पंक्ति में request का correlation ID और tenant ID होना चाहिए ताकि support एक शिकायत का पता लगा सके। हर डेटाबेस query को tenant के schema में जाना होगा। SMS प्रदाता को हर बाहर जाने वाली कॉल को एक header में correlation ID आगे भेजना होगा।

पहले version ने हर फ़ंक्शन से एक `ctx` parameter गुज़ारा। यह काम करता था, लेकिन `ctx` अब चार सौ signatures में दिखता है, शुद्ध सहायकों सहित जो उसे केवल आगे बढ़ाते हैं ताकि तीन परत नीचे कुछ log कर सके। संदर्भ में एक field जोड़ना कुछ नहीं छूता, लेकिन एक ऐसे सहायक में logging जोड़ना जो `ctx` नहीं लेता था, stack में ऊपर हर कॉलर को बदलने का मतलब है।

किसी ने एक module-स्तरीय `let currentTenant` प्रस्तावित किया। यह एक टेस्ट में काम करता है और production में विफल होता है: सर्विस कई requests समवर्ती रूप से संभालती है, और जब request A डेटाबेस की प्रतीक्षा करता है, तो request B `currentTenant` को अधिलेखित करता है। जब A फिर से शुरू होता है, तो वह B की booking B के clinic में लिखता है। समवर्ती काम में साझा एक वैश्विक उत्कृष्ट ergonomics वाली एक [race condition](https://en.wikipedia.org/wiki/Race_condition) है।

आप जो चाहते हैं वह कुछ ऐसा है जो एक वैश्विक की तरह पढ़ता है लेकिन समवर्ती काम की हर इकाई के लिए निजी है।

## संदर्भ और प्रभावी कारक

- **कुछ डेटा परिवेशी है।** correlation IDs, वर्तमान उपयोगकर्ता, locale, एक ट्रांज़ैक्शन handle, और trace spans हर जगह प्रासंगिक हैं और किसी एक फ़ंक्शन के स्वामित्व में नहीं।
- **स्पष्ट parameters ईमानदार लेकिन शोरगुल वाले हैं।** वे निर्भरताओं को दृश्यमान बनाते हैं और बिज़नेस कोड को plumbing के नीचे दबाते भी हैं।
- **साझा globals सुविधाजनक लेकिन असुरक्षित हैं** जैसे ही एक से अधिक request प्रगति में हो।
- **एक साझा global के चारों ओर locks मदद नहीं करते।** समस्या फटे writes नहीं है; यह है कि हर request को एक अलग मान चाहिए।
- **छिपी स्थिति testability को नुक़सान पहुँचाती है।** एक फ़ंक्शन जो कुछ भी अंतर्निहित रूप से पढ़ता है, उसे कॉल करने वाले हर टेस्ट में सेट करना होगा।

## समाधान

एक पहुँच बिंदु दें जिसे हर thread उपयोग करे, और उसे पर्दे के पीछे एक प्रति-thread object पर हल करने दें।

प्रतिभागी, जैसा POSA2 उनका वर्णन करता है, हैं:

- **थ्रेड-विशिष्ट object proxy**: वह एक वैश्विक नाम जिसे application कोड उपयोग करता है, जैसे `requestContext.get()`। यह कॉल करने वाले thread का object खोजता है।
- **Key**: इस विशेष thread-स्थानीय variable के लिए एक पहचानकर्ता, एक बार बनाया गया।
- **Key factory**: keys बनाता है और, कुछ कार्यान्वयनों में, सफ़ाई फ़ंक्शन पंजीकृत करता है।
- **थ्रेड-विशिष्ट object समूह**: हर thread के स्वामित्व वाली एक तालिका जो keys को उस thread के objects पर map करती है। क्योंकि केवल स्वामी thread अपनी तालिका छूता है, lookups को lock की ज़रूरत नहीं।
- **थ्रेड-विशिष्ट object**: मान स्वयं, प्रति key प्रति thread एक।

अधिकांश भाषाएँ इसे अंतर्निहित करती हैं। C और C++ में `thread_local` और `pthread_key_create` हैं, Java में `ThreadLocal<T>` है, Rust में `thread_local!` है, और .NET में `[ThreadStatic]` और `ThreadLocal<T>` हैं।

asynchronous कोड में एक request एक thread का स्वामी नहीं होता: वह threads के बीच कूदता है, या हर दूसरे request के साथ एक अकेला thread साझा करता है। thread-स्थानीय मान एक request से दूसरे में रिसेंगे। इसलिए async runtimes भंडारण को इसके बजाय तार्किक कॉल श्रृंखला से जोड़ते हैं। जब एक request शुरू होता है, तो आप उसके handler को एक संदर्भ के अंदर चलाते हैं; उस handler से बना हर callback, promise continuation, और timer संदर्भ विरासत में पाता है, और दूसरे requests उसे कभी नहीं देखते।

## संरचना

```mermaid
flowchart LR
    subgraph ReqA["Request A call chain"]
        A1["handler"] --> A2["bookingService"] --> A3["logger"]
    end
    subgraph ReqB["Request B call chain"]
        B1["handler"] --> B2["bookingService"] --> B3["logger"]
    end
    P["requestContext.get()"]
    A3 --> P
    B3 --> P
    P --> SA["Store for A: tenant clinic-17, corr 9f2c"]
    P --> SB["Store for B: tenant clinic-42, corr 77ab"]
```

दोनों कॉल श्रृंखलाएँ एक ही फ़ंक्शन, `requestContext.get()`, और एक ही कोड पथ उपयोग करती हैं। runtime हर lookup को कॉल करने वाली श्रृंखला से संबंधित store पर भेजता है, इसलिए request A में logger clinic 17 देखता है और request B में logger clinic 42 देखता है, तब भी जब दोनों requests एक thread पर आपस में मिलते हैं।

## उदाहरण

Node.js `node:async_hooks` में `AsyncLocalStorage` देता है। यह उदाहरण इसे एक छोटे, typed request संदर्भ में लपेटता है, फिर इसे logging, tenant routing, और बाहर जाने वाले header प्रसार के लिए उपयोग करता है।

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export interface RequestContext {
  readonly correlationId: string;
  readonly tenantId: string;
  readonly userId: string | undefined;
  readonly startedAt: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(context: RequestContext, fn: () => Promise<T>): Promise<T> {
    return storage.run(context, fn);
  },

  get(): RequestContext {
    const ctx = storage.getStore();
    if (!ctx) throw new Error("no request context: called outside requestContext.run()");
    return ctx;
  },

  tryGet(): RequestContext | undefined {
    return storage.getStore();
  },
};

export const log = {
  info(message: string, fields: Record<string, unknown> = {}): void {
    const ctx = requestContext.tryGet();
    console.log(
      JSON.stringify({
        level: "info",
        message,
        correlationId: ctx?.correlationId,
        tenantId: ctx?.tenantId,
        elapsedMs: ctx ? Date.now() - ctx.startedAt : undefined,
        ...fields,
      }),
    );
  },
};
```

संदर्भ अपरिवर्तनीय है। अगर कोड के एक टुकड़े को कुछ जोड़ना है (मान लें, एक प्रमाणित उपयोगकर्ता), तो वह साझा वाले को बदलने के बजाय एक नए object के साथ एक नेस्टेड `run` शुरू करता है। अब बिज़नेस कोड, जो कोई संदर्भ parameter बिल्कुल नहीं लेता:

```typescript
interface Db {
  query<T>(schema: string, sql: string, params: unknown[]): Promise<T[]>;
}
declare const db: Db;

async function findOpenSlots(clinicRoomId: string, day: string): Promise<string[]> {
  const { tenantId } = requestContext.get();
  const rows = await db.query<{ starts_at: string }>(
    `tenant_${tenantId}`,
    "select starts_at from slots where room_id = $1 and day = $2 and booked = false",
    [clinicRoomId, day],
  );
  log.info("slots loaded", { count: rows.length });
  return rows.map((r) => r.starts_at);
}

async function sendConfirmationSms(phone: string, text: string): Promise<void> {
  const { correlationId } = requestContext.get();
  await fetch("https://sms.example.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-correlation-id": correlationId },
    body: JSON.stringify({ to: phone, text }),
  });
}

export async function bookAppointment(roomId: string, day: string, phone: string): Promise<string> {
  const slots = await findOpenSlots(roomId, day);
  if (slots.length === 0) throw new Error("no open slots");
  await sendConfirmationSms(phone, `Your appointment is booked for ${slots[0]}`);
  log.info("appointment booked", { slot: slots[0] });
  return slots[0]!;
}
```

अंत में, सिस्टम का किनारा प्रति request एक बार संदर्भ स्थापित करता है:

```typescript
import { createServer } from "node:http";

createServer((req, res) => {
  const context: RequestContext = {
    correlationId: String(req.headers["x-correlation-id"] ?? randomUUID()),
    tenantId: String(req.headers["x-tenant-id"] ?? "unknown"),
    userId: undefined,
    startedAt: Date.now(),
  };

  void requestContext.run(context, async () => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const slot = await bookAppointment(
        url.searchParams.get("room") ?? "",
        url.searchParams.get("day") ?? "",
        url.searchParams.get("phone") ?? "",
      );
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ slot }));
    } catch (error) {
      log.info("booking failed", { error: String(error) });
      res.writeHead(409).end();
    }
  });
}).listen(8080);
```

अलग clinics के लिए दो requests ऊपर हर `await` पर आपस में मिल सकते हैं, और हर एक फिर भी अपने tenant और correlation ID के साथ log, query, और बाहर कॉल करता है। बिज़नेस फ़ंक्शन plumbing से मुक्त रहते हैं, और एकमात्र स्थान जो जानता है कि संदर्भ कैसे बनता है वह request सीमा है।

## कब उपयोग करें

- क्रॉस-कटिंग, request-दायरे वाला डेटा (correlation IDs, trace spans, tenant, locale, वर्तमान उपयोगकर्ता) कॉल stack में गहराई में उस कोड द्वारा चाहिए जिसका अन्यथा उससे कोई लेना-देना नहीं।
- एक प्रति-thread cache या buffer एक hot पथ पर lock विवाद से बचाता है, उदाहरण के लिए एक प्रति-thread यादृच्छिक संख्या जनरेटर, दिनांक formatter, या आवंटन arena।
- आप एक legacy API लपेट रहे हैं जो एक global के ज़रिए परिणाम रिपोर्ट करता है, जैसे C का [errno](https://en.wikipedia.org/wiki/Errno.h), और उसे threads के लिए सुरक्षित बनाना होगा।
- एक framework को एक संसाधन, जैसे एक डेटाबेस ट्रांज़ैक्शन, को काम की वर्तमान इकाई से बाँधना है ताकि नेस्टेड कॉलें स्वचालित रूप से उसमें शामिल हों।

## कब उपयोग न करें

- डेटा फ़ंक्शन के लॉजिक का एक वास्तविक इनपुट है। ग्राहक की मुद्रा पर निर्भर एक मूल्य गणना को मुद्रा एक parameter के रूप में लेनी चाहिए, ताकि निर्भरता दृश्यमान और परीक्षण योग्य हो।
- threads एक [थ्रेड पूल](../थ्रेड-पूल/) से आते हैं और आप हर task के अंत में मानों को विश्वसनीय रूप से साफ़ नहीं कर सकते। मान thread का पुनः उपयोग करने वाले अगले task में रिसते हैं, जो इस तरह होता है कि एक ग्राहक का डेटा दूसरे ग्राहक की log पंक्ति में पहुँचता है।
- आपको threads के बीच स्थिति साझा करनी है। उसके लिए एक [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/) या एक और समकालित संरचना चाहिए, निजी प्रतियाँ नहीं।
- “संदर्भ” वास्तव में वैश्विक कॉन्फ़िगरेशन है जो प्रति request कभी नहीं बदलता। एक सादा module स्थिरांक या एक [सिंगलटन](../सिंगलटन/) सरल है।
- async runtimes में, request डेटा के लिए thread-स्थानीय भंडारण बिल्कुल उपयोग न करें; async-स्थानीय प्रकार उपयोग करें, क्योंकि कई requests एक thread साझा करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई locking नहीं: हर thread या कॉल श्रृंखला अपनी प्रति की स्वामी है | छिपी निर्भरता: फ़ंक्शन ऐसा डेटा पढ़ते हैं जो उनके signature में नहीं दिखता |
| सैकड़ों signatures से संदर्भ parameters हटाता है | tests को संदर्भ सेट करना होगा, वरना कोड दूर से विफल होता है |
| legacy global-आधारित APIs को threads के लिए सुरक्षित बनाता है | जब pooled threads साफ़ नहीं होते तो मान tasks के पार रिसते हैं |
| frameworks को traces और ट्रांज़ैक्शन स्वचालित रूप से प्रसारित करने देता है | async प्रकारों का प्रति async ऑपरेशन एक मापने योग्य ओवरहेड है |
| एक पहुँच बिंदु ढूँढना और बदलना आसान है | तब तक अति-उपयोग आसान जब तक यह वैश्विक स्थिति का एक थैला न बन जाए |

केंद्रीय तनाव स्पष्टता और सुविधा के बीच है। हर मान जिसे आप thread-स्थानीय भंडारण में ले जाते हैं फ़ंक्शन signatures से ग़ायब हो जाता है, जो शोर हटाता है और जानकारी भी हटाता है। इसे उस डेटा के लिए आरक्षित रखें जो वास्तव में परिवेशी है (कौन, कौन सा tenant, कौन सा trace) और जो कुछ भी फ़ंक्शन का परिणाम बदलता है उसे उसके parameters में रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **pooled threads साफ़ करें।** Java में, हर task के अंत में एक `finally` खंड में `ThreadLocal.remove()` कॉल करें। रिसे मान डेटा गड़बड़ी और, application सर्वरों में, classloader memory leaks पैदा करते हैं।
- **संदर्भ मानों को अपरिवर्तनीय बनाएँ।** एक child task से एक साझा संदर्भ object बदलना उसे parent और भाइयों के लिए भी बदलता है। इसके बजाय एक नया संदर्भ बनाएँ और child को उसके अंदर चलाएँ।
- **जानें कि प्रसार कहाँ टूटता है।** async संदर्भ `await`, timers, और promise श्रृंखलाओं से बचता है, लेकिन custom thread pools, कुछ native add-ons, और संदर्भ के मौजूद होने से पहले पंजीकृत event emitters के ज़रिए खो सकता है। उन पथों को टेस्ट करें जो मायने रखते हैं।
- **संदर्भ ग़ायब होने पर ज़ोर से विफल हों।** एक `get()` जो विफल होता है, जैसा ऊपर, एक ग़ायब `run()` तुरंत पाता है; एक `tryGet()` उस कोड के लिए है, जैसे logger, जो requests के बाहर चल सकता है।
- **worker threads अलग हैं।** Node.js में, module-स्तरीय variables पहले से प्रति-worker हैं, जो मुफ़्त में thread-स्थानीय भंडारण है, लेकिन `postMessage` के पार कुछ भी प्रसारित नहीं होता जब तक आप उसे न भेजें।
- **Java virtual threads और संरचित समवर्तिता।** Java का `ScopedValue` `ThreadLocal` का एक अपरिवर्तनीय, सीमित विकल्प देता है जो कई सस्ते threads के अनुकूल है और [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/) में फ़िट होता है।

## ज्ञात उपयोग

- सी मानक library multithreaded programs में `errno` को thread-स्थानीय बनाती है, मूल पैटर्न शोध-पत्र में प्रेरक उदाहरण।
- जावा का `ThreadLocal` स्प्रिंग के `TransactionSynchronizationManager` और `SecurityContextHolder` द्वारा, और लॉग4जे और लॉगबैक में logging frameworks के mapped diagnostic context (MDC) द्वारा उपयोग होता है।
- नोड डॉट जेएस का `AsyncLocalStorage` ओपनटेलीमेट्री के JavaScript SDK में request संदर्भ और tracing का आधार है।
- डॉटनेट का `AsyncLocal<T>` `await` के पार वितरित tracing के लिए `Activity.Current` ले जाता है।
- पाइथन का `contextvars` module संदर्भ-स्थानीय स्थिति देता है जो `asyncio` tasks के साथ सही ढंग से काम करती है।

## संबंधित पैटर्न

- [सिंगलटन](../सिंगलटन/): पूरी प्रक्रिया के लिए एक instance; थ्रेड-स्थानीय भंडारण एक समान वैश्विक पहुँच बिंदु के पीछे प्रति thread एक instance देता है।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): साझा स्थिति का विपरीत उत्तर, हर thread को उसकी अपनी देने के बजाय एक प्रति तक पहुँच को समकालित करना।
- [थ्रेड पूल](../थ्रेड-पूल/): thread-स्थानीय leaks का मुख्य स्रोत, क्योंकि threads मान सेट करने वाले tasks से अधिक जीते हैं।
- [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/): अपरिवर्तनीय snapshots साझा करके locks से बचने का एक और तरीक़ा।
- [डबल-चेक्ड लॉकिंग](../डबल-चेक्ड-लॉकिंग/): POSA2 इसे हर थ्रेड-विशिष्ट key को ठीक एक बार बनाने के लिए उपयोग करता है।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): दायरे वाले, विरासत में मिले संदर्भ मान task पेड़ों में स्वाभाविक रूप से फ़िट होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> अध्याय 5 Thread-Specific Storage को कवर करता है।
- Douglas C. Schmidt, Timothy H. Harrison, और Nat Pryce, “Thread-Specific Storage for C/C++: An Object Behavioral Pattern for Accessing per-Thread State Efficiently”, Pattern Languages of Programs सम्मेलन (PLoP), 1997। <https://www.dre.vanderbilt.edu/~schmidt/PDF/TSS-pattern.pdf>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, खंड 3.3, “Thread Confinement”। <https://jcip.net/>
- Node.js दस्तावेज़ीकरण, “Asynchronous context tracking”। <https://nodejs.org/api/async_context.html>
- Oracle, Java SE 21 API, “ThreadLocal”। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/ThreadLocal.html>
- Microsoft, “.NET API reference: AsyncLocal<T> Class”। <https://learn.microsoft.com/en-us/dotnet/api/system.threading.asynclocal-1>
- Python दस्तावेज़ीकरण, “contextvars: Context Variables”। <https://docs.python.org/3/library/contextvars.html>
- Wikipedia, “Thread-local storage”। <https://en.wikipedia.org/wiki/Thread-local_storage>
