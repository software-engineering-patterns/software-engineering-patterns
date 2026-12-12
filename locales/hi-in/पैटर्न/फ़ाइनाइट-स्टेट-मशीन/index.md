---
title: फ़ाइनाइट-स्टेट मशीन
slug: फ़ाइनाइट-स्टेट-मशीन
category: object-oriented-design
kind: pattern
summary: किसी कंपोनेंट के जीवनचक्र को नामित स्टेट के एक तय समूह और उनके बीच स्पष्ट, इवेंट-संचालित ट्रांज़िशन के रूप में मॉडल करें, ताकि हर अनुमत बदलाव घोषित हो और हर दूसरा बदलाव अस्वीकार हो।
aliases:
  - FSM
  - स्टेट मशीन
  - परिमित ऑटोमेटन
  - State machine
  - Finite automaton
tags:
  - state
  - behavioral
  - modeling
  - workflow
related:
  - स्टेट
  - टाइपस्टेट
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - रिड्यूसर
  - सागा
  - प्रोसेस-मैनेजर
  - इवेंट-सोर्सिंग
  - बीजगणितीय-डेटा-टाइप
---
# फ़ाइनाइट-स्टेट मशीन

## सारांश

एक [फ़ाइनाइट-स्टेट मशीन](https://en.wikipedia.org/wiki/Finite-state_machine) (FSM) किसी ऐसी चीज़ का वर्णन करती है जो हमेशा परिमित संख्या वाली स्टेट में से ठीक एक में होती है और उनके बीच केवल इवेंट के जवाब में, आपके द्वारा पहले से सूचीबद्ध ट्रांज़िशन के साथ चलती है। एक डिज़ाइन पैटर्न के रूप में, यह बिखरे बूलियन फ़्लैग और तदर्थ स्टेटस जाँचों को एक स्पष्ट मॉडल से बदल देती है: स्टेट, इवेंट, अनुमत ट्रांज़िशन, उन पर कोई गार्ड, और हर ट्रांज़िशन द्वारा ट्रिगर साइड इफ़ेक्ट। जो कुछ भी मॉडल में नहीं है वह एक एरर है जिसे आप पता लगा सकते हैं, लॉग कर सकते हैं और टेस्ट कर सकते हैं।

## अन्य नाम

FSM, स्टेट मशीन (State machine), परिमित ऑटोमेटन (Finite automaton)। नेस्टेड स्टेट, समानांतर क्षेत्रों और इतिहास वाला विस्तारित रूप स्टेटचार्ट है, जिसे David Harel ने 1987 में पेश किया और UML (Unified Modeling Language) में [UML स्टेट मशीन](https://en.wikipedia.org/wiki/UML_state_machine) के रूप में अपनाया गया।

## उद्देश्य

किसी कंपोनेंट के वैध जीवनचक्र को स्पष्ट और लागू करने योग्य बनाना: हर स्टेट को नाम देना, हर इवेंट को नाम देना, ठीक-ठीक परिभाषित करना कि कौन-सा इवेंट किस स्टेट को किस अगली स्टेट में ले जाता है, और बाकी सब को अस्वीकार करना।

## समस्या

एक ऑर्डर सर्विस एक `status` स्ट्रिंग और कुछ बूलियन से शुरू हुई। दो सालों में इसमें `isPaid`, `isShipped`, `isCanceled`, `refundIssued`, `trackingNumber` और `packedAt` जुड़ गए। हर एंडपॉइंट एक अलग संयोजन जाँचता है:

```typescript
if (order.isPaid && !order.isCanceled && !order.isShipped) { /* allow cancel with refund */ }
if (order.status === "packed" || (order.isPaid && order.packedAt)) { /* allow ship */ }
```

छह बूलियन के साथ 64 संयोजन हैं, और डेटाबेस में कई ऐसे हैं जो असंभव होने चाहिए: ऐसे ऑर्डर जो रद्द भी हैं और भेजे भी गए, ऐसे ऑर्डर पर रिफ़ंड जिनका कभी भुगतान नहीं हुआ, एक रद्द ऑर्डर पर एक ट्रैकिंग नंबर। देर से आने वाला एक वेयरहाउस वेबहुक एक ऐसा ऑर्डर भेज देता है जिसे एक ग्राहक ने एक मिनट पहले रद्द किया था। पेमेंट वेबहुक का एक रीट्राई एक रिफ़ंड किए गए ऑर्डर को फिर से भुगतान किया हुआ चिह्नित कर देता है। कोई भी पाँच फ़ाइलें पढ़े बिना सरल प्रश्न “पैक किए गए ऑर्डर के साथ क्या हो सकता है?” का उत्तर नहीं दे सकता।

असली जीवनचक्र छोटा है और व्यवसाय द्वारा अच्छी तरह समझा हुआ है: दिया गया, भुगतान हुआ, पैक हुआ, भेजा गया, पहुँचाया गया, और अंत के रूप में रद्द और रिफ़ंड। कोड ने बस इसे कभी एक जगह नहीं लिखा।

## संदर्भ और प्रभावी कारक

- **डोमेन का एक जीवनचक्र है।** ऑर्डर, भुगतान, टिकट, दस्तावेज़, डिवाइस और कनेक्शन सभी पहचानने योग्य चरणों से गुज़रते हैं।
- **इवेंट कई स्रोतों से आते हैं।** उपयोगकर्ता क्रियाएँ, वेबहुक, टाइमर और रीट्राई देर से, दो बार, या क्रम से बाहर आ सकते हैं।
- **कुछ संयोजन अवैध हैं।** मॉडल को उन्हें केवल हतोत्साहित नहीं, असंभव बनाना चाहिए।
- **व्यवहार वर्तमान चरण पर निर्भर करता है।** “रद्द करें” का मतलब एक स्टेट में स्टॉक मुक्त करना, दूसरी में रिफ़ंड और मुक्त करना है, और तीसरी में निषिद्ध है।
- **व्यवसाय नियम देखना चाहता है।** एक डायग्राम जिसकी प्रोडक्ट मालिक समीक्षा कर सकें मूल्यवान है, और डायग्राम और कोड के बीच भटकाव महँगा है।
- **बहुत अधिक औपचारिकता नुक़सान करती है।** दो-स्टेट टॉगल को एक फ़्रेमवर्क की ज़रूरत नहीं, और सैकड़ों ट्रांज़िशन वाली एक विशाल सपाट मशीन अपठनीय हो जाती है।

## समाधान

जीवनचक्र को स्पष्ट रूप से मॉडल करें:

1. **स्टेट**: नामों का एक बंद समूह, हर एक उस डेटा के साथ जो केवल उस स्टेट में मान्य है (एक ट्रैकिंग नंबर केवल भेजे जाने के बाद मौजूद होता है)।
2. **इवेंट**: इनपुट का एक बंद समूह, हर एक अपने पेलोड के साथ।
3. **ट्रांज़िशन फ़ंक्शन**: वर्तमान स्टेट और एक इवेंट दिए जाने पर, अगली स्टेट लौटाएँ, या इवेंट को अस्वीकार करें। वैकल्पिक रूप से, **गार्ड** डेटा के आधार पर तय करते हैं कि कोई ट्रांज़िशन अनुमत है या नहीं (रिफ़ंड केवल डिलीवरी के 30 दिनों के भीतर)।
4. **इफ़ेक्ट**: वे क्रियाएँ जो एक ट्रांज़िशन के साथ होती हैं, जैसे एक ईमेल भेजना या स्टॉक मुक्त करना। ट्रांज़िशन से जुड़े इफ़ेक्ट एक [Mealy मशीन](https://en.wikipedia.org/wiki/Mealy_machine) बनाते हैं; किसी स्टेट में प्रवेश से जुड़े इफ़ेक्ट एक [Moore मशीन](https://en.wikipedia.org/wiki/Moore_machine) बनाते हैं। व्यवहार में दोनों ठीक हैं।
5. **अंतिम स्टेट**: बिना बाहर जाने वाले ट्रांज़िशन वाली स्टेट।

ट्रांज़िशन फ़ंक्शन को शुद्ध रखें: यह तय करता है, करता नहीं। इफ़ेक्ट को डेटा के रूप में लौटाएँ और एक बाहरी परत को उन्हें करने दें। यह मशीन को टेस्ट करने में तुच्छ रखता है और इवेंट को फिर से चलाना सुरक्षित बनाता है।

प्रतिभागी:

- **स्टेट टाइप**: स्टेट का बंद समूह और उनका डेटा।
- **इवेंट टाइप**: इनपुट का बंद समूह।
- **ट्रांज़िशन फ़ंक्शन** (या टेबल): नियम, एक जगह।
- **रनर**: वर्तमान स्टेट लोड करता है, एक इवेंट लागू करता है, परिणाम संग्रहीत करता है, और लौटाए गए इफ़ेक्ट निष्पादित करता है।

यह [स्टेट](../स्टेट/) पैटर्न से कैसे संबंधित है? State एक FSM लागू करने का एक ऑब्जेक्ट-ओरिएंटेड तरीका है: हर स्टेट के लिए एक क्लास, वर्तमान स्टेट ऑब्जेक्ट को व्यवहार डेलिगेट करते हुए। यह पेज स्वयं मॉडल के बारे में है, जिसे State क्लासों, एक ट्रांज़िशन टेबल, एक `switch`, या एक लाइब्रेरी से लागू किया जा सकता है। TypeScript में, एक डिस्क्रिमिनेटेड यूनियन और एक शुद्ध ट्रांज़िशन फ़ंक्शन आमतौर पर सबसे स्पष्ट विकल्प है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> placed
    placed --> paid : PAYMENT_CAPTURED
    placed --> canceled : CANCEL
    paid --> packed : PACKED
    paid --> canceled : CANCEL / refund
    packed --> shipped : SHIPPED
    packed --> canceled : CANCEL / refund
    shipped --> delivered : DELIVERED
    delivered --> refunded : REFUND [within 30 days]
    canceled --> [*]
    refunded --> [*]
```

हर तीर अपने इवेंट से लेबल किया गया एक ट्रांज़िशन है, और, जहाँ प्रासंगिक हो, कोष्ठक में एक गार्ड या स्लैश के बाद एक इफ़ेक्ट। `shipped` से `canceled` तक कोई तीर नहीं है, इसलिए भेजे जाने के बाद एक देर से आया रद्द अनुरोध एक भूले `if` के बजाय निर्माण से ही अस्वीकार होता है। `canceled` और `refunded` अंतिम हैं।

## उदाहरण

स्टेट और इवेंट डिस्क्रिमिनेटेड यूनियन हैं, इसलिए हर स्टेट केवल वही डेटा रखती है जो उसमें मान्य है:

```typescript
interface OrderBase { orderId: string; amountCents: number }

type OrderState =
  | (OrderBase & { status: "placed" })
  | (OrderBase & { status: "paid"; paymentId: string })
  | (OrderBase & { status: "packed"; paymentId: string; parcelId: string })
  | (OrderBase & { status: "shipped"; paymentId: string; parcelId: string; trackingNumber: string })
  | (OrderBase & { status: "delivered"; paymentId: string; deliveredAt: string })
  | (OrderBase & { status: "canceled"; reason: string })
  | (OrderBase & { status: "refunded"; refundReason: string });

type OrderEvent =
  | { type: "PAYMENT_CAPTURED"; paymentId: string }
  | { type: "PACKED"; parcelId: string }
  | { type: "SHIPPED"; trackingNumber: string }
  | { type: "DELIVERED"; at: string }
  | { type: "CANCEL"; reason: string }
  | { type: "REFUND"; requestedAt: string; reason: string };

type Effect =
  | { kind: "email"; template: "order-confirmed" | "order-shipped" | "order-canceled" }
  | { kind: "releaseInventory" }
  | { kind: "refundPayment"; paymentId: string; amountCents: number };

class InvalidTransition extends Error {
  constructor(readonly from: OrderState["status"], readonly event: OrderEvent["type"], detail = "") {
    super(`cannot apply ${event} in state ${from}${detail ? `: ${detail}` : ""}`);
  }
}
```

ट्रांज़िशन फ़ंक्शन शुद्ध है और हर नियम रखता है। अंत में `never` जाँच कंपाइलर से शिकायत करवाती है अगर कोई एक स्टेट जोड़ता है और उसे संभालना भूल जाता है:

```typescript
const REFUND_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

interface Step { next: OrderState; effects: Effect[] }

function transition(state: OrderState, event: OrderEvent): Step {
  const base: OrderBase = { orderId: state.orderId, amountCents: state.amountCents };
  const refund = (paymentId: string): Effect => ({ kind: "refundPayment", paymentId, amountCents: state.amountCents });

  switch (state.status) {
    case "placed":
      if (event.type === "PAYMENT_CAPTURED")
        return { next: { ...base, status: "paid", paymentId: event.paymentId }, effects: [{ kind: "email", template: "order-confirmed" }] };
      if (event.type === "CANCEL")
        return { next: { ...base, status: "canceled", reason: event.reason }, effects: [{ kind: "releaseInventory" }] };
      break;

    case "paid":
    case "packed":
      if (event.type === "PACKED" && state.status === "paid")
        return { next: { ...state, status: "packed", parcelId: event.parcelId }, effects: [] };
      if (event.type === "SHIPPED" && state.status === "packed")
        return { next: { ...state, status: "shipped", trackingNumber: event.trackingNumber }, effects: [{ kind: "email", template: "order-shipped" }] };
      if (event.type === "CANCEL")
        return {
          next: { ...base, status: "canceled", reason: event.reason },
          effects: [refund(state.paymentId), { kind: "releaseInventory" }, { kind: "email", template: "order-canceled" }],
        };
      break;

    case "shipped":
      if (event.type === "DELIVERED")
        return { next: { ...base, status: "delivered", paymentId: state.paymentId, deliveredAt: event.at }, effects: [] };
      break;

    case "delivered":
      if (event.type === "REFUND") {
        const age = Date.parse(event.requestedAt) - Date.parse(state.deliveredAt);
        if (age > REFUND_WINDOW_MS) throw new InvalidTransition(state.status, event.type, "refund window closed");
        return { next: { ...base, status: "refunded", refundReason: event.reason }, effects: [refund(state.paymentId)] };
      }
      break;

    case "canceled":
    case "refunded":
      break; // final states accept nothing

    default: {
      const unreachable: never = state;
      throw new Error(`unknown state ${JSON.stringify(unreachable)}`);
    }
  }
  throw new InvalidTransition(state.status, event.type);
}
```

रनर अनिवार्य खोल है। यह लोड करता है, तय करता है, सेव करता है, फिर कार्य करता है:

```typescript
interface OrderRepository {
  load(orderId: string): Promise<{ state: OrderState; version: number }>;
  save(state: OrderState, expectedVersion: number): Promise<void>; // rejects on version conflict
}
interface EffectRunner { run(orderId: string, effect: Effect): Promise<void> }

async function handle(orderId: string, event: OrderEvent, repo: OrderRepository, effects: EffectRunner) {
  const { state, version } = await repo.load(orderId);
  try {
    const { next, effects: toRun } = transition(state, event);
    await repo.save(next, version);
    for (const effect of toRun) await effects.run(orderId, effect);
    return next.status;
  } catch (err) {
    if (err instanceof InvalidTransition) {
      console.warn(err.message); // e.g. a late warehouse webhook after cancellation
      return state.status;
    }
    throw err;
  }
}
```

चूँकि `transition` शुद्ध है, इवेंट के इतिहास को फिर से चलाना एक fold है, और टेस्ट को किसी मॉक की ज़रूरत नहीं:

```typescript
const history: OrderEvent[] = [
  { type: "PAYMENT_CAPTURED", paymentId: "pay_71" },
  { type: "PACKED", parcelId: "pcl_19" },
  { type: "SHIPPED", trackingNumber: "1Z999AA10123456784" },
  { type: "DELIVERED", at: "2026-11-20T15:04:00Z" },
];
const initial: OrderState = { orderId: "ord_8812", amountCents: 12_900, status: "placed" };
const current = history.reduce<OrderState>((s, e) => transition(s, e).next, initial);
console.log(current.status); // "delivered"

transition(current, { type: "REFUND", requestedAt: "2026-12-11T09:00:00Z", reason: "damaged" }); // allowed: 21 days
// transition(current, { type: "CANCEL", reason: "changed mind" }) throws InvalidTransition
```

## कब उपयोग करें

- एक एंटिटी का एक पहचानने योग्य जीवनचक्र है: ऑर्डर, भुगतान, सब्सक्रिप्शन, सपोर्ट टिकट, समीक्षा में दस्तावेज़, डिवाइस, जॉब, नेटवर्क कनेक्शन।
- इवेंट देर से, दोहराए हुए, या क्रम से बाहर आ सकते हैं, और आपको उन्हें अस्वीकार करना है जो अब लागू नहीं होते।
- आप ऐसे बूलियन फ़्लैग जमा कर रहे हैं जिनके संयोजनों में असंभव शामिल हैं।
- वही “हम किस स्टेट में हैं” जाँचें एंडपॉइंट, हैंडलर और UI कंपोनेंट में दोहराई जाती हैं।
- मोड वाले UI फ़्लो: विज़ार्ड, चेकआउट चरण, मीडिया प्लेयर, लोडिंग, एरर और रीट्राई के साथ फ़ॉर्म सबमिशन।
- पार्सर, लेक्सर और प्रोटोकॉल हैंडलर, जहाँ औपचारिक मॉडल स्वाभाविक रूप से बैठता है।
- व्यवसाय को नियमों का एक समीक्षा योग्य डायग्राम चाहिए, और आप चाहते हैं कि कोड डायग्राम का सत्य का स्रोत हो।

## कब उपयोग न करें

- दो स्टेट और एक ट्रांज़िशन है। एक बूलियन या एक nullable फ़ील्ड अधिक स्पष्ट है।
- व्यवहार वास्तव में मुक्त-रूप है, जैसे एक दस्तावेज़ जिसके फ़ील्ड बिना किसी चरण के किसी भी क्रम में संपादित किए जा सकते हैं।
- मशीन को स्वतंत्र चिंताओं के संयोजन व्यक्त करने के लिए सैकड़ों सपाट स्टेट चाहिए होंगी। समानांतर क्षेत्रों वाले एक स्टेटचार्ट का उपयोग करें, या इसे कई छोटी मशीनों में बाँटें।
- फ़्लो सर्विस में फैला है और विफलता पर क्षतिपूर्ति चाहिए। अगर आप चाहें तो हर सर्विस को स्थानीय रूप से एक FSM के रूप में मॉडल करें, लेकिन उनके पार एक [सागा](../सागा/) या [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) से समन्वय करें।
- आपको केवल एक अल्पकालिक ऑब्जेक्ट (खोलो, फिर लिखो, फिर बंद करो) के लिए कंपाइल समय पर दुरुपयोग रोकना है। [टाइपस्टेट](../टाइपस्टेट/) कोड चलने से पहले उसे पकड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सभी वैध ट्रांज़िशन एक जगह; बाकी सब अस्वीकार | पहले से मॉडलिंग प्रयास; टीम को स्टेट और इवेंट पर सहमत होना पड़ता है |
| असंभव संयोजन अप्रदर्शनीय बन जाते हैं | चिंताएँ बढ़ने पर सपाट मशीनें आकार में फट पड़ती हैं |
| शुद्ध ट्रांज़िशन फ़ंक्शन टेस्ट करने और फिर से चलाने में तुच्छ हैं | मॉडल बदलने के लिए हटाई गई स्टेट वाली एंटिटी का डेटा माइग्रेशन चाहिए |
| डायग्राम कोड से बनाए जा सकते हैं, या उसके विरुद्ध जाँचे जा सकते हैं | इफ़ेक्ट और स्थायित्व को अब भी सावधान, अलग संचालन चाहिए |
| देर से आए और दोहराए इवेंट जानबूझकर संभाले जाते हैं | सरल टॉगल के लिए अति; फ़्रेमवर्क सीखने की लागत जोड़ते हैं |

केंद्रीय तनाव स्पष्टता और लचीलेपन के बीच है। एक FSM हर उस चीज़ को ना कहती है जिसका आपने अनुमान नहीं लगाया, जो भुगतान और ऑर्डर के लिए ठीक वही है जो आप चाहते हैं और एक खोजपूर्ण फ़ीचर में ठीक वही जो प्रतिबंधात्मक लगता है। जितना अधिक पैसा, सुरक्षा, या बाहरी इंटीग्रेशन जीवनचक्र पर निर्भर करते हैं, स्पष्ट मॉडल उतना ही अपनी लागत चुकाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **ट्रांज़िशन शुद्ध, इफ़ेक्ट अलग रखें।** इफ़ेक्ट को डेटा के रूप में लौटाएँ। उन्हें नई स्टेट संग्रहीत करने के बाद, या एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए चलाना, ऐसे ट्रांज़िशन के लिए ईमेल भेजने से बचाता है जो कभी सेव नहीं हुआ।
- **बूलियन नहीं, स्टेट संग्रहीत करें।** एक `status` कॉलम और स्टेट-विशिष्ट फ़ील्ड संग्रहीत करें, और एक डेटाबेस चेक बाध्यता जोड़ें ताकि दूसरा कोड अमान्य स्टेटस न लिख सके।
- **ऑप्टिमिस्टिक कॉन्करेंसी का उपयोग करें।** एक ही एंटिटी के लिए दो इवेंट होड़ कर सकते हैं; सेव पर एक संस्करण जाँच हारने वाले को नई स्टेट के विरुद्ध रीट्राई करवाती है।
- **तय करें कि अस्वीकृत इवेंट के साथ कैसा व्यवहार करें।** देर से आए वेबहुक सामान्य हैं। उन्हें ज़ोर से विफल करने के बजाय लॉग करें और स्वीकार करें, लेकिन बग का संकेत देने वाली अस्वीकृतियों पर अलर्ट करें।
- **टेबल-संचालित रूप।** बड़ी मशीनों के लिए, एक `Record<Status, Partial<Record<EventType, Handler>>>` टेबल को स्कैन करना आसान है और यह डायग्राम बना सकती है। XState जैसी लाइब्रेरी स्टेटचार्ट फ़ीचर (नेस्टिंग, समानांतर स्टेट, विलंबित ट्रांज़िशन) और विज़ुअलाइज़ेशन जोड़ती हैं।
- **इवेंट सोर्सिंग स्वाभाविक रूप से बैठती है।** अगर आप इवेंट संग्रहीत करते हैं, तो वर्तमान स्टेट उन पर ट्रांज़िशन फ़ंक्शन का fold है; [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) देखें।
- **टेस्टिंग।** हर ट्रांज़िशन, हर गार्ड सीमा, और अवैध जोड़ियों का एक नमूना टेस्ट करें। प्रॉपर्टी-आधारित टेस्ट यादृच्छिक इवेंट अनुक्रम बना सकते हैं और असर्ट कर सकते हैं कि हर पहुँच योग्य स्टेट में इनवेरिएंट बने रहते हैं।

## ज्ञात उपयोग

- TCP का कनेक्शन जीवनचक्र RFC 9293 में एक स्टेट मशीन (LISTEN, SYN-SENT, ESTABLISHED, आदि) के रूप में निर्दिष्ट है।
- रेगुलर एक्सप्रेशन इंजन और lex और flex जैसे लेक्सर जेनरेटर पैटर्न को परिमित ऑटोमेटा में कंपाइल करते हैं।
- AWS Step Functions वर्कफ़्लो को Amazon States Language में स्टेट मशीनों के रूप में परिभाषित करता है।
- XState JavaScript और TypeScript एप्लिकेशन के लिए स्टेटचार्ट लागू करता है, और इसका डिज़ाइन W3C SCXML (State Chart XML) विनिर्देश पर आधारित है।
- गेम AI आमतौर पर पात्र व्यवहार के लिए स्टेट मशीनों का उपयोग करता है, जैसा Robert Nystrom की *Game Programming Patterns* में वर्णित है।

## संबंधित पैटर्न

- [स्टेट](../स्टेट/): एक FSM का ऑब्जेक्ट-ओरिएंटेड कार्यान्वयन, हर स्टेट के लिए एक क्लास के साथ; FSM मॉडल है, State उसे कोड करने का एक तरीका है।
- [टाइपस्टेट](../टाइपस्टेट/): स्टेट मशीन को टाइप सिस्टम में एनकोड करता है ताकि अवैध कॉल कंपाइल न हों।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): हर स्टेट को उसका अपना डेटा आकार देने के पीछे का सिद्धांत।
- [रिड्यूसर](../रिड्यूसर/): एक शुद्ध `(state, event) => state` फ़ंक्शन; एक FSM ट्रांज़िशन फ़ंक्शन स्टेट के बंद समूह वाला एक रिड्यूसर है।
- [सागा](../सागा/) और [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): लंबे समय तक चलने वाले, सर्विस-पार वर्कफ़्लो का समन्वय करते हैं, अक्सर स्थायी स्टेट मशीनों के रूप में लागू।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): इवेंट संग्रहीत करता है, और स्टेट फिर से बनाने के लिए उन्हें ट्रांज़िशन फ़ंक्शन से फिर से चलाता है।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): स्टेट और इवेंट मॉडल करने के लिए यहाँ उपयोग किए गए डिस्क्रिमिनेटेड यूनियन।

## संदर्भ और आगे पढ़ने के लिए

- David Harel, “Statecharts: A Visual Formalism for Complex Systems”, *Science of Computer Programming*, 8(3), 1987। <https://doi.org/10.1016/0167-6423(87)90035-9>
- John E. Hopcroft, Rajeev Motwani और Jeffrey D. Ullman, *Introduction to Automata Theory, Languages, and Computation*, तीसरा संस्करण, Addison-Wesley, 2006।
- Miro Samek, *Practical UML Statecharts in C/C++: Event-Driven Programming for Embedded Systems*, दूसरा संस्करण, Newnes, 2008।
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। State पैटर्न।
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014। अध्याय “State”। <https://gameprogrammingpatterns.com/state.html>
- W3C, “State Chart XML (SCXML): State Machine Notation for Control Abstraction”, W3C Recommendation, 2015। <https://www.w3.org/TR/scxml/>
- Stately, XState दस्तावेज़। <https://stately.ai/docs>
- Wikipedia, “Finite-state machine”। <https://en.wikipedia.org/wiki/Finite-state_machine>
