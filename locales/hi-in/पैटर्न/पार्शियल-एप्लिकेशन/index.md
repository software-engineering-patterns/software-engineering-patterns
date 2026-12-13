---
title: पार्शियल एप्लिकेशन
slug: पार्शियल-एप्लिकेशन
category: functional
kind: pattern
summary: एक फ़ंक्शन के कुछ arguments अभी तय करें और एक नया फ़ंक्शन वापस पाएँ जो केवल शेष लेता है।
aliases:
  - आंशिक अनुप्रयोग
  - पार्शियल एप्लिकेशन
  - आर्ग्युमेंट बाइंडिंग
  - फ़ंक्शन विशेषीकरण
  - Partial Application
  - Argument binding
  - Function specialization
tags:
  - functional-programming
  - arity
  - specialization
  - reuse
related:
  - करीइंग
  - क्लोज़र
  - हायर-ऑर्डर-फ़ंक्शन
  - फ़ंक्शन-कंपोज़िशन
  - डिपेंडेंसी-इंजेक्शन
  - लंबी-पैरामीटर-सूची
  - फ़ंक्शन-को-पैरामीटराइज़-करें
---
# पार्शियल एप्लिकेशन

## सारांश

आंशिक अनुप्रयोग एक फ़ंक्शन और उसके कुछ arguments लेता है और एक नया फ़ंक्शन लौटाता है जो बाक़ी की प्रतीक्षा करता है। channel और template तय किए हुए `notify(channel, template, customer, data)` `emailOrderShipped(customer, data)` बन जाता है। नया फ़ंक्शन सामान्य फ़ंक्शन का एक विशेषीकृत version है, अपने तय arguments को साथ लिए हुए, इसलिए कॉलर उन्हें दोहराना बंद करते हैं और विशेषीकरण का नाम उसके उद्देश्य को दस्तावेज़ित करता है।

## अन्य नाम

आर्ग्युमेंट बाइंडिंग (argument binding; JavaScript के `Function.prototype.bind` और C++ के `std::bind` के नाम पर), फ़ंक्शन विशेषीकरण (function specialization)।

## उद्देश्य

जल्दी ज्ञात arguments देकर सामान्य फ़ंक्शनों से विशिष्ट, उपयोग के लिए तैयार फ़ंक्शन निकालें, ताकि कॉल स्थल केवल वह पास करें जो वास्तव में बदलता है और विशेषीकृत व्यवहार को ऐसे कोड को सौंपा जा सके जो तय arguments के बारे में कुछ नहीं जानता।

## समस्या

एक ई-कॉमर्स platform में एक सामान्य सूचना फ़ंक्शन है। यह अच्छी तरह टेस्ट किया गया है और हर channel के लिए पुनः प्रयास, templating, और audit logging संभालता है:

```typescript
async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> { /* ... */ }
```

पूरे codebase में इसे बार-बार ऐसे कॉल किया जाता है:

```typescript
await notify(emailChannel, "order-shipped", customer, { orderId, trackingUrl });
await notify(emailChannel, "order-shipped", giftRecipient, { orderId, trackingUrl });
await notify(smsChannel, "delivery-window", customer, { window });
```

पहले दो arguments व्यावसायिक इवेंट द्वारा तय होते हैं, कॉल स्थल द्वारा नहीं, फिर भी हर कॉलर उन्हें दोहराता है। जब marketing ने template का नाम `"order-dispatched"` रखा, तो किसी को चौदह string literals खोजकर बदलने पड़े, और दो छूट गए। इससे बुरा, shipping module अब `emailChannel`, template catalog, और सूचना आंतरिकों पर निर्भर करता है, जबकि वह केवल कहना चाहता है “इस ग्राहक को बताएँ कि उनका ऑर्डर भेज दिया गया”। और जब गोदाम job एक parameter के रूप में “एक फ़ंक्शन जो एक ग्राहक को बताता है कि उनका ऑर्डर भेज दिया गया” स्वीकार करना चाहता है (ताकि tests एक नक़ली पास कर सकें), तो पास करने के लिए ऐसा कोई फ़ंक्शन नहीं, केवल एक चार-argument सामान्य फ़ंक्शन।

## संदर्भ और प्रभावी कारक

- **arguments के अलग जीवनकाल हैं।** channel और template startup पर प्रति व्यावसायिक इवेंट तय होते हैं; ग्राहक और चर प्रति कॉल बदलते हैं।
- **सामान्य फ़ंक्शन मूल्यवान हैं।** एक पुनः प्रयास नीति और एक audit trail वाला एक `notify` प्रति template एक फ़ंक्शन से बेहतर है।
- **कॉल स्थलों को वह कहना चाहिए जो उनका मतलब है।** `emailOrderShipped(customer, vars)` इरादा बताता है; `notify(emailChannel, "order-shipped", ...)` तंत्र बताता है।
- **उपभोक्ता संकीर्ण इंटरफ़ेस चाहते हैं।** एक फ़ंक्शन प्राप्त करने वाले कोड को ठीक उन्हीं parameters वाला एक मिलना चाहिए जो वह देता है।
- **हर भाषा सुविधा मदद नहीं करती।** डिफ़ॉल्ट parameters केवल एक तय डिफ़ॉल्ट के साथ पिछले arguments को शामिल करते हैं; हाथ से लिखे wrapper फ़ंक्शन गुणा होते हैं।
- **types को बचना होगा।** एक विशेषीकृत फ़ंक्शन को शेष arguments के सटीक parameter और return types रखने चाहिए।

## समाधान

एक नया फ़ंक्शन बनाएँ जो तय arguments पर close करता है और उन्हें, बाद में जिसके साथ भी उसे कॉल किया जाए उसके साथ, मूल फ़ंक्शन को आगे भेजता है। TypeScript में तीन सामान्य तरीक़े हैं:

1. **एक arrow फ़ंक्शन**: `const emailOrderShipped = (c: Customer, v: Vars) => notify(emailChannel, "order-shipped", c, v);` यह हाथ से आंशिक अनुप्रयोग है, और यह किसी भी स्थिति में कोई भी arguments तय कर सकता है।
2. **`Function.prototype.bind`**: `notify.bind(null, emailChannel, "order-shipped")` अग्रणी arguments (और `this`) तय करता है। `strictBindCallApply` compiler विकल्प के साथ, जो `strict` द्वारा सक्षम है, TypeScript परिणाम को सही ढंग से type करता है।
3. **एक typed `partial` सहायक**: एक [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/) जो एक फ़ंक्शन और अग्रणी arguments लेता है, शेष parameters की गणना के लिए variadic tuple types उपयोग करते हुए।

प्रतिभागी हैं:

- **सामान्य फ़ंक्शन**: मूल बहु-argument फ़ंक्शन। यह नहीं बदलता।
- **तय arguments**: जल्दी ज्ञात मान, जैसे कॉन्फ़िगरेशन, निर्भरताएँ, और व्यावसायिक इवेंट के पहचानकर्ता।
- **विशेषीकृत फ़ंक्शन**: परिणाम, जो तय arguments को एक [क्लोज़र](../क्लोज़र/) के ज़रिए याद रखता है और शेष लेता है।
- **उपभोक्ता**: वह कोड जो विशेषीकृत फ़ंक्शन को कॉल करता है, अक्सर यह जाने बिना कि वह विशेषीकृत है।

### आंशिक अनुप्रयोग बनाम करीइंग

[करीइंग](../करीइंग/) एक फ़ंक्शन के आकार को एक-argument फ़ंक्शनों की एक श्रृंखला में बदलती है और कुछ तय नहीं करती; आंशिक अनुप्रयोग मान तय करता है और शेष का एक फ़ंक्शन लौटाता है, जो एक साथ कई arguments ले सकता है। एक curried फ़ंक्शन एक prefix के आंशिक अनुप्रयोग को तुच्छ (`f(a)`) बनाता है, लेकिन आंशिक रूप से लागू करने के लिए आपको करीइंग की ज़रूरत नहीं: `bind`, एक arrow फ़ंक्शन, या एक सहायक साधारण फ़ंक्शनों पर काम करता है। आंशिक अनुप्रयोग एक चरण में जितने चाहें उतने arguments भी तय करता है, जबकि एक curried फ़ंक्शन उन्हें एक बार में एक लेता है।

### आंशिक अनुप्रयोग बनाम निर्भरता इंजेक्शन

एक फ़ंक्शन के पहले argument के रूप में एक निर्भरता तय करना [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) का फ़ंक्शनल रूप है। constructor injection एक object देता है जो कई सहयोगी रखता है और कई methods उजागर करता है; आंशिक अनुप्रयोग अपने स्वयं के रखने वाला एक फ़ंक्शन देता है। कई ऑपरेशनों वाली सर्विसों के लिए constructor injection और मानों के रूप में इधर-उधर पास किए एकल ऑपरेशनों के लिए आंशिक अनुप्रयोग को प्राथमिकता दें।

## संरचना

```mermaid
flowchart LR
    G["notify(channel, template, customer, vars)"]
    P["partial(notify, emailChannel, ORDER_SHIPPED)"]
    S["emailOrderShipped(customer, vars)"]
    J["warehouse job"]
    G --> P
    P -- "returns" --> S
    S -- "passed to" --> J
    J -- "calls with customer, vars" --> S
    S -- "forwards all four arguments" --> G
```

सामान्य फ़ंक्शन को एक बार, startup पर, व्यावसायिक इवेंट से संबंधित arguments के साथ लपेटा जाता है। विशेषीकृत फ़ंक्शन गोदाम job को सौंपा जाता है, जो केवल प्रति-कॉल मान देता है। हर कॉल पर, विशेषीकृत फ़ंक्शन तय और नए arguments को सामान्य फ़ंक्शन को आगे भेजता है।

## उदाहरण

domain और सामान्य फ़ंक्शन से शुरू करें। body एक रेखाचित्र है: जो मायने रखता है वह signature है।

```typescript
interface Customer { id: string; email: string; phone?: string; locale: string }
type TemplateId = "order-shipped" | "delivery-window" | "refund-issued";
interface DeliveryReceipt { messageId: string; channel: string; sentAt: Date }

interface Channel {
  name: "email" | "sms";
  send(to: string, body: string): Promise<string>; // returns a provider message ID
}

declare function renderTemplate(template: TemplateId, locale: string, vars: Record<string, string>): string;

async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> {
  const to = channel.name === "sms" ? customer.phone : customer.email;
  if (!to) throw new Error(`customer ${customer.id} has no ${channel.name} address`);
  const messageId = await channel.send(to, renderTemplate(template, customer.locale, vars));
  return { messageId, channel: channel.name, sentAt: new Date() };
}
```

आगे, एक typed `partial` सहायक। variadic tuple types (TypeScript 4.0 से उपलब्ध) parameter सूची को तय सिर और शेष पूँछ में बाँटते हैं:

```typescript
export function partial<Head extends unknown[], Tail extends unknown[], R>(
  fn: (...args: [...Head, ...Tail]) => R,
  ...head: Head
): (...tail: Tail) => R {
  return (...tail: Tail) => fn(...head, ...tail);
}
```

startup पर, composition root प्रति व्यावसायिक इवेंट एक विशेषीकृत फ़ंक्शन बनाता है। बाक़ी कोड संकीर्ण फ़ंक्शन types पर निर्भर करता है, `notify` या channels पर नहीं:

```typescript
type NotifyShipped = (customer: Customer, vars: { orderId: string; trackingUrl: string }) => Promise<DeliveryReceipt>;

declare const emailChannel: Channel;
declare const smsChannel: Channel;

// Typed constants keep the template IDs from widening to string during inference.
const ORDER_SHIPPED: TemplateId = "order-shipped";
const REFUND_ISSUED: TemplateId = "refund-issued";

export const emailOrderShipped: NotifyShipped = partial(notify, emailChannel, ORDER_SHIPPED);
export const emailRefundIssued = partial(notify, emailChannel, REFUND_ISSUED);

// bind does the same for leading arguments; strict mode types it as (customer, vars) => Promise<DeliveryReceipt>.
export const smsDeliveryWindow = notify.bind(null, smsChannel, "delivery-window");

// To fix a later argument, write the arrow function yourself.
const smsWindowFor = (window: string) => (customer: Customer) =>
  smsDeliveryWindow(customer, { window });
```

गोदाम job विशेषीकृत फ़ंक्शन को एक parameter के रूप में प्राप्त करता है। यह ग़लत template या channel नहीं चुन सकता, क्योंकि यह उन्हें कभी नहीं देखता, और इसका टेस्ट एक नक़ली पास करता है:

```typescript
interface Shipment { orderId: string; trackingUrl: string; customer: Customer; giftRecipient?: Customer }

export async function confirmShipments(shipments: readonly Shipment[], notifyShipped: NotifyShipped): Promise<number> {
  let sent = 0;
  for (const { orderId, trackingUrl, customer, giftRecipient } of shipments) {
    await notifyShipped(customer, { orderId, trackingUrl });
    if (giftRecipient) await notifyShipped(giftRecipient, { orderId, trackingUrl });
    sent += giftRecipient ? 2 : 1;
  }
  return sent;
}

// Production wiring
await confirmShipments(await loadTodaysShipments(), emailOrderShipped);

// Morning reminders for everyone with a delivery window today
const remindMorning = smsWindowFor("8:00 to 12:00");
await Promise.all((await loadMorningDeliveries()).map(remindMorning));

declare function loadTodaysShipments(): Promise<Shipment[]>;
declare function loadMorningDeliveries(): Promise<Customer[]>;
```

```typescript
// In a test: no channels, no templates, just a recording fake.
const calls: string[] = [];
const fakeNotify: NotifyShipped = async (customer, vars) => {
  calls.push(`${customer.id}:${vars.orderId}`);
  return { messageId: "test", channel: "email", sentAt: new Date(0) };
};
const count = await confirmShipments(
  [{ orderId: "ord-9", trackingUrl: "https://track.example/9", customer: { id: "c1", email: "a@example.com", locale: "en-US" } }],
  fakeNotify,
);
// count === 1, calls deep-equals ["c1:ord-9"]
```

template का नाम बदलना जो कभी चौदह कॉल स्थलों को छूता था अब composition root में एक पंक्ति को छूता है।

## कब उपयोग करें

- एक सामान्य फ़ंक्शन को बार-बार उन्हीं अग्रणी arguments के साथ कॉल किया जाता है: एक channel, एक tenant, एक कॉन्फ़िगरेशन object, एक logger, एक डेटाबेस handle।
- आप एक संकीर्ण, कॉल के लिए तैयार फ़ंक्शन को दूसरे module, एक callback slot, या `map` या एक event emitter जैसे एक [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/) को सौंपना चाहते हैं।
- अलग व्यावसायिक इवेंट अलग तय सेटिंग्स के साथ एक सामान्य कार्यान्वयन का पुनः उपयोग करते हैं, और हर विशेषीकरण अपने नाम का हक़दार है।
- आपको [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/) से बनी एक pipeline में फ़िट करने के लिए एक फ़ंक्शन की arity अनुकूलित करनी है।
- tests को modules mock किए बिना एक व्यवहार को एक नक़ली से बदलना चाहिए: विशेषीकृत फ़ंक्शन type पर निर्भर रहें, और उसे inject करें।

## कब उपयोग न करें

- तय arguments लगभग हर कॉल पर भिन्न हैं। विशेषीकरण कुछ नहीं बचाता और एक नाम जोड़ता है।
- एक फ़ंक्शन में एक [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) है क्योंकि वह बहुत कुछ करता है। आंशिक अनुप्रयोग के साथ आधे parameters छिपाना smell को छिपाता है; एक parameter object पेश करें या फ़ंक्शन को बाँटें।
- एक सर्विस में समान निर्भरताएँ साझा करने वाले कई संबंधित ऑपरेशन हैं। constructor injection वाली एक class या module उन्हें एक दर्जन स्वतंत्र रूप से बँधे फ़ंक्शनों से अधिक स्पष्ट रूप से समूहित करता है।
- तय arguments परिवर्तनशील objects हैं जिनके कॉलर बाद में बदलने की अपेक्षा करते हैं। विशेषीकृत फ़ंक्शन एक संदर्भ रखता है, इसलिए बाद का संशोधन अंदर लीक होता है, और object बदलना नहीं।
- पाठक नहीं बता सकते कि एक फ़ंक्शन कहाँ से आया। files में फैली `bind` कॉलों की एक श्रृंखला “यह कौन सा template भेजता है?” का उत्तर देना कठिन बनाती है। विशेषीकरण को एक स्पष्ट जगह रखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोहराए arguments और उनसे होने वाले दोहराव bugs हटाता है | एक परत जोड़ता है: कॉल स्थल अब तय arguments नहीं दिखाता |
| विशेषीकृत नाम कॉल स्थलों पर इरादा दस्तावेज़ित करते हैं | stack traces wrapper और `bound` फ़ंक्शन नाम दिखाते हैं |
| उपभोक्ता संकीर्ण फ़ंक्शन types पर निर्भर करते हैं और टेस्ट करने में आसान हैं | `bind` `this` भी तय करता है, जो methods के कॉलरों को चौंकाता है |
| साधारण फ़ंक्शनों पर काम करता है; कोई करीइंग या पुनर्लेखन ज़रूरी नहीं | सहायक केवल अग्रणी arguments तय करते हैं; दूसरी स्थितियों को हाथ से लिखे arrows चाहिए |
| कम parameters की अपेक्षा करने वाली pipelines और callbacks में फ़िट होता है | overloaded या generic फ़ंक्शन आंशिक रूप से लागू होने पर सटीकता खोते हैं |

केंद्रीय तनाव कॉल स्थल पर संक्षिप्तता और जो कॉल किया जा रहा है उसकी दृश्यता के बीच है। आंशिक अनुप्रयोग वे arguments छिपाता है जिन्हें हर कॉलर दोहराता था, जो शोर और copy-paste bugs का एक वर्ग हटाता है, और यह वे arguments छिपाता है जिन्हें एक पाठक debugging करते समय देखना चाह सकता है। विशेषीकरण एक जगह करें, composition root के पास या module के शीर्ष पर, हर विशेषीकृत फ़ंक्शन को एक नाम दें जो बताए कि वह क्या करता है, और वहाँ से सामान्य फ़ंक्शन को खोजना आसान रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सादे फ़ंक्शनों के लिए `bind` पर arrow फ़ंक्शनों या एक typed सहायक को प्राथमिकता दें।** `bind` को एक `this` argument (सादे फ़ंक्शनों के लिए `null`) चाहिए और फ़ंक्शन का `name` बदलकर `bound notify` करता है, जो traces में उपयोगी है लेकिन कोड में भ्रमित करने वाला।
- **methods के लिए `bind` उपयोग करें** जब आपको एक method को एक callback के रूप में पास करना हो: `orders.forEach(this.audit.record.bind(this.audit))` `this` को सही रखता है।
- **generic फ़ंक्शन generics खोते हैं।** एक generic फ़ंक्शन को आंशिक रूप से लागू करना उसके type parameters को instantiate करता है। अगर आपको परिणाम generic रखना है, तो विशेषीकृत फ़ंक्शन को उसके अपने type parameters के साथ हाथ से लिखें।
- **तय arguments एक बार मूल्यांकित होते हैं।** `partial(log, new Date())` एक तारीख़ हमेशा के लिए पकड़ता है। अगर एक मान प्रति कॉल ताज़ा होना चाहिए, तो उसे उत्पन्न करने वाला एक फ़ंक्शन पास करें, या argument को अबद्ध छोड़ें।
- **Placeholders।** Lodash (`_` के साथ `_.partial`) और Ramda (`R.__`) जैसी libraries गैर-अग्रणी arguments तय करने के लिए placeholders का समर्थन करती हैं। वे सुविधाजनक हैं लेकिन type करने में कठिन; TypeScript में एक arrow फ़ंक्शन आमतौर पर स्पष्ट है।
- **parameters को विशेषीकरण के लिए क्रमबद्ध करें।** नए फ़ंक्शन डिज़ाइन करते समय स्थिर arguments पहले रखें, जो वही डेटा-अंत में सलाह है जो करीइंग को उपयोगी बनाती है।

## ज्ञात उपयोग

- जावास्क्रिप्ट का `Function.prototype.bind` और C++ के `std::bind` और `std::bind_front`।
- पाइथन का `functools.partial`, callbacks अनुकूलित करने और handlers कॉन्फ़िगर करने के लिए व्यापक रूप से उपयोग किया जाता है।
- लोडैश का `_.partial` और `_.partialRight`, और Ramda का `R.partial`।
- हैस्केल, ML, OCaml, और F# में हर फ़ंक्शन, जहाँ एक curried फ़ंक्शन को उसके लिए जाने वाले से कम arguments पर लागू करना साधारण syntax है।
- एक्सप्रेस और समान frameworks, जहाँ `requireRole("admin")` जैसी middleware factories role तय किए हुए एक request handler लौटाती हैं, हाथ से लिखे आंशिक अनुप्रयोग का एक रूप।

## संबंधित पैटर्न

- [करीइंग](../करीइंग/): एक फ़ंक्शन को ऐसा नया आकार देती है कि अग्रणी arguments का आंशिक अनुप्रयोग स्वचालित हो।
- [क्लोज़र](../क्लोज़र/): वह तंत्र जो विशेषीकृत फ़ंक्शन के अंदर तय arguments संग्रहीत करता है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `partial` और `bind` उच्च-क्रम फ़ंक्शन हैं, और विशेषीकृत फ़ंक्शन अक्सर दूसरों को पास किए जाते हैं।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): आंशिक अनुप्रयोग बहु-argument फ़ंक्शनों को उन एक-argument चरणों में अनुकूलित करता है जिनकी pipelines को ज़रूरत है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): निर्भरताओं को आंशिक रूप से लागू करना एकल फ़ंक्शनों के लिए निर्भरता इंजेक्शन है।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): वह smell जिसे आंशिक अनुप्रयोग ठीक करने के बजाय छिपा सकता है।
- [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/): उल्टी दिशा, कई विशेषीकृत फ़ंक्शनों को एक parameter वाले एक सामान्य फ़ंक्शन में मिलाना।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Partial application”। <https://en.wikipedia.org/wiki/Partial_application>
- MDN Web Docs, “Function.prototype.bind()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind>
- TypeScript Handbook, “More on Functions”। <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- HaskellWiki, “Partial application”। <https://wiki.haskell.org/Partial_application>
- Scott Wlaschin, “Partial application”, F# for Fun and Profit। <https://fsharpforfunandprofit.com/posts/partial-application/>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, अध्याय 3, “Managing Function Inputs”। <https://github.com/getify/Functional-Light-JS>
- Luis Atencio, *Functional Programming in JavaScript*, Manning, 2016। <https://www.manning.com/books/functional-programming-in-javascript>
- Harold Abelson और Gerald Jay Sussman, Julie Sussman के साथ, *Structure and Interpretation of Computer Programs*, दूसरा संस्करण, MIT Press, 1996। खंड 1.3 arguments पकड़ने वाली procedures लौटाकर विशेषीकृत procedures बनाता है।
