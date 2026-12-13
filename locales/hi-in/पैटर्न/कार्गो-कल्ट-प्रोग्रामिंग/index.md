---
title: कार्गो कल्ट प्रोग्रामिंग
slug: कार्गो-कल्ट-प्रोग्रामिंग
category: anti-patterns
kind: anti-pattern
summary: कोड, उपकरण, या प्रक्रियाएँ उनके बाहरी रूप के लिए नक़ल की जाती हैं, यह समझे बिना कि वे जहाँ से आईं वहाँ क्यों काम करती थीं, इसलिए वे कुछ उपयोगी नहीं करतीं या हानि पहुँचाती हैं।
aliases:
  - कार्गो कल्ट प्रोग्रामिंग
  - अंधानुकरण प्रोग्रामिंग
  - संयोग द्वारा प्रोग्रामिंग
  - Cargo Cult Programming
  - Cargo Cult Software Engineering
  - Programming by Coincidence
tags:
  - craftsmanship
  - understanding
  - code-quality
  - process
  - technical-debt
related:
  - कॉपी-पेस्ट-प्रोग्रामिंग
  - गोल्डन-हैमर
  - लावा-फ़्लो
  - डेड-कोड
  - कैरेक्टराइज़ेशन-टेस्ट
  - स्पाइक
  - इसे-सरल-रखें
  - नैनोसर्विसेज़
---
# कार्गो कल्ट प्रोग्रामिंग

## सारांश

cargo cult programming ऐसे कोड, configuration, उपकरणों, या प्रक्रिया चरणों का अनुष्ठानिक समावेश है जो उस जगह कोई वास्तविक उद्देश्य पूरा नहीं करते जहाँ उनका उपयोग होता है। लेखक ने उन्हें इसलिए नक़ल किया क्योंकि वे एक काम करने वाले सिस्टम, एक लोकप्रिय blog post, या एक वरिष्ठ सहकर्मी के कोड में दिखे, और मान लिया कि रूप परिणाम लाएगा। क्योंकि कोई नहीं समझता कि अनुष्ठान वहाँ क्यों है, कोई इसे हटाने की हिम्मत नहीं करता, और codebase उन पंक्तियों से भर जाता है जो सबसे अच्छे में शोर हैं और सबसे बुरे में bugs।

## अन्य नाम

Steve McConnell ने “Cargo Cult Software Engineering” (2000) में इस विचार को पूरे संगठनों पर लागू किया। Andrew Hunt और David Thomas *The Pragmatic Programmer* में व्यक्तिगत आदत को “संयोग द्वारा प्रोग्रामिंग” (programming by coincidence) के रूप में वर्णित करते हैं: कोड जो उन कारणों से काम करता है जिन्हें लेखक नहीं जानता, इसलिए यह उन कारणों से काम करना बंद कर सकता है जिन्हें लेखक नहीं समझेगा। कुछ टीमें “वूडू कोड” (voodoo code) या “जादुई मंत्र” (magic incantations) कहती हैं।

## लक्षण

रूपक Richard Feynman के 1974 के Caltech दीक्षांत भाषण, “Cargo Cult Science”, से आता है। Feynman ने दक्षिण प्रशांत में [cargo cults](https://en.wikipedia.org/wiki/Cargo_cult) का वर्णन किया जिन्होंने, द्वितीय विश्व युद्ध के बाद, इस आशा में नक़ली runways और control towers बनाए कि cargo विमान फिर से उतरेंगे। सब कुछ सही दिखता था; विमान नहीं आए। कोड में, समतुल्य ऐसा दिखता है:

- **पंक्तियाँ जिन्हें कोई समझा नहीं सकता।** पूछें “यह यहाँ क्यों है?” और उत्तर है “यह उदाहरण में था”, “इसने एक बार कुछ ठीक किया”, या “उसे मत छुओ”।
- **रक्षात्मक अनुष्ठान।** एक type के पहले से एक मान की गारंटी देने के बाद अनावश्यक null जाँचें, `try`/`catch` blocks जो वही त्रुटि पकड़कर फिर से फेंकते हैं, data की गहरी प्रतियाँ जिन्हें कोई बदलता नहीं।
- **सुधारों के रूप में sleeps और retries।** एक `sleep(500)` जिसने “race condition हल की” या एक operation के आसपास लपेटा retry जो निर्धारक रूप से विफल होता है।
- **समस्या के बिना patterns।** एक class के लिए एक factory जिसका एक implementation है और कभी होगा नहीं, एक 400-पंक्ति सर्विस के अंदर एक event bus, एक repository जो दूसरी repository को लपेटती है।
- **थोक में नक़ल किया configuration।** build settings, compiler flags, या Kubernetes manifests दूसरे project से paste किए, उन features के विकल्पों सहित जिनका यह project उपयोग नहीं करता।
- **प्रक्रिया नाटक।** stand-ups जहाँ कोई नहीं सुनता, story points जिनका कोई निर्णयों के लिए उपयोग नहीं करता, एक microservice विभाजन क्योंकि एक प्रसिद्ध कंपनी ने यह किया। McConnell का बिंदु यह है कि सफल संगठनों के दृश्य अभ्यासों की उनके अंतर्निहित अनुशासन के बिना नक़ल करना रूप उत्पन्न करता है और परिणामों में से कोई नहीं।
- **समीक्षाओं में अंधविश्वास।** समीक्षक “क्योंकि यह best practice है” एक construct माँगते हैं और नहीं कह सकते कि यह यहाँ कौन सी समस्या रोकता है।

## कारण

- **समय दबाव।** काम करने वाले एक snippet की नक़ल करना इसे समझने से तेज़ है। समय-सीमा के तहत, “यह काम करता है” merge के लिए काफ़ी है।
- **स्पष्टीकरण के बिना उदाहरणों से सीखना।** tutorials, Q&A sites पर उत्तर, और उत्पन्न कोड दिखाते हैं कि क्या type करना है, क्यों नहीं। वह context जिसने snippet को सही बनाया अदृश्य है।
- **अधिकार और नक़ल।** “Google यह करता है”, “framework का sample app यह करता है”, या “हमारे principal engineer हमेशा इसे ऐसे लिखते हैं” तर्क की जगह लेते हैं।
- **चीज़ें तोड़ने का डर।** परीक्षणों के बिना एक codebase में, कोई एक अजीब पंक्ति नहीं हटाता कहीं यह मायने न रखती हो। अनुष्ठान अनिश्चित काल तक बचता है और [लावा फ़्लो](../लावा-फ़्लो/) बन जाता है।
- **क्रमचय द्वारा debugging।** एक developer चीज़ें तब तक बदलता है जब तक लक्षण गायब न हो, फिर हर बदलाव रखता है, उन सहित जिनका कोई प्रभाव नहीं था।
- **पुरानी सलाह।** कुछ अनुष्ठान कभी सही थे: पुराने browser bugs के लिए, लंबे समय से अपग्रेड हुए एक library version के लिए, या भाषा features के लिए जो अभी मौजूद नहीं थीं, workarounds। कारण समाप्त हो गया; कोड नहीं हुआ।

## परिणाम

- **छिपे bugs।** अनुष्ठान तटस्थ नहीं हैं। एक गहरी प्रति के रूप में उपयोग किया JSON round-trip चुपचाप `Date` objects को strings में बदल देता है। एक non-idempotent भुगतान call के आसपास एक retry एक ग्राहक से दो बार शुल्क ले सकता है।
- **छिपे मूल कारण।** एक `sleep` जो एक race condition छिपाता है इसे दुर्लभ बनाता है, ग़ायब नहीं। यह production में, भार के तहत, लौटता है, जहाँ इसका निदान सबसे कठिन है।
- **पढ़ने की लागत।** हर पंक्ति जिसका एक पाठक को मूल्यांकन करना और फिर ख़ारिज करना होता है समझ पर एक कर है। अनुष्ठान पाठकों को सरसरी नज़र से पढ़ने के लिए भी प्रशिक्षित करते हैं, इसलिए वास्तविक तर्क छूट जाता है।
- **फैलता अंधविश्वास।** cargo cult कोड स्वयं नक़ल किया जाता है। एक template में एक अस्पष्ट workaround सर्विसों के एक बेड़े में चालीस बन जाता है।
- **महँगा architecture।** सिस्टम स्तर पर, उनके द्वारा हल की गई समस्या के बिना microservices, event sourcing, या एक service mesh अपनाना बिना लाभ के परिचालन लागत जोड़ता है; चरम मामला [नैनोसर्विसेज़](../नैनोसर्विसेज़/) है।
- **रुकी सीख।** एक टीम जो बिना समझे नक़ल करती है वह निर्णय-क्षमता नहीं बनाती जिसकी इसे तब ज़रूरत है जब नक़ल किया उत्तर फ़िट होना बंद कर दे।

## उदाहरण

यहाँ एक payment webhook handler है जो दो वर्षों में tutorials, एक vendor sample, और कुछ देर-रात की घटना सुधारों से जोड़ा गया। हर पंक्ति जिसने भी इसे जोड़ा उसे उचित लगी।

```typescript
"use strict"; // copied from an old script; ES modules are already strict

interface PaymentEvent {
  id: string;
  type: "payment.succeeded" | "payment.failed";
  orderId: string;
  amountCents: number;
  occurredAt: Date;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class PaymentWebhookHandler {
  constructor(private readonly orders: OrderStore, private readonly mailer: Mailer) {}

  async handle(raw: unknown): Promise<void> {
    const self = this; // "for callbacks"; arrow functions already bind this
    try {
      const event = JSON.parse(JSON.stringify(raw)) as PaymentEvent; // "defensive copy"
      if (event !== null && event !== undefined && typeof event === "object" && event) {
        await sleep(500); // fixed the duplicate-email bug in March

        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            if (event.type === "payment.succeeded") {
              await self.orders.markPaid(event.orderId, event.amountCents);
              await self.mailer.sendReceipt(event.orderId);
            }
            break;
          } catch (err) {
            if (attempt === 2) throw err;
          }
        }
      }
    } catch (e) {
      throw e; // "always handle errors"
    }
  }
}

declare interface OrderStore { markPaid(orderId: string, cents: number): Promise<void> }
declare interface Mailer { sendReceipt(orderId: string): Promise<void> }
```

इसमें से गुज़रें। JSON round-trip एक cast है, सत्यापन नहीं: `raw` कोई भी आकार हो सकता है और type assertion अन्यथा दिखावा करता है, जबकि `occurredAt` एक string बन जाएगा अगर यह कभी एक `Date` था। चार-भाग null जाँच स्वयं को दोहराती है। बाहरी `try`/`catch` कुछ नहीं करता। `sleep(500)` ने duplicate receipts को “ठीक” किया क्योंकि payment provider webhooks को जल्दी retry करता है और देरी ने दो deliveries के overlap होने की संभावना कम कर दी, इसलिए वास्तविक समस्या, एक handler जो idempotent नहीं, अभी भी वहाँ है। retry loop इसे बदतर बनाता है: अगर `markPaid` सफल होने के बाद `sendReceipt` विफल होता है, तो loop order को फिर से paid चिह्नित करता है और receipt फिर से भेजता है। और कुछ भी सत्यापित नहीं करता कि अनुरोध payment provider से आया भी।

## रीफ़ैक्टर किया गया समाधान

इलाज समझ है, पंक्ति दर पंक्ति लागू। हर construct के लिए, पूछें कि यह आज इस कोड में कौन सी समस्या हल करता है। जिसका उत्तर है उसे रखें, जो एक वास्तविक समस्या को बुरी तरह हल करता है उसे बदलें, और बाक़ी को हटाएँ। जब आप नहीं जानते, पंक्ति को “बस कहीं” छोड़ने के बजाय एक प्रयोग या एक [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) से पता लगाएँ। एक छोटा [स्पाइक](../स्पाइक/) अक्सर यह सीखने का सबसे सस्ता तरीका है कि एक library या platform को वास्तव में क्या चाहिए।

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

type PaymentEvent =
  | { id: string; type: "payment.succeeded"; orderId: string; amountCents: number }
  | { id: string; type: "payment.failed"; orderId: string; reason: string };

// Parse once at the boundary; after this, the type is true.
function parsePaymentEvent(body: string): PaymentEvent {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new Error("Event must be an object");
  const { id, type, orderId, amountCents, reason } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof orderId !== "string") throw new Error("Missing ids");
  if (type === "payment.succeeded" && typeof amountCents === "number" && Number.isInteger(amountCents)) {
    return { id, type, orderId, amountCents };
  }
  if (type === "payment.failed" && typeof reason === "string") {
    return { id, type, orderId, reason };
  }
  throw new Error(`Unsupported event: ${String(type)}`);
}

export class PaymentWebhookHandler {
  constructor(
    private readonly secret: string,
    private readonly processed: ProcessedEventStore,
    private readonly orders: OrderStore,
    private readonly mailer: Mailer,
  ) {}

  async handle(body: string, signatureHex: string): Promise<"processed" | "duplicate"> {
    this.verifySignature(body, signatureHex);
    const event = parsePaymentEvent(body);

    // Idempotency replaces the sleep: a redelivered event is a no-op.
    const firstTime = await this.processed.claim(event.id);
    if (!firstTime) return "duplicate";

    if (event.type === "payment.succeeded") {
      await this.orders.markPaid(event.orderId, event.amountCents);
      await this.mailer.sendReceipt(event.orderId);
    } else {
      await this.orders.markPaymentFailed(event.orderId, event.reason);
    }
    return "processed";
  }

  private verifySignature(body: string, signatureHex: string): void {
    const expected = createHmac("sha256", this.secret).update(body).digest();
    const given = Buffer.from(signatureHex, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new Error("Invalid webhook signature");
    }
  }
}

interface ProcessedEventStore { claim(eventId: string): Promise<boolean> } // atomic insert-if-absent
interface OrderStore {
  markPaid(orderId: string, cents: number): Promise<void>;
  markPaymentFailed(orderId: string, reason: string): Promise<void>;
}
interface Mailer { sendReceipt(orderId: string): Promise<void> }

// Usage in an HTTP route:
// const result = await handler.handle(rawBody, request.headers["x-signature"]);
```

हर शेष पंक्ति का एक कारण है जिसे आप बता सकते हैं। signature जाँच मौजूद है क्योंकि webhooks सार्वजनिक internet से आते हैं। सीमा पर parsing नक़ली प्रति और null जाँचों दोनों को बदलता है। idempotent `claim` sleep को बदलता है क्योंकि वास्तविक समस्या duplicate delivery थी। retry loop चला गया; provider पहले से विफल webhooks को retry करता है, इसलिए handler को ज़ोर से विफल होना चाहिए और इसे करने देना चाहिए। (एक production संस्करण यह भी दर्ज करेगा कि क्या receipt भेजी गई, ताकि दो calls के बीच एक crash पुनर्प्राप्त किया जा सके; [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) देखें।)

वही विधि प्रक्रिया और architecture के लिए काम करती है। एक अभ्यास अपनाने से पहले, लिखें कि यह कौन सी समस्या हल करता है और आप कैसे जानेंगे कि यह काम कर रहा है। अगर एक दैनिक stand-up, एक microservice सीमा, या एक code-review checklist उसका उत्तर नहीं दे सकती, तो यह एक अनुष्ठान है। [इसे सरल रखें](../इसे-सरल-रखें/) की भावना में, उस सबसे सरल चीज़ को प्राथमिकता दें जो एक समस्या हल करती है जो वास्तव में आपके पास है।

## कब उपयोग करें

पूरी समझ के बिना नक़ल करना कभी-कभी एक समझदार, अस्थायी चुनाव है, जब तक आप जानते हैं कि आप यही कर रहे हैं:

- **एक वेंडर के प्रलेखित एकीकरण का ठीक से पालन करना।** ओऑथ प्रवाह या टीएलएस कॉन्फ़िगरेशन जैसे सुरक्षा-संवेदनशील सेटअप के लिए, आधिकारिक नुस्ख़े की नक़ल करना अक्सर तात्कालिक रचना से सुरक्षित है। इसे ऐसा चिह्नित करें और स्रोत लिंक करें।
- **एक प्रोटोटाइप चलाना।** एक फेंकने योग्य [स्पाइक](../स्पाइक/) में, यह देखने के लिए एक काम करने वाला उदाहरण पेस्ट करना कि क्या एक दृष्टिकोण व्यवहार्य है ठीक है। अनुष्ठान प्रोडक्शन कोड में नहीं बचना चाहिए।
- **परीक्षण पर एक अभ्यास अपनाना।** एक निश्चित अवधि के लिए दूसरी टीम की एक प्रक्रिया “जैसी लिखी” आज़माना, फिर समीक्षा करना कि क्या इसने मदद की, एक प्रयोग है, एक पंथ नहीं।
- **पुराने कोड में व्यवहार संरक्षित करना जिसका आप अभी परीक्षण नहीं कर सकते।** एक अजीब पंक्ति को तब तक जगह पर छोड़ना जब तक एक कैरेक्टराइज़ेशन टेस्ट सिद्ध न करे कि इसे हटाना सुरक्षित है विवेक है। ऐसा कहते हुए एक टिप्पणी छोड़ें।

## कब उपयोग न करें

- **जब कोड बनाए रखा जाएगा।** हर अस्पष्ट पंक्ति किसी और का रहस्य बन जाती है और, अंततः, [डेड कोड](../डेड-कोड/) या Lava Flow।
- **जब नक़ल किया construct व्यवहार बदलता है।** retries, sleeps, clones, और catch-all handlers सभी शब्दार्थ बदलते हैं; यह जाने बिना कि वे यहाँ क्या करते हैं उन्हें कभी न जोड़ें।
- **जब यह एक लक्षण का सुधार है।** अगर एक sleep, एक retry, या एक cache ने “bug को ग़ायब कर दिया”, तो आपने bug नहीं पाया।
- **architecture चुनते समय।** एक बड़ी-कंपनी architecture अपनाना क्योंकि यह उनके लिए काम किया एक cargo cult है जब तक आप उनकी समस्या साझा न करें। ऐसे ही टीमें एक [गोल्डन हैमर](../गोल्डन-हैमर/) के साथ समाप्त होती हैं जिसे उन्होंने चुना भी नहीं।
- **जब समीक्षक नियम नहीं समझा सकते।** बिना बताए कारण के “best practice” को समीक्षा में चुनौती दी जानी चाहिए, विनम्रता से और हर बार।

## संबंधित पैटर्न

- [कॉपी-पेस्ट प्रोग्रामिंग](../कॉपी-पेस्ट-प्रोग्रामिंग/): दोहराव के बारे में; cargo cult programming लापता समझ के बारे में है। paste किया कोड cargo cult अनुष्ठानों का एक सामान्य वाहक है।
- [गोल्डन हैमर](../गोल्डन-हैमर/): एक परिचित उपकरण को हर जगह लागू करना क्योंकि आप इसे जानते हैं; cargo cult एक अपरिचित को लागू करता है क्योंकि किसी और ने इसका उपयोग किया।
- [लावा फ़्लो](../लावा-फ़्लो/): cargo cult कोड क्या बन जाता है जब कोई इसे याद नहीं करता और सब इसे हटाने से डरते हैं।
- [डेड कोड](../डेड-कोड/): कई अनुष्ठान कुछ भी नहीं करते और बस हटा दिए जाने चाहिए।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): यह पता लगाने का सुरक्षित तरीका कि क्या एक रहस्यमय पंक्ति मायने रखती है।
- [स्पाइक](../स्पाइक/): एक timeboxed प्रयोग जो वह समझ बनाता है जिसकी cargo cult कोड में कमी है।
- [इसे सरल रखें](../इसे-सरल-रखें/): वह सिद्धांत जो हर पंक्ति को अपनी जगह उचित ठहराने को कहता है।
- [नैनोसर्विसेज़](../नैनोसर्विसेज़/): एक architectural cargo cult, सर्विसों को विभाजित करना क्योंकि विभाजन फ़ैशनेबल है।

## संदर्भ और आगे पढ़ने के लिए

- Richard P. Feynman, “Cargo Cult Science”, Caltech दीक्षांत भाषण, 1974, *Engineering and Science* 37(7), जून 1974 में प्रकाशित। *"Surely You're Joking, Mr. Feynman!"*, W. W. Norton, 1985 में पुनर्मुद्रित। <https://calteches.library.caltech.edu/51/2/CargoCult.htm>
- Steve McConnell, “Cargo Cult Software Engineering”, *IEEE Software* 17(2), मार्च/अप्रैल 2000। रूपक को उन संगठनों पर लागू करता है जो सफल टीमों के दृश्य अभ्यासों की नक़ल करते हैं।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; 20वाँ वर्षगाँठ संस्करण, 2019। विषय “Programming by Coincidence” देखें।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। characterization tests और यह सीखने के अन्य तरीके कि मौजूदा कोड वास्तव में क्या करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। dead code और speculative generality को सुरक्षित रूप से हटाना। <https://refactoring.com/>
- Wikipedia, “Cargo cult programming”। <https://en.wikipedia.org/wiki/Cargo_cult_programming>
- Wikipedia, “Cargo cult science”। <https://en.wikipedia.org/wiki/Cargo_cult_science>
- Wikipedia, “Cargo cult”। <https://en.wikipedia.org/wiki/Cargo_cult>
