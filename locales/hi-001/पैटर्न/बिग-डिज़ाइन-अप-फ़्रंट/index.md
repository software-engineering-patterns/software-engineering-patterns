---
title: बिग डिज़ाइन अप फ़्रंट
slug: बिग-डिज़ाइन-अप-फ़्रंट
category: anti-patterns
kind: anti-pattern
summary: कोई कोड लिखने से पहले पूरे डिज़ाइन को पूरा और जमाने का प्रयास, इसलिए निर्णय तब लिए जाते हैं जब आप सबसे कम जानते हैं।
aliases:
  - बड़ा अग्रिम डिज़ाइन
  - बीडीयूएफ़
  - अग्रिम संपूर्ण डिज़ाइन
  - बड़ा अग्रिम मॉडलिंग
  - Big Design Up Front
  - BDUF
  - Big Up-Front Design
  - Big Modeling Up Front
tags:
  - software-design
  - process
  - agile
  - architecture
related:
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
  - एनालिसिस-पैरालिसिस
  - वॉकिंग-स्केलेटन
  - स्पाइक
  - ट्रेसर-बुलेट
  - अनुमानित-सामान्यता
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - इसे-सरल-रखें
---
# बिग डिज़ाइन अप फ़्रंट

## सारांश

big design up front (BDUF) एक सिस्टम के लिए एक पूर्ण, विस्तृत डिज़ाइन उत्पन्न करने का अभ्यास है, अक्सर models और विनिर्देशों के सैकड़ों पृष्ठ, और implementation शुरू होने से पहले इसे स्वीकृत करना। आकर्षण वास्तविक है: सोचना coding से सस्ता है, और काग़ज़ पर एक डिज़ाइन ठीक करना production में ठीक करने से कम खर्च करता है। परेशानी यह है कि विस्तृत डिज़ाइन उस क्षण लिखा जाता है जब आप समस्या के बारे में सबसे कम जानते हैं, और फिर इसे एक अनुबंध माना जाता है। जब वास्तविकता इससे असहमत होती है, जो हफ़्तों के भीतर होता है, टीम या तो एक ऐसे डिज़ाइन का पालन करती है जिसे वह ग़लत जानती है या अपनी ऊर्जा दस्तावेज़ का बचाव करने में खर्च करती है।

## अन्य नाम

बीडीयूएफ़ (BDUF), बड़ा अग्रिम डिज़ाइन (big up-front design), बड़ा अग्रिम मॉडलिंग (big modeling up front)। यह शब्द [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP) समुदाय द्वारा उस चीज़ के रूप में लोकप्रिय बनाया गया जिसके विरुद्ध XP प्रतिक्रिया कर रहा था। विपरीत दृष्टिकोणों को क्रमिक, विकासवादी, या उभरता डिज़ाइन कहा जाता है, और मध्य मार्ग को कभी-कभी “पर्याप्त अग्रिम डिज़ाइन” या “मोटा अग्रिम डिज़ाइन” कहा जाता है।

## लक्षण

- **बिना चलते software के एक लंबा डिज़ाइन चरण।** project शुरुआत और production कोड की पहली पंक्ति के बीच महीने बीत जाते हैं।
- **deliverables के रूप में डिज़ाइन दस्तावेज़।** सफलता को काम करने वाली features के बजाय विनिर्देशों, class diagrams, और interface परिभाषाओं पर हस्ताक्षर से मापा जाता है।
- **अनिश्चित क्षेत्रों में संपूर्ण विवरण।** दस्तावेज़ एक ऐसी feature के लिए database columns निर्दिष्ट करता है जिसके नियमों की किसी ने एक ग्राहक से पुष्टि नहीं की।
- **डिज़ाइन के विरुद्ध बदलाव अनुरोध।** एक बेहतर दृष्टिकोण खोजने वाले developers को एक औपचारिक बदलाव दर्ज करना होता है, इसलिए वे अक्सर नहीं करते।
- **कल्पित भविष्यों के लिए अमूर्तन।** डिज़ाइन में plugin सिस्टम, generic नियम engines, और multi-tenant hooks शामिल हैं क्योंकि “हमें अंततः उनकी ज़रूरत होगी”।
- **दस्तावेज़ और कोड के बीच एक अंतर।** छह महीने में, डिज़ाइन दस्तावेज़ एक ऐसे सिस्टम का वर्णन करता है जो मौजूद नहीं, और कोई इसे अपडेट नहीं करता।

## कारण

- **दूसरे युग से बदलाव-लागत वक्र।** प्रारंभिक software engineering साहित्य ने तर्क दिया कि दोषों को एक project में बाद में ठीक करने में कहीं अधिक खर्च होता है, जिसने सब कुछ जल्दी तय करने को प्रोत्साहित किया। स्वचालित परीक्षणों, refactoring उपकरणों, और बार-बार delivery के साथ, बाद में कोड बदलने की लागत उन वक्रों की धारणा से बहुत कम है।
- **अनुबंध और शासन।** fixed-price अनुबंध, stage-gate स्वीकृतियाँ, और ख़रीद प्रक्रियाएँ एक समाप्त विनिर्देश को पुरस्कृत करती हैं क्योंकि इसका अनुमान, मूल्य, और audit हो सकता है।
- **[waterfall model](https://en.wikipedia.org/wiki/Waterfall_model), जैसा आमतौर पर ग़लत पढ़ा जाता है।** Winston Royce का 1970 का पत्र अक्सर क्रमिक चरणों के मूल के रूप में उद्धृत होता है, फिर भी Royce ने स्वयं विशुद्ध क्रमिक संस्करण को जोखिम भरा बताया और पुनरावृत्ति और पहले एक pilot बनाने के पक्ष में तर्क दिया।
- **designers और implementers का अलगाव।** जब architects अलग टीमों को डिज़ाइन सौंपते हैं, तो डिज़ाइन पूर्ण होना चाहिए क्योंकि बाद में कोई बातचीत नहीं होगी।
- **rework का डर।** जिन टीमों को एक बुरे प्रारंभिक निर्णय से चोट लगी है वे शुरू करने से पहले हर निर्णय लेने का प्रयास करके अति-सुधार करती हैं।
- **डिज़ाइन को दस्तावेज़ीकरण से भ्रमित करना।** सावधानी से सोचना मूल्यवान है; इसमें से किसी का परीक्षण करने से पहले इसे अंतिम रूप में लिख देना वह भाग है जो दुख देता है।

## परिणाम

- **निर्णय सबसे कम जानकारी के साथ लिए जाते हैं।** डिज़ाइन आवश्यकताओं, भार, और तकनीक के बारे में अनुमानों को lock करता है जिनका कुछ हफ़्तों का निर्माण परीक्षण कर देता।
- **देर से प्रतिक्रिया।** users सिस्टम बनने तक कुछ नहीं देखते, इसलिए ग़लतफ़हमियाँ तब सामने आती हैं जब उन्हें ठीक करना सबसे महँगा है।
- **अति-निर्मित सिस्टम।** हर प्रत्याशित ज़रूरत के लिए डिज़ाइन करना ऐसा लचीलापन उत्पन्न करता है जिसका कोई उपयोग नहीं करता, जिसका कोड-स्तरीय परिणाम [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है। हर अप्रयुक्त अमूर्तन को अभी भी पढ़ना, परीक्षण करना, और बनाए रखना होता है।
- **बदलती दुनिया में कठोर योजनाएँ।** बाज़ार, नियम, और प्राथमिकताएँ डिज़ाइन चरण के दौरान ही बदलते हैं, इसलिए स्वीकृत डिज़ाइन coding शुरू होने से पहले पुराना हो सकता है।
- **projects रद्द होने पर बर्बाद प्रयास।** एक project जो डिज़ाइन चरण के बाद रुकता है कुछ भी उपयोग योग्य नहीं देता।
- **विश्वास का क्षरण।** जब कोड डिज़ाइन से अलग होता है, दस्तावेज़ कल्पना बन जाते हैं, और लोग कोई भी दस्तावेज़ीकरण पढ़ना बंद कर देते हैं।

## उदाहरण

एक retailer ग्राहकों को email करना चाहता है जब उनका order ship होता है। डिज़ाइन चरण एक notification platform उत्पन्न करता है: channels plugins हैं, routing एक नियम engine है, templates versioned हैं, और delivery SMS, push, और webhooks के लिए अमूर्त है जिनकी किसी ने माँग नहीं की।

```typescript
// Excerpt from the approved design, all written before the first email was sent.
interface NotificationChannel<TPayload> {
  readonly id: string;
  supports(kind: string): boolean;
  validate(payload: TPayload): ValidationResult;
  send(payload: TPayload, ctx: DeliveryContext): Promise<DeliveryReceipt>;
}
interface ChannelRegistry { register<T>(channel: NotificationChannel<T>): void; resolve(kind: string): NotificationChannel<unknown>[] }
interface RoutingRule { priority: number; matches(event: DomainEvent): boolean; channels(event: DomainEvent): string[] }
interface RuleEngine { addRule(rule: RoutingRule): void; evaluate(event: DomainEvent): string[] }
interface TemplateRepository { latest(templateId: string, locale: string, version?: number): Promise<Template> }
interface DeliveryContext { tenantId: string; correlationId: string; retryPolicy: RetryPolicy; quietHours?: QuietHours }

interface ValidationResult { ok: boolean; errors: string[] }
interface DeliveryReceipt { channelId: string; providerMessageId: string; acceptedAt: Date }
interface DomainEvent { type: string; tenantId: string; payload: Record<string, unknown> }
interface Template { id: string; version: number; subject: string; body: string }
interface RetryPolicy { maxAttempts: number; backoffMs: number }
interface QuietHours { startHour: number; endHour: number; timeZone: string }
```

चार महीने बाद, platform में एक registry, एक नियम engine, और एक template store है, लेकिन कोई shipping emails नहीं भेजे गए। जब पहली वास्तविक आवश्यकता आती है, यह फ़िट नहीं होती: ग्राहक प्रति shipment एक email चाहते हैं, और orders कई shipments में ship हो सकते हैं, जिसे डिज़ाइन ने एक अकेले `OrderShipped` event के रूप में model किया। multi-tenant `tenantId` हर interface से गुज़रता है, भले ही retailer के पास ठीक एक tenant है: स्वयं।

## रीफ़ैक्टर किया गया समाधान

समस्या और जोखिम भरे निर्णयों को समझने के लिए पर्याप्त डिज़ाइन करें, फिर सबसे सरल चीज़ बनाएँ जो पहली वास्तविक आवश्यकता को अंत से अंत तक दे, और डिज़ाइन को आवश्यकताओं के आने के साथ बढ़ने दें। Kent Beck का XP इसे क्रमिक डिज़ाइन कहता है; Fowler का “Is Design Dead?” वर्णित करता है कि refactoring और स्वचालित परीक्षण इसे कैसे व्यावहारिक बनाते हैं। मार्गदर्शक नियम [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) है: उन ज़रूरतों के लिए बनाएँ जो आपके पास हैं, कोड को बदलने के लिए काफ़ी साफ़ रखें, और कुछ seams रखें जहाँ बदलाव की संभावना है।

```typescript
export interface Shipment {
  orderId: string;
  shipmentId: string;
  customerEmail: string;
  carrier: string;
  trackingNumber: string;
  items: { name: string; quantity: number }[];
}

export interface EmailSender { send(to: string, subject: string, html: string): Promise<void> }

function shipmentEmail(s: Shipment): { subject: string; html: string } {
  const lines = s.items.map((i) => `<li>${i.quantity} x ${i.name}</li>`).join("");
  return {
    subject: `Your order ${s.orderId} is on its way`,
    html: `<p>Shipped with ${s.carrier}, tracking ${s.trackingNumber}.</p><ul>${lines}</ul>`,
  };
}

// The one seam that matters today: the email provider will change, the rest is unknown.
export async function notifyShipment(shipment: Shipment, email: EmailSender): Promise<void> {
  const { subject, html } = shipmentEmail(shipment);
  await email.send(shipment.customerEmail, subject, html);
}

// Usage
const consoleSender: EmailSender = { send: async (to, subject) => console.log(`to=${to} subject=${subject}`) };
await notifyShipment(
  { orderId: "A-1001", shipmentId: "S-1", customerEmail: "pat@example.com", carrier: "UPS", trackingNumber: "1Z999", items: [{ name: "Mug", quantity: 2 }] },
  consoleSender,
);
```

यह दिनों में ship होता है और तुरंत टीम को सिखाता है कि shipments, orders नहीं, वह इकाई है जिसकी ग्राहक परवाह करते हैं। जब SMS एक वास्तविक आवश्यकता के रूप में आता है, आप एक दूसरा sender और एक छोटा preference lookup जोड़ते हैं; अगर एक तीसरा और चौथा channel दिखता है, तो [तीन का नियम](../तीन-का-नियम/) का पालन करते हुए एक channel interface निकालने का समय है। डिज़ाइन अभी भी जानबूझकर है, लेकिन हर निर्णय तब लिया जाता है जब इसके लिए साक्ष्य हो।

अभ्यास जो डिज़ाइन छोड़े बिना एक बड़े अग्रिम डिज़ाइन को बदलते हैं:

1. **जोखिम भरे भागों को पहले, संक्षेप में डिज़ाइन करें।** उन निर्णयों की पहचान करें जिन्हें उलटना महँगा है (data स्वामित्व, सार्वजनिक APIs, सुरक्षा सीमाएँ, मूल तकनीक) और उनके बारे में गहराई से सोचें। उन्हें [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में दर्ज करें।
2. **एक [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/) बनाएँ** या एक [ट्रेसर बुलेट](../ट्रेसर-बुलेट/): हर परत के ज़रिए एक पतला, अंत-से-अंत slice, deployed, ताकि architecture चुनाव जल्दी वास्तविकता से मिलें।
3. **[स्पाइक](../स्पाइक/) चलाएँ** खुले तकनीकी प्रश्नों के लिए, time-boxed और फेंके हुए।
4. **उलटने योग्य निर्णयों को टालें।** Poppendiecks इसे जितनी देर से संभव हो तय करना कहते हैं: तब तक प्रतीक्षा करें जब तक आपके पास जानकारी न हो, लेकिन इतनी देर नहीं कि निर्णय डिफ़ॉल्ट रूप से लिया जाए।
5. **निरंतर refactor करें,** परीक्षणों द्वारा समर्थित, ताकि बाद में डिज़ाइन बदलना सस्ता हो। उस अनुशासन के बिना, “कोई अग्रिम डिज़ाइन नहीं” कोई डिज़ाइन नहीं में बदल जाता है।

## कब उपयोग करें

पर्याप्त अग्रिम डिज़ाइन सही चुनाव है जब बदलाव वास्तव में महँगा है या प्रतिक्रिया वास्तव में असंभव है:

- **सुरक्षा-महत्वपूर्ण और विनियमित सिस्टम।** एवियोनिक्स, चिकित्सा उपकरण, और रेलवे सिग्नलिंग को कार्यान्वयन से पहले प्रलेखित, समीक्षित डिज़ाइन चाहिए, और प्रमाणन प्रक्रियाएँ उनकी अपेक्षा करती हैं।
- **निश्चित रिलीज़ बिंदुओं वाला हार्डवेयर और फ़र्मवेयर।** जब सिलिकॉन या उपकरण एक बार भेजा जाता है, आप लॉन्च के बाद पुनरावृत्ति नहीं कर सकते।
- **सार्वजनिक प्रोटोकॉल और फ़ाइल फ़ॉर्मैट।** एक वायर फ़ॉर्मैट या सार्वजनिक एपीआई जिसे तृतीय पक्ष लागू करेंगे बदलना महँगा है, इसलिए रिलीज़ से पहले सावधान डिज़ाइन फल देता है।
- **संगठनों के बीच अनुबंधीय सीमाएँ।** जब अलग कंपनियाँ भाग बनाती हैं, इंटरफ़ेस विनिर्देशों पर पहले से सहमति होनी चाहिए।
- **बड़े, अपरिवर्तनीय डेटा निर्णय।** अरबों रिकॉर्ड रखने वाले सिस्टमों के लिए विभाजन रणनीतियाँ या पहचानकर्ता पहले वास्तविक विश्लेषण के लायक हैं।

इन मामलों में भी, prototypes, अनुकरण, और चरणबद्ध releases उस मात्रा को कम करते हैं जिसे आपको विशुद्ध रूप से काग़ज़ पर सही करना है।

## कब उपयोग न करें

- **जब आवश्यकताएँ अनिश्चित हैं या बदलने की संभावना है।** अधिकांश व्यावसायिक software इस श्रेणी में है।
- **जब आप जल्दी deploy कर सकते हैं और प्रतिक्रिया पा सकते हैं।** चलते software से प्रतिक्रिया किसी भी दस्तावेज़ से अधिक विश्वसनीय है।
- **जब डिज़ाइन उन features को कवर करता है जिनकी अभी तक किसी ने माँग नहीं की।** वह डिज़ाइन रूप में [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/) है।
- **जब डिज़ाइन चरण स्वयं बढ़ता रहता है।** अगर आप डिज़ाइन समाप्त नहीं कर सकते क्योंकि हर उत्तर नए प्रश्न उठाता है, तो आप [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/) में हैं।
- **जब टीम के पास सुरक्षित रूप से refactor करने के कौशल और परीक्षण हैं।** तब निर्णय टालने की लागत कम है।

## संबंधित पैटर्न

- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): XP सिद्धांत जो कल्पित भविष्यों के लिए निर्माण का प्रतिकार करता है।
- [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/): विफलता मोड जहाँ डिज़ाइन कभी समाप्त नहीं होता; BDUF एक डिज़ाइन समाप्त करता है और फिर इसकी उपयोगिता से आगे इसका पालन करता है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): code smell जो अति-विस्तृत अग्रिम डिज़ाइन पीछे छोड़ते हैं।
- [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/): ऐसा दायरा जोड़ना जिसका किसी ने अनुरोध नहीं किया; BDUF अक्सर डिज़ाइन चरण पर gold-plate करता है।
- [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/) और [ट्रेसर बुलेट](../ट्रेसर-बुलेट/): पतले अंत-से-अंत slices जो architecture का जल्दी परीक्षण करते हैं।
- [स्पाइक](../स्पाइक/): एक time-boxed प्रयोग जो कोड के साथ एक डिज़ाइन प्रश्न का उत्तर देता है।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): उन निर्णयों को पकड़ने का एक हल्का तरीका जो प्रारंभिक विचार के योग्य हैं।
- [इसे सरल रखें](../इसे-सरल-रखें/): काम करने वाले सबसे सरल डिज़ाइन के लिए सामान्य प्राथमिकता।

## संदर्भ और आगे पढ़ने के लिए

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; Cynthia Andres के साथ दूसरा संस्करण, 2004। बड़े अग्रिम डिज़ाइन के विकल्प के रूप में क्रमिक डिज़ाइन प्रस्तुत करता है।
- Martin Fowler, “Is Design Dead?”, martinfowler.com, 2004 में संशोधित। नियोजित और विकासवादी डिज़ाइन की तुलना करता है। <https://martinfowler.com/articles/designDead.html>
- Martin Fowler, “Yagni”, martinfowler.com, 2015। <https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler, “DesignStaminaHypothesis”, martinfowler.com, 2007। <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Winston W. Royce, “Managing the Development of Large Software Systems”, Proceedings of IEEE WESCON, 1970।
- Mary Poppendieck और Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003। जितनी देर से संभव हो तय करने पर चर्चा करता है।
- George Fairbanks, *Just Enough Software Architecture: A Risk-Driven Approach*, Marshall & Brainerd, 2010। डिज़ाइन की मात्रा को जोखिम से मिलाना।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। tracer bullets प्रस्तुत करता है।
- Wikipedia, “Big design up front”। <https://en.wikipedia.org/wiki/Big_design_up_front>
