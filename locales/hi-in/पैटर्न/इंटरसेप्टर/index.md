---
title: इंटरसेप्टर
slug: इंटरसेप्टर
category: object-oriented-design
kind: pattern
summary: किसी फ़्रेमवर्क को उसकी प्रोसेसिंग के सुपरिभाषित बिंदुओं पर रजिस्टर किए गए एक्सटेंशन को कॉल करने दें, उन्हें एक कॉन्टेक्स्ट ऑब्जेक्ट पास करते हुए, ताकि फ़्रेमवर्क बदले बिना नई सेवाएँ जोड़ी जा सकें।
aliases:
  - इंटरसेप्टर
  - Interceptor
tags:
  - posa
  - frameworks
  - extensibility
  - cross-cutting-concerns
related:
  - चेन-ऑफ़-रिस्पॉन्सिबिलिटी
  - डेकोरेटर
  - रिक्वेस्ट-पाइपलाइन
  - प्रॉक्सी
  - ऑब्ज़र्वर
  - प्लगइन
  - माइक्रोकर्नेल-आर्किटेक्चर
  - ओपन-क्लोज़्ड-सिद्धांत
---
# इंटरसेप्टर

## सारांश

एक इंटरसेप्टर कोड का एक टुकड़ा है जिसे एक फ़्रेमवर्क अपने भीतर कोई निश्चित इवेंट होने पर अपने आप कॉल करता है: एक रिक्वेस्ट आती है, एक संदेश भेजा जाने वाला है, एक कॉल लौट आई है। फ़्रेमवर्क इंटरसेप्शन बिंदु और इंटरफ़ेस परिभाषित करता है, हर रजिस्टर किए गए इंटरसेप्टर को इवेंट का वर्णन करने वाला एक कॉन्टेक्स्ट ऑब्जेक्ट सौंपता है, और उसे देखने या आगे क्या होता है उसे बदलने देता है। ऑथेंटिकेशन, ऑडिटिंग, मेट्रिक्स और ट्रेसिंग फ़्रेमवर्क में जुड़ जाते हैं, बिना किसी के फ़्रेमवर्क का कोड संपादित किए।

## उद्देश्य

इंटरसेप्शन बिंदु, एक इंटरसेप्टर इंटरफ़ेस, और एक डिस्पैचर परिभाषित करके जो रजिस्टर किए गए इंटरसेप्टर को एक कॉन्टेक्स्ट ऑब्जेक्ट के साथ कॉल करता है, किसी फ़्रेमवर्क में सेवाओं को पारदर्शी रूप से जोड़ने देना और निश्चित इवेंट होने पर उन्हें अपने आप ट्रिगर करना। यह *Pattern-Oriented Software Architecture, Volume 2* (POSA2) में दिया गया उद्देश्य है, थोड़े छोटे शब्दों में।

## समस्या

मान लीजिए आप उस आंतरिक कमांड बस का रखरखाव करते हैं जिसका एक ऑर्डर-प्रबंधन प्लेटफ़ॉर्म की हर सर्विस उपयोग करती है। टीमें `PlaceOrder`, `CancelOrder` और `IssueRefund` जैसे कमांड भेजती हैं, और आपकी बस हर एक को उसके हैंडलर तक भेजती है। यह काम करती है, और टीमें इसे पसंद करती हैं।

फिर अनुरोध शुरू होते हैं। सुरक्षा टीम चाहती है कि हर कमांड कॉलर की अनुमतियों के विरुद्ध जाँचा जाए। वित्त हर रिफ़ंड का एक ऑडिट रिकॉर्ड चाहता है, जिसमें यह शामिल हो कि किसने जारी किया और वह सफल हुआ या नहीं। प्लेटफ़ॉर्म टीम हर कमांड टाइप के लिए लेटेंसी हिस्टोग्राम चाहती है। ऑब्ज़र्वेबिलिटी टीम हर हैंडलर के चारों ओर एक ट्रेस स्पैन चाहती है। एक प्रोडक्ट टीम रखरखाव खिड़की के दौरान कमांड अस्वीकार करना चाहती है।

आप इनमें से हर एक को बस के `dispatch` मेथड में जोड़ सकते हैं। एक तिमाही के भीतर, `dispatch` शर्तों की 300 पंक्तियाँ है, बस की हर रिलीज़ पाँच टीमों की चिंताएँ ढोती है, और जिस प्रोडक्ट टीम को एक रखरखाव स्विच चाहिए था उसे आपकी रिलीज़ ट्रेन की प्रतीक्षा करनी पड़ती है। इससे भी बुरा, अगला अनुरोध ऐसा है जिसका आप अनुमान नहीं लगा सकते, और उसे संतुष्ट करने का एकमात्र तरीका फिर से फ़्रेमवर्क बदलना है।

बस का अपना काम रूटिंग है। ये [क्रॉस-कटिंग चिंताएँ](https://en.wikipedia.org/wiki/Cross-cutting_concern) हैं: ये हर कमांड पर लागू होती हैं, फिर भी किसी की नहीं हैं। टीमों को वास्तव में जो चाहिए वह विशिष्ट पलों पर बस में जुड़ने, यह देखने कि क्या हो रहा है, और कभी-कभी उसे बदलने का एक स्वीकृत तरीका है, उसे फ़ोर्क या संपादित किए बिना।

## संदर्भ और प्रभावी कारक

- **फ़्रेमवर्क अपनी आवश्यकताओं से अधिक जीते हैं।** एक फ़्रेमवर्क का कई एप्लिकेशन द्वारा पुनः उपयोग होता है जिनकी ज़रूरतों का उसके लेखक अनुमान नहीं लगा सकते।
- **कोर छोटा और स्थिर रहना चाहिए।** कोर में जोड़ी गई हर चिंता एक ऐसी चिंता है जिसकी क़ीमत हर उपयोगकर्ता चुकाता है और जिसे हर रिलीज़ को ढोना पड़ता है।
- **एक्सटेंशन को असली जानकारी चाहिए।** एक ऑडिट हुक बेकार है अगर वह कमांड, कॉलर और परिणाम नहीं देख सकता।
- **कुछ एक्सटेंशन को हस्तक्षेप करने में सक्षम होना चाहिए।** ऑथराइज़ेशन को एक कमांड रोकने में सक्षम होना चाहिए; एक टेनेंट फ़िल्टर को उसे फिर से लिखना पड़ सकता है।
- **एक्सटेंशन को सब कुछ तोड़ने में सक्षम नहीं होना चाहिए।** फ़्रेमवर्क के आंतरिक हिस्सों तक पूरी पहुँच वाला एक इंटरसेप्टर उसे भ्रष्ट कर सकता है; पहुँच नियंत्रित होनी चाहिए।
- **क्रम मायने रखता है।** ऑथराइज़ेशन को ऑडिटिंग द्वारा “प्रयास किया गया” दर्ज करने से पहले चलना चाहिए, और ट्रेसिंग को सब कुछ लपेटना चाहिए।
- **ओवरहेड मायने रखता है।** इंटरसेप्शन बिंदु गर्म रास्ते पर बैठते हैं; जब कोई नहीं सुन रहा, तो उनकी लागत लगभग शून्य होनी चाहिए।

## समाधान

फ़्रेमवर्क में उन इवेंट की पहचान करें जिनकी एक्सटेंशन को परवाह होगी, और हर एक को एक इंटरसेप्शन बिंदु में बदलें। हर बिंदु के लिए, एक कॉलबैक मेथड वाला एक इंटरसेप्टर इंटरफ़ेस परिभाषित करें, और एक कॉन्टेक्स्ट ऑब्जेक्ट जो इवेंट का डेटा और ऑपरेशन का एक नियंत्रित समूह (कमांड पढ़ना, पेलोड बदलना, कॉल को वीटो करना) उजागर करता है। हर बिंदु पर एक डिस्पैचर दें जिसके ज़रिए एप्लिकेशन इंटरसेप्टर रजिस्टर करते और हटाते हैं। जब फ़्रेमवर्क बिंदु पर पहुँचता है, तो यह कॉन्टेक्स्ट बनाता है और डिस्पैचर से हर रजिस्टर किए गए इंटरसेप्टर को कॉल करने को कहता है।

प्रतिभागी हैं:

- **कंक्रीट फ़्रेमवर्क**: पुनः उपयोग योग्य इन्फ्रास्ट्रक्चर (एक कमांड बस, एक ऑब्जेक्ट रिक्वेस्ट ब्रोकर, एक HTTP सर्वर) जो मुख्य प्रवाह चलाता है।
- **इंटरसेप्शन बिंदु**: प्रवाह में सुपरिभाषित पल, जैसे “डिस्पैच से पहले”, “डिस्पैच के बाद” और “एरर पर”।
- **इंटरसेप्टर**: वह इंटरफ़ेस जिसे एक एक्सटेंशन लागू करता है, हर सपोर्ट किए गए इंटरसेप्शन बिंदु के लिए एक कॉलबैक।
- **कंक्रीट इंटरसेप्टर**: स्वयं सेवाएँ: ऑथराइज़ेशन, ऑडिटिंग, मेट्रिक्स।
- **कॉन्टेक्स्ट ऑब्जेक्ट**: एक इंटरसेप्शन बिंदु पर उपलब्ध जानकारी और ऑपरेशन। इंटरसेप्टर को स्वयं फ़्रेमवर्क के बजाय एक कॉन्टेक्स्ट देना ही उन्हें आंतरिक हिस्सों तक पहुँचने से रोकता है।
- **डिस्पैचर**: एक बिंदु के लिए रजिस्टर किए गए इंटरसेप्टर रखता है, उन्हें क्रम देता है, और उन्हें कॉल करता है।
- **एप्लिकेशन**: डिस्पैचर के साथ इंटरसेप्टर रजिस्टर करता है, अक्सर स्टार्टअप पर, कभी-कभी रन टाइम पर।

एक सरल कॉलबैक से मुख्य अंतर डिज़ाइन है: फ़्रेमवर्क लेखक पहले से तय करता है कि विस्तार कहाँ अनुमत है, एक एक्सटेंशन क्या देख सकता है, और क्या बदल सकता है। यह इंटरसेप्शन को एक बाद के विचार के बजाय एक नियोजित विस्तार तंत्र बनाता है, और यह फ़्रेमवर्क को विस्तार के लिए खुला रहते हुए संशोधन के लिए बंद रखता है, जो इन्फ्रास्ट्रक्चर पर लागू [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) है।

## संरचना

```mermaid
sequenceDiagram
    participant App as Application
    participant Bus as CommandBus (framework)
    participant D as Dispatcher
    participant Auth as AuthorizationInterceptor
    participant Audit as AuditInterceptor
    participant H as Handler
    App->>D: register(Auth), register(Audit)
    App->>Bus: send(IssueRefund)
    Bus->>D: beforeDispatch(context)
    D->>Auth: beforeDispatch(context)
    Auth-->>D: ok (or context.reject)
    D->>Audit: beforeDispatch(context)
    Bus->>H: handle(command)
    H-->>Bus: result
    Bus->>D: afterDispatch(context with result)
    D->>Audit: afterDispatch(context)
    Bus-->>App: result
```

एप्लिकेशन एक बार इंटरसेप्टर रजिस्टर करता है। हर कमांड पर, बस अपने “डिस्पैच से पहले” इंटरसेप्शन बिंदु पर पहुँचती है, एक कॉन्टेक्स्ट बनाती है, और उसे डिस्पैचर को सौंपती है, जो हर इंटरसेप्टर को क्रम में कॉल करता है। कोई भी इंटरसेप्टर कॉन्टेक्स्ट के ज़रिए कमांड को वीटो कर सकता है। अगर कोई नहीं करता, तो बस हैंडलर को कॉल करती है, फिर “डिस्पैच के बाद” बिंदु पर पहुँचती है और परिणाम जोड़कर प्रक्रिया दोहराती है। हैंडलर कभी नहीं जानता कि इंटरसेप्टर मौजूद हैं।

## उदाहरण

नीचे की कमांड बस में तीन इंटरसेप्शन बिंदु और एक डिस्पैचर है जो इंटरसेप्टर को प्राथमिकता से क्रम देता है। इंटरसेप्टर एक कॉन्टेक्स्ट पाते हैं जो कमांड और कॉलर उजागर करता है, उन्हें बाद के इंटरसेप्टर के लिए एट्रिब्यूट जोड़ने देता है, और प्रोसेसिंग रोकने का एक अकेला नियंत्रित तरीका देता है।

```typescript
interface Command {
  readonly type: string;
  readonly payload: Record<string, unknown>;
}

interface Caller {
  userId: string;
  roles: readonly string[];
}

export class CommandRejectedError extends Error {
  constructor(public readonly commandType: string, public readonly reason: string) {
    super(`${commandType} rejected: ${reason}`);
    this.name = "CommandRejectedError";
  }
}

export class DispatchContext {
  readonly startedAt = performance.now();
  readonly attributes = new Map<string, unknown>();
  result?: unknown;
  error?: unknown;

  constructor(readonly command: Command, readonly caller: Caller) {}

  reject(reason: string): never {
    throw new CommandRejectedError(this.command.type, reason);
  }
}

export interface CommandInterceptor {
  readonly name: string;
  readonly priority?: number; // lower runs first
  beforeDispatch?(context: DispatchContext): void | Promise<void>;
  afterDispatch?(context: DispatchContext): void | Promise<void>;
  onError?(context: DispatchContext): void | Promise<void>;
}

type InterceptionPoint = "beforeDispatch" | "afterDispatch" | "onError";

class InterceptorDispatcher {
  private interceptors: CommandInterceptor[] = [];

  register(interceptor: CommandInterceptor): () => void {
    this.interceptors = [...this.interceptors, interceptor].sort(
      (a, b) => (a.priority ?? 100) - (b.priority ?? 100),
    );
    return () => {
      this.interceptors = this.interceptors.filter((i) => i !== interceptor);
    };
  }

  async fire(point: InterceptionPoint, context: DispatchContext): Promise<void> {
    // "after" and "error" run in reverse order so outer interceptors see the final outcome.
    const ordered = point === "beforeDispatch" ? this.interceptors : this.interceptors.toReversed();
    for (const interceptor of ordered) {
      await interceptor[point]?.(context);
    }
  }
}

type Handler = (command: Command, caller: Caller) => Promise<unknown>;

export class CommandBus {
  private readonly handlers = new Map<string, Handler>();
  readonly interceptors = new InterceptorDispatcher();

  handle(type: string, handler: Handler): void {
    this.handlers.set(type, handler);
  }

  async send<T = unknown>(command: Command, caller: Caller): Promise<T> {
    const handler = this.handlers.get(command.type);
    if (!handler) throw new Error(`No handler for ${command.type}`);

    const context = new DispatchContext(command, caller);
    try {
      await this.interceptors.fire("beforeDispatch", context);
      context.result = await handler(command, caller);
      await this.interceptors.fire("afterDispatch", context);
      return context.result as T;
    } catch (error) {
      context.error = error;
      await this.interceptors.fire("onError", context);
      throw error;
    }
  }
}
```

अब कंक्रीट इंटरसेप्टर। हर एक एक चिंता पर केंद्रित एक छोटा ऑब्जेक्ट है, और उनमें से कोई भी बस के आंतरिक हिस्सों को नहीं छूता:

```typescript
const permissions: Record<string, string> = {
  IssueRefund: "finance",
  CancelOrder: "support",
};

const authorization: CommandInterceptor = {
  name: "authorization",
  priority: 10,
  beforeDispatch(context) {
    const required = permissions[context.command.type];
    if (required && !context.caller.roles.includes(required)) {
      context.reject(`caller lacks role "${required}"`);
    }
  },
};

const audit = (log: AuditLog): CommandInterceptor => ({
  name: "audit",
  priority: 20,
  async afterDispatch(context) {
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome: "succeeded" });
  },
  async onError(context) {
    const outcome = context.error instanceof CommandRejectedError ? "rejected" : "failed";
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome });
  },
});

const metrics = (histogram: Histogram): CommandInterceptor => ({
  name: "metrics",
  priority: 0,
  afterDispatch: (context) => histogram.observe(context.command.type, performance.now() - context.startedAt),
  onError: (context) => histogram.observe(`${context.command.type}:error`, performance.now() - context.startedAt),
});

interface AuditLog { append(entry: { type: string; userId: string; outcome: string }): Promise<void> }
interface Histogram { observe(label: string, ms: number): void }
declare const auditLog: AuditLog;
declare const commandLatency: Histogram;

// Application wiring
const bus = new CommandBus();
bus.handle("IssueRefund", async (command) => ({ refundId: `rf_${command.payload.orderId}` }));

bus.interceptors.register(metrics(commandLatency));
bus.interceptors.register(authorization);
bus.interceptors.register(audit(auditLog));

// A maintenance window can be switched on and off at run time.
const stopMaintenance = bus.interceptors.register({
  name: "maintenance",
  priority: 5,
  beforeDispatch: (context) => context.reject("platform is in a maintenance window"),
});
stopMaintenance();

const refund = await bus.send<{ refundId: string }>(
  { type: "IssueRefund", payload: { orderId: "ord_1042", amountCents: 2_500 } },
  { userId: "u_17", roles: ["finance"] },
);
console.log(refund.refundId); // rf_ord_1042
```

बस भूमिकाओं, ऑडिट लॉग या हिस्टोग्राम के बारे में कुछ नहीं जानती। अगले महीने एक ट्रेसिंग इंटरसेप्टर जोड़ना एक नया ऑब्जेक्ट और एक `register` कॉल है। कॉन्टेक्स्ट ऑब्जेक्ट द्वारपाल है: इंटरसेप्टर कमांड पढ़ सकते हैं, एट्रिब्यूट दर्ज कर सकते हैं, और अस्वीकार कर सकते हैं, लेकिन वे हैंडलर नहीं बदल सकते या रजिस्ट्री साफ़ नहीं कर सकते।

## कब उपयोग करें

- आप एक फ़्रेमवर्क, मिडलवेयर या प्लेटफ़ॉर्म बना रहे हैं जिसका उपयोग कई एप्लिकेशन करते हैं जिनकी क्रॉस-कटिंग ज़रूरतों का आप अनुमान नहीं लगा सकते।
- कई स्वतंत्र चिंताओं (सुरक्षा, ऑडिटिंग, मेट्रिक्स, ट्रेसिंग, टेनेंसी) को एक ही मुख्य प्रवाह को देखना या प्रभावित करना है।
- एक्सटेंशन को फ़्रेमवर्क को फिर से कंपाइल या डिप्लॉय किए बिना जोड़ा, हटाया या फिर से क्रमबद्ध किया जाना चाहिए, कभी-कभी रन टाइम पर।
- आप ठीक-ठीक नियंत्रित करना चाहते हैं कि एक्सटेंशन क्या देख और कर सकते हैं, बजाय उन्हें कोर को सबक्लास या पैच करने देने के।
- आपके पास पहले से एक स्वाभाविक इवेंट संरचना है (रिक्वेस्ट अंदर, रिस्पॉन्स बाहर, एरर) जो मुट्ठी भर इंटरसेप्शन बिंदुओं से मैप होती है।

## कब उपयोग न करें

- आप एक प्रवाह और एक या दो चिंताओं वाला एप्लिकेशन कोड लिख रहे हैं। फ़ंक्शन को सीधे कॉल करें।
- आपको एक फ़्रेमवर्क नहीं, एक अकेले ऑब्जेक्ट को लपेटना है। एक [डेकोरेटर](../डेकोरेटर/) या [प्रॉक्सी](../प्रॉक्सी/) सरल है और उसे रजिस्ट्रेशन, प्राथमिकताओं या एक कॉन्टेक्स्ट टाइप की ज़रूरत नहीं।
- हर क़दम को तय करना चाहिए कि नियंत्रण अगले को देना है या नहीं और वह स्वतंत्र रूप से शॉर्ट-सर्किट कर सकता है। वह एक [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/) या एक मिडलवेयर [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/) है, जहाँ हर तत्व स्पष्ट रूप से `next()` कॉल करता है।
- लिसनर को केवल यह बताया जाना है कि कुछ हुआ और उन्हें उसे कभी प्रभावित नहीं करना चाहिए। सादी [ऑब्ज़र्वर](../ऑब्ज़र्वर/) सूचनाएँ काफ़ी हैं।
- इंटरसेप्शन बिंदु इतने सूक्ष्म होंगे (हर मेथड कॉल) कि आप वास्तव में आस्पेक्ट-ओरिएंटेड प्रोग्रामिंग या एक भाषा-स्तरीय प्रॉक्सी चाहते हैं, उन सभी डीबग-योग्यता लागतों के साथ जो वह लाती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| फ़्रेमवर्क बदले बिना नई सेवाएँ जोड़ी जाती हैं | नियंत्रण प्रवाह निहित हो जाता है; बस पढ़ने से यह नहीं पता चलता कि क्या चलता है |
| चिंताएँ छोटे, स्वतंत्र रूप से टेस्ट योग्य ऑब्जेक्ट में अलग होती हैं | इंटरसेप्टर का क्रम सूक्ष्म बग का एक स्रोत है |
| इंटरसेप्टर रन टाइम पर रजिस्टर और हटाए जा सकते हैं | हर इंटरसेप्शन बिंदु ओवरहेड जोड़ता है, तब भी जब उसका शायद ही उपयोग हो |
| कॉन्टेक्स्ट ऑब्जेक्ट सीमित करता है कि एक्सटेंशन क्या छू सकते हैं | सही बिंदु और कॉन्टेक्स्ट पहले से डिज़ाइन करना कठिन है; बहुत कम बेकार है, बहुत अधिक एक रखरखाव बोझ |
| फ़्रेमवर्क को एक स्थिर, दस्तावेज़ित विस्तार सतह मिलती है | एक दुर्व्यवहार करने वाला इंटरसेप्टर (धीमा, एरर फेंकने वाला, बदलाव करने वाला) हर रिक्वेस्ट को ख़राब करता है |

केंद्रीय तनाव खुलेपन और नियंत्रण के बीच है। हर इंटरसेप्शन बिंदु और कॉन्टेक्स्ट पर हर फ़ील्ड एक्सटेंशन लेखकों से एक वादा है, और वादे वापस लेना कठिन है। बहुत कम बिंदु और लोग आपका फ़्रेमवर्क फ़ोर्क करते हैं; बहुत अधिक और आप उसे कभी रीफ़ैक्टर नहीं कर सकते। उन चिंताओं से शुरू करें जो लोग वास्तव में माँगते हैं, उनकी सेवा करने वाला सबसे संकीर्ण कॉन्टेक्स्ट उजागर करें, और बिंदु तभी जोड़ें जब किसी असली इंटरसेप्टर को उसकी ज़रूरत हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्रम को स्पष्ट रूप से परिभाषित करें।** रजिस्ट्रेशन क्रम के बजाय प्राथमिकताओं या नामित चरणों का उपयोग करें। “बाद” वाले कॉलबैक को उल्टे क्रम में चलाएँ ताकि पहला अंदर आने वाला इंटरसेप्टर बाकी सबको लपेटे, जैसा उदाहरण करता है।
- **तय करें कि एरर कैसे फैलते हैं।** क्या एक विफल ऑडिट इंटरसेप्टर को कमांड विफल करना चाहिए? आमतौर पर नहीं; गैर-महत्वपूर्ण इंटरसेप्टर को लपेटें ताकि उनके एरर लॉग होकर निगल लिए जाएँ, और केवल ऑथराइज़ेशन जैसे द्वारपालों को एरर फेंकने दें।
- **कॉन्टेक्स्ट को संकीर्ण रखें।** डेटा और कुछ ऑपरेशन उजागर करें, फ़्रेमवर्क इंस्टेंस नहीं। सब कुछ उजागर करने वाला एक कॉन्टेक्स्ट पैटर्न को monkey patching में बदल देता है।
- **ख़ाली मामले को सस्ता बनाएँ।** जब किसी बिंदु के लिए कोई इंटरसेप्टर रजिस्टर न हो, तो कॉन्टेक्स्ट बनाना या इटरेट करना छोड़ दें।
- **एक इंटरफ़ेस या कई पर विचार करें।** POSA2 कई कॉलबैक वाले एक अकेले इंटरसेप्टर इंटरफ़ेस और हर इंटरसेप्शन बिंदु के लिए एक इंटरफ़ेस दोनों पर चर्चा करता है। TypeScript में वैकल्पिक मेथड एकल-इंटरफ़ेस रूप को सुविधाजनक बनाते हैं।
- **पुनःप्रवेश के आश्चर्यों से बचें।** उसी बस से दूसरा कमांड भेजने वाला इंटरसेप्टर स्वयं को रिकर्सिव रूप से ट्रिगर कर सकता है; इसका पता लगाएँ या इसे निषिद्ध करें।
- **इंटरसेप्टर को अकेले टेस्ट करें।** हर कंक्रीट इंटरसेप्टर को हाथ से एक कॉन्टेक्स्ट बनाकर टेस्ट किया जा सकता है; फ़्रेमवर्क को एक बार एक रिकॉर्डिंग इंटरसेप्टर के साथ टेस्ट करें जो असर्ट करता है कि बिंदु क्रम में चलते हैं।

## ज्ञात उपयोग

- CORBA Portable Interceptors, जो ORB (ऑब्जेक्ट रिक्वेस्ट ब्रोकर) को क्लाइंट और सर्वर पक्षों पर रिक्वेस्ट इंटरसेप्टर कॉल करने देते हैं; POSA2 इस वंश पर बहुत निर्भर है।
- Jakarta EE (पहले Java EE) Interceptors, `@AroundInvoke` और संबंधित एनोटेशन के साथ प्रबंधित बीन्स पर लागू।
- अधिकांश भाषा कार्यान्वयनों में, क्लाइंट और सर्वर दोनों पर, यूनरी और स्ट्रीमिंग कॉल के लिए gRPC इंटरसेप्टर।
- JavaScript HTTP क्लाइंट में Axios रिक्वेस्ट और रिस्पॉन्स इंटरसेप्टर।
- `preHandle`, `postHandle` और `afterCompletion` कॉलबैक के साथ Spring MVC का `HandlerInterceptor`।
- Apache CXF और कई एंटरप्राइज़ सर्विस बस अपनी पूरी प्रोसेसिंग श्रृंखला चरणों में व्यवस्थित इंटरसेप्टर से बनाते हैं।

## संबंधित पैटर्न

- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/): हर हैंडलर स्पष्ट रूप से नियंत्रण आगे देता है; इंटरसेप्टर एक डिस्पैचर द्वारा तय बिंदुओं पर कॉल किए जाते हैं और स्वयं प्रवाह नहीं चलाते।
- [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/): मिडलवेयर जो `next()` कॉल के साथ एक रिक्वेस्ट को लपेटता है; कई फ़्रेमवर्क अपने मिडलवेयर को “इंटरसेप्टर” कहते हैं, और व्यवहार में दोनों धुंधले हो जाते हैं।
- [डेकोरेटर](../डेकोरेटर/): व्यवहार जोड़ने के लिए एक ऑब्जेक्ट को लपेटता है; इंटरसेप्टर एक फ़्रेमवर्क के इवेंट में, उसकी संभाली हर रिक्वेस्ट के लिए, व्यवहार जोड़ता है।
- [प्रॉक्सी](../प्रॉक्सी/): एक स्थानापन्न जो एक ऑब्जेक्ट की कॉल को इंटरसेप्ट कर सकता है; डायनामिक प्रॉक्सी इंटरसेप्शन बिंदु लागू करने का एक आम तरीका हैं।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): प्रभाव के बिना सूचना; एक इंटरसेप्टर वीटो या संशोधित भी कर सकता है।
- [प्लगइन](../प्लगइन/) और [माइक्रोकर्नेल आर्किटेक्चर](../माइक्रोकर्नेल-आर्किटेक्चर/): व्यापक विस्तार तरीके जिनमें इंटरसेप्टर अक्सर हुक तंत्र होते हैं।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): वह सिद्धांत जिसे इंटरसेप्शन बिंदु फ़्रेमवर्क के लिए व्यवहार में लाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मूल Interceptor पैटर्न विवरण। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Frank Buschmann, Kevlin Henney और Douglas C. Schmidt, *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*, Wiley, 2007। मिडलवेयर के लिए एक बड़ी पैटर्न भाषा के भीतर Interceptor को रखती है।
- Jakarta EE, “Jakarta Interceptors” विनिर्देश। <https://jakarta.ee/specifications/interceptors/>
- gRPC दस्तावेज़, “Interceptors”। <https://grpc.io/docs/guides/interceptors/>
- Axios दस्तावेज़, “Interceptors”। <https://axios-http.com/docs/interceptors>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Chain of Responsibility, Decorator और Proxy के लिए, वे पैटर्न जिनसे Interceptor की सबसे अधिक तुलना होती है।
- Wikipedia, “Interceptor pattern”। <https://en.wikipedia.org/wiki/Interceptor_pattern>
