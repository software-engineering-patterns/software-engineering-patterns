---
title: सेकंड-सिस्टम इफ़ेक्ट
slug: सेकंड-सिस्टम-इफ़ेक्ट
category: anti-patterns
kind: anti-pattern
summary: एक छोटे, सफल सिस्टम का उत्तराधिकारी हर उस विचार से लाद दिया जाता है जिसे पहले संस्करण ने टाला था, और अपनी महत्वाकांक्षा के भार से ढह जाता है।
aliases:
  - दूसरे सिस्टम का प्रभाव
  - द्वितीय-प्रणाली प्रभाव
  - सेकंड-सिस्टम सिंड्रोम
  - Second-System Effect
  - Second-system syndrome
tags:
  - project-management
  - scope
  - rewrites
  - complexity
related:
  - गोल्ड-प्लेटिंग
  - बिग-बैंग-रीराइट
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - बिग-डिज़ाइन-अप-फ़्रंट
  - गॉल-का-नियम
  - वर्स-इज़-बेटर
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
---
# सेकंड-सिस्टम इफ़ेक्ट

## सारांश

second-system effect एक दुबले, सफल पहले सिस्टम के अनुवर्ती के फूले हुए, देर से, और नाज़ुक बनने की प्रवृत्ति है। संस्करण एक के designers ने कई विचार रोके क्योंकि वे अनिश्चित थे या समय की कमी थी। जब संस्करण एक काम करता है, वे आत्मविश्वासी महसूस करते हैं, और हर टाला विचार एक साथ संस्करण दो में जाता है, उस सामान्यता के साथ जिसकी किसी ने माँग नहीं की। Fred Brooks ने *[The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)* में इसे नाम दिया और दूसरे सिस्टम को “सबसे ख़तरनाक सिस्टम जिसे कोई व्यक्ति कभी डिज़ाइन करता है” कहा।

## अन्य नाम

सेकंड-सिस्टम सिंड्रोम (second-system syndrome)। आप इसे “v2 जाल”, “भव्य पुनर्लेखन”, या बस “इस बार हम इसे ठीक से करेंगे” के रूप में वर्णित भी सुनेंगे। यह [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/) और [बिग बैंग रीराइट](../बिग-बैंग-रीराइट/) से ओवरलैप करता है, लेकिन यह एक विशिष्ट कहानी है: ख़तरा सफलता से आता है और अच्छे विचारों के उस ढेर से जिसे सफलता वहनीय महसूस कराती है।

## लक्षण

- **एक roadmap जो एक इच्छा सूची है।** यह पहले से योजनाबद्ध [feature creep](https://en.wikipedia.org/wiki/Feature_creep) है: संस्करण दो की योजना संस्करण एक से हर “बाद में” ticket, साथ में हर feature जो एक प्रतिस्पर्धी के पास है, साथ में एक plugin सिस्टम जैसी पढ़ती है।
- **ज़रूरत से आगे सामान्यता।** नए डिज़ाइन में एक नियम engine, एक configuration भाषा, या एक generic “entity” model है जहाँ पुराने में तीन concrete types थे। कोई सामान्यता के लिए एक दूसरे ग्राहक का नाम नहीं ले सकता।
- **पहले से अप्रचलित तकनीकों का परिष्करण।** Brooks ने designers को उन features को चमकाते देखा जिनकी अंतर्निहित मान्यताएँ बदल गई थीं। आधुनिक शब्दों में: एक ऐसे workload के लिए एक विस्तृत caching tier जो अब memory में फ़िट होता है।
- **आत्मविश्वासी अनुमान।** टीम संस्करण एक से सादृश्य द्वारा संस्करण दो का अनुमान लगाती है (“हमने पहला छह महीनों में बनाया”), यह अनदेखा करते हुए कि दायरा तिगुना हो गया है।
- **संस्करण एक जमा है।** ग्राहक नए सिस्टम की प्रतीक्षा करते हैं जबकि पुराने को केवल तत्काल सुधार मिलते हैं, इसलिए संस्करण दो ship करने का व्यावसायिक दबाव हर महीने बढ़ता है।
- **architecture दस्तावेज़ काम करने वाले software से पहले आता है।** डिज़ाइन समीक्षाएँ extension points पर बहस करती हैं जबकि कुछ भी अंत से अंत तक नहीं चलता।

## कारण

- **सफलता आत्मविश्वास पैदा करती है।** पहला सिस्टम सावधानी से बनाया गया, उन लोगों द्वारा जो जानते थे कि वे बहुत कुछ नहीं जानते। Brooks ने देखा कि एक पहले सिस्टम का architect सतर्क होता है; दूसरी बार, उसी व्यक्ति के पास एक track record और विचारों से भरा एक दराज़ होता है।
- **संचित स्थगन।** हर “हम v2 में इसे ठीक से करेंगे” टिप्पणी एक आवश्यकता बन जाती है। हर एक को टालना उचित था और अपने आप में उचित है, लेकिन कोई कुल का मूल्य नहीं लगाता।
- **पहले सिस्टम के shortcuts से नाराज़गी।** टीम जानती है कि संस्करण एक कहाँ बदसूरत है और यह सब ठीक करना चाहती है, जो क्रमिक मरम्मत के बजाय एक rewrite की ओर धकेलता है।
- **कोई बाहरी बाधा नहीं।** पहले सिस्टम के पास एक समय-सीमा, एक छोटी टीम, या सीमित hardware था। दूसरे के पास budget और सद्भावना है, और कुछ भी टीम को ना कहने पर मजबूर नहीं करता।
- **गुणवत्ता के प्रॉक्सी के रूप में सामान्यता।** engineers अक्सर “अधिक configurable” को “बेहतर डिज़ाइन किया” मानते हैं, जो वह प्रवृत्ति है जिसका प्रतिकार करने के लिए [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) मौजूद है।

## परिणाम

- **देर से या कभी नहीं दिया गया।** संयुक्त दायरा जितना दिखता है उससे कहीं बड़ा है, और कई नई उपप्रणालियों का एकीकरण ऐसी समस्याएँ प्रकट करता है जो उनमें से किसी ने अकेले नहीं दिखाईं।
- **मूल users के लिए बदतर।** लचीला सिस्टम अक्सर उस सामान्य मामले के लिए धीमा और उपयोग करने में कठिन है जिसे संस्करण एक ने अच्छी तरह संभाला।
- **एक आंतरिक platform।** एक सिस्टम जो हर भविष्य की ज़रूरत के लिए configurable होने का प्रयास करता है उस भाषा या database की एक कमज़ोर प्रति में बदल सकता है जिस पर यह चलता है, जो [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) है।
- **खोई बाज़ार स्थिति।** जब टीम फिर से बनाती है, पुराना product स्थिर होता है। Joel Spolsky का निबंध “Things You Should Never Do, Part I” Netscape के वर्षों लंबे browser rewrite को चेतावनी कहानी के रूप में उपयोग करता है।
- **मनोबल क्षति।** बिना release के एक लंबा project टीमों को थका देता है और एक [डेथ मार्च](../डेथ-मार्च/) में झुक सकता है।

## उदाहरण

एक टीम ने एक छोटी notification सर्विस बनाई: यह एक provider के ज़रिए order emails भेजती है। इसने काम किया, इसलिए संस्करण दो की योजना एक “notification platform” के रूप में बनाई गई। यहाँ उस डिज़ाइन का मूल है जो योजना बैठकों से निकला।

```typescript
// Version one: about 40 lines, in production for two years.
interface OrderConfirmed { orderId: string; customerEmail: string; totalCents: number }

export async function sendOrderConfirmation(
  event: OrderConfirmed,
  mailer: { send(to: string, subject: string, html: string): Promise<void> },
): Promise<void> {
  const total = (event.totalCents / 100).toFixed(2);
  await mailer.send(event.customerEmail, `Order ${event.orderId} confirmed`, `<p>Total: $${total}</p>`);
}

// Version two: "do it properly this time".
type ChannelKind = "email" | "sms" | "push" | "webhook" | "slack" | "fax";

interface ChannelPlugin<TConfig = unknown> {
  kind: ChannelKind;
  configure(config: TConfig): void;
  deliver(recipient: Recipient, rendered: RenderedMessage): Promise<DeliveryReceipt>;
}

interface Rule {
  id: string;
  when: string; // expression in our own mini-language, e.g. "event.totalCents > 10000 && user.locale == 'fr'"
  then: { template: string; channels: ChannelKind[]; delayMs?: number; escalateAfterMs?: number }[];
}

interface Recipient { id: string; addresses: Partial<Record<ChannelKind, string>>; locale: string; quietHours?: [number, number] }
interface RenderedMessage { subject?: string; body: string; attachments?: Uint8Array[] }
interface DeliveryReceipt { channel: ChannelKind; providerId: string; acceptedAt: Date }

export class NotificationPlatform {
  private readonly plugins = new Map<ChannelKind, ChannelPlugin>();
  private readonly rules: Rule[] = [];

  registerPlugin(plugin: ChannelPlugin): void { this.plugins.set(plugin.kind, plugin); }
  loadRules(source: string): void { this.rules.push(...parseRuleDsl(source)); }

  async publish(eventType: string, payload: Record<string, unknown>, recipient: Recipient): Promise<DeliveryReceipt[]> {
    const receipts: DeliveryReceipt[] = [];
    for (const rule of this.rules.filter((r) => evaluate(r.when, { event: payload, user: recipient }))) {
      for (const step of rule.then) {
        const rendered = await renderTemplate(step.template, recipient.locale, payload);
        for (const kind of step.channels) {
          const plugin = this.plugins.get(kind);
          if (!plugin) throw new Error(`No plugin for ${kind}`);
          receipts.push(await plugin.deliver(recipient, rendered));
        }
      }
    }
    return receipts;
  }
}

declare function parseRuleDsl(source: string): Rule[];
declare function evaluate(expression: string, scope: Record<string, unknown>): boolean;
declare function renderTemplate(name: string, locale: string, data: Record<string, unknown>): Promise<RenderedMessage>;
```

हर टुकड़ा समझदार लगता है। साथ मिलकर वे अपने parser और evaluator के साथ एक नियम भाषा, localized templates, quiet hours, escalation, छह channels, और एक plugin जीवनचक्र जोड़ते हैं। मूल ticket पर एकमात्र ठोस नई आवश्यकता थी “जब एक order ship हो तो एक SMS भेजें।” आठ महीने बाद platform के पास अभी भी कोई production traffic नहीं, `evaluate` की एक सुरक्षा समीक्षा खुली है क्योंकि यह user-प्रदत्त expressions की व्याख्या करता है, और संस्करण एक अभी भी हर email भेज रहा है।

## रीफ़ैक्टर किया गया समाधान

इलाज संस्करण दो को छोटे संस्करण-एक-आकार के चरणों की एक श्रृंखला के रूप में मानना है, हर एक एक वास्तविक user ज़रूरत द्वारा उचित, और बदलते समय काम करने वाले सिस्टम को production में रखना।

1. **इच्छा सूची का मूल्य लगाएँ।** हर टाले विचार को लिखें और हर एक के साथ एक नामित user और एक मापने योग्य परिणाम जोड़ें। जिन विचारों में दोनों में से कोई नहीं वे एक parking lot में जाते हैं, योजना में नहीं।
2. **मौजूदा सिस्टम को बढ़ाएँ।** वह एक नई क्षमता जोड़ें जिसका एक ग्राहक है, सबसे छोटे अमूर्तन के पीछे जो आज के मामलों को कवर करे। [गॉल का नियम](../गॉल-का-नियम/) का पालन करते हुए, एक काम करने वाला जटिल सिस्टम एक काम करने वाले सरल सिस्टम से विकसित हुआ।
3. **भागों को क्रमिक रूप से बदलें।** अगर पुराना डिज़ाइन वास्तव में फैल नहीं सकता, तो एक cutover के बजाय एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) के साथ traffic का एक slice नए कोड पर route करें।
4. **तीसरे मामले पर सामान्यीकृत करें।** एक plugin interface तब प्रस्तुत करें जब आपके पास तीन concrete implementations हों जिन्हें आप समझते हैं, पहले नहीं।

```typescript
// The actual requirement: shipping notifications by SMS, plus the existing email.
interface Customer { email: string; phone?: string; smsOptIn: boolean }
interface OrderShipped { orderId: string; trackingUrl: string; customer: Customer }

interface Channel {
  send(to: string, text: string): Promise<void>;
}

export class ShippingNotifier {
  constructor(
    private readonly email: Channel,
    private readonly sms: Channel,
  ) {}

  async notify(event: OrderShipped): Promise<void> {
    const text = `Order ${event.orderId} has shipped. Track it at ${event.trackingUrl}`;
    await this.email.send(event.customer.email, text);
    if (event.customer.smsOptIn && event.customer.phone) {
      await this.sms.send(event.customer.phone, text);
    }
  }
}

// Usage with real adapters wired at startup.
const notifier = new ShippingNotifier(
  { send: async (to, text) => console.log(`email to ${to}: ${text}`) },
  { send: async (to, text) => console.log(`sms to ${to}: ${text}`) },
);
await notifier.notify({
  orderId: "A-1042",
  trackingUrl: "https://track.example.com/A-1042",
  customer: { email: "pat@example.com", phone: "+15555550123", smsOptIn: true },
});
```

यह दिनों में ship होता है। यह एक छोटा `Channel` interface प्रस्तुत करता है क्योंकि अब दो channels हैं, और कुछ नहीं। जब push notifications एक वास्तविक आवश्यकता के रूप में आते हैं, तो आपके पास एक बेहतर अमूर्तन डिज़ाइन करने के लिए तीन उदाहरण होंगे, और इस कोड को बढ़ाने की लागत अभी भी कम होगी। अगर एक नियम engine कभी उचित है, तो यह एक योजना बैठक के बजाय production से साक्ष्य द्वारा उचित होगा।

Brooks की अपनी सलाह तकनीक के बजाय अनुशासन के बारे में थी: architect को ख़तरे के बारे में सचेत रूप से जागरूक होना चाहिए, हर function को memory और समय में एक मूल्य सौंपना चाहिए, और उन features का विरोध करना चाहिए जिनकी लागत उनके प्रतिफल से अधिक है। एक project manager एक ऐसे architect पर ज़ोर देकर मदद कर सकता है जिसने पहले कम से कम दो सिस्टम बनाए हों, और हर item के लिए “किसे इसकी ज़रूरत है, और अगर यह प्रतीक्षा करे तो हम क्या खोते हैं?” पूछकर।

## कब उपयोग करें

प्रभाव को दोहराने का शायद ही कोई अच्छा कारण है, लेकिन एक जानबूझकर महत्वाकांक्षी दूसरा सिस्टम सही निर्णय हो सकता है जब:

- **पहले सिस्टम की मूल मान्यताएँ अब ग़लत हैं**, उदाहरण के लिए एक सिंगल-टेनेंट डिज़ाइन जिसे नियामक कारणों से मल्टी-टेनेंट बनना होगा, और कोई क्रमिक पथ मौजूद नहीं। तब भी, दायरे को उस तक रखें जो नई मान्यता को चाहिए।
- **आप एक शोध प्रोटोटाइप बना रहे हैं** जहाँ एक बड़े डिज़ाइन स्थान की खोज लक्ष्य है और कोई इसे भेजने पर निर्भर नहीं।
- **पहला सिस्टम डिज़ाइन से फेंकने योग्य था।** ब्रुक्स ने यह भी सलाह दी “एक को फेंकने की योजना बनाएँ”; अगर संस्करण एक स्पष्ट रूप से एक सीखने का प्रोटोटाइप था, तो एक पूर्ण दूसरा निर्माण योजना है, एक जाल नहीं। इसे सबक़ों से सीमित रखें, इच्छा सूची से नहीं।

## कब उपयोग न करें

- **जब वर्तमान सिस्टम काम करता है और इसके users हैं।** इसे विकसित करें; इसके प्रतिस्थापन को बनाने के लिए इसे न रोकें।
- **जब औचित्य “साफ़” या “अधिक लचीला” है** एक नामित user या एक मापने योग्य लाभ के बिना।
- **जब योजना कई असंबंधित सुधारों को एक release में बाँधती है।** उन्हें विभाजित करें और हर एक को अलग से ship करें।
- **जब टीम ने कभी इस प्रकार का सिस्टम ship नहीं किया।** अनुभवहीनता दायरा जोखिम को गुणा करती है।
- **जब सामान्यता काल्पनिक है।** एक plugin वाला एक plugin सिस्टम, या एक नियम वाली एक नियम भाषा, बिना लाभ की लागत है।

## संबंधित पैटर्न

- [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/): एक feature में बिना माँगा polish जोड़ना; second-system effect पिछली सफलता द्वारा संचालित, एक पूरे सिस्टम के पैमाने पर gold plating है।
- [बिग बैंग रीराइट](../बिग-बैंग-रीराइट/): एक cutover में एक सिस्टम बदलना; दूसरे सिस्टम अक्सर इस तरह दिए जाते हैं, जो जोखिम बढ़ाता है।
- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): वह सिद्धांत जो इच्छा सूची को अभी जो चाहिए उस तक काटता है।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): अति-सामान्यीकृत दूसरे सिस्टम अक्सर क्या बन जाते हैं।
- [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/): योजना शैली जो इसमें से किसी के परीक्षण से पहले पूरी इच्छा सूची को काग़ज़ पर आने देती है।
- [गॉल का नियम](../गॉल-का-नियम/): काम करने वाले जटिल सिस्टम काम करने वाले सरल से विकसित होते हैं।
- [वर्स इज़ बेटर](../वर्स-इज़-बेटर/): यह तर्क कि एक सरल, कम पूर्ण सिस्टम अक्सर एक पूर्ण पर जीतता है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): पहले सिस्टम को थोक में बदलने का क्रमिक विकल्प।

## संदर्भ और आगे पढ़ने के लिए

- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; वर्षगाँठ संस्करण, 1995। अध्याय 5, “The Second-System Effect”, मूल विवरण है। <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia, “Second-system effect”। <https://en.wikipedia.org/wiki/Second-system_effect>
- Joel Spolsky, “Things You Should Never Do, Part I”, *Joel on Software*, 2000। <https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Eric S. Raymond, *The Art of Unix Programming*, Addison-Wesley, 2003। Unix इतिहास में जटिलता, feature creep, और second-system effect पर चर्चा करता है।
- Richard P. Gabriel, “Lisp: Good News, Bad News, How to Win Big”, 1991। वह निबंध जिसने “worse is better” प्रस्तुत किया।
- John Gall, *Systemantics: How Systems Really Work and How They Fail*, Quadrangle/The New York Times Book Company, 1977। Gall's Law का स्रोत।
- Martin Fowler, “StranglerFigApplication”, martinfowler.com। <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Wikipedia, “Feature creep”। <https://en.wikipedia.org/wiki/Feature_creep>
