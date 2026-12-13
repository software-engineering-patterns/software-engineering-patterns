---
title: यो-यो समस्या
slug: यो-यो-समस्या
category: anti-patterns
kind: anti-pattern
summary: एक inheritance पदानुक्रम इतना गहरा और overrides से इतना भरा है कि एक call को समझने का मतलब कई classes के बीच ऊपर-नीचे उछलना है।
aliases:
  - यो-यो समस्या
  - यो-यो प्रभाव
  - गहरा इनहेरिटेंस पदानुक्रम
  - Yo-yo Problem
  - Yo-yo Effect
  - Deep Inheritance Hierarchy
tags:
  - inheritance
  - object-oriented-design
  - readability
  - maintainability
related:
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - टेम्पलेट-मेथड
  - सबक्लास-को-डेलिगेट-से-बदलें
  - पदानुक्रम-को-समेटें
  - अस्वीकृत-विरासत
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
  - समानांतर-इनहेरिटेंस-पदानुक्रम
  - लेयर-सुपरटाइप
---
# यो-यो समस्या

## सारांश

yo-yo समस्या वह है जैसा कोड पढ़ना महसूस होता है जब एक class पदानुक्रम गहरा है और हर स्तर कुछ override करता है। यह समझने के लिए कि नीचे की class पर `send()` क्या करता है, आप वहाँ से शुरू करते हैं, method के लिए इसके parent पर कूदते हैं, वापस नीचे कूदते हैं क्योंकि parent एक overridden hook call करता है, दो स्तर ऊपर कूदते हैं क्योंकि वह hook `super` call करता है, और इसी तरह। आपका ध्यान एक yo-yo की तरह ऊपर-नीचे जाता है, और किसी एक method का व्यवहार केवल पूरे पदानुक्रम को अपने दिमाग़ में रखकर समझा जा सकता है।

## अन्य नाम

यो-यो प्रभाव (Yo-yo Effect); एक गहरे इनहेरिटेंस पदानुक्रम (Deep Inheritance Hierarchy) का एक लक्षण। यह शब्द David Taenzer, Murthy Ganti, और Sunil Podar से आता है, जिन्होंने object-oriented पुन: उपयोग पर एक 1989 ECOOP (European Conference on Object-Oriented Programming) पत्र में इसका वर्णन किया: “अक्सर हमें एक yoyo पर सवारी करने का एहसास होता है जब हम इन संदेश पेड़ों में से एक को समझने का प्रयास करते हैं।” [fragile base class](https://en.wikipedia.org/wiki/Fragile_base_class) समस्या इसकी निकट चचेरी बहन है: yo-yo समस्या पदानुक्रम पढ़ने के बारे में है, fragile base class इसे बदलने के बारे में है।

## लक्षण

- **गहरे पदानुक्रम।** एक base class और जिसे आप instantiate करते हैं उसके बीच concrete classes के चार, पाँच, या अधिक स्तर। static analysis उपकरण इसे DIT (depth of inheritance tree) के रूप में रिपोर्ट करते हैं, Chidamber और Kemerer मेट्रिक्स में से एक।
- **calls जो उछलते हैं।** एक base class में एक method `this.something()` call करता है, जो दो स्तर नीचे overridden है, जो `super.something()` call करता है, जो एक स्तर नीचे overridden एक और hook call करता है। हाथ से [dynamic dispatch](https://en.wikipedia.org/wiki/Dynamic_dispatch) का पालन करना यह जानने का एकमात्र तरीका है कि क्या चलता है।
- **“Go to definition” झूठ बोलता है।** आपका editor base method पर कूदता है, लेकिन प्रश्नगत instance एक अलग override चलाएगा। आपको हर call के लिए “find all implementations” चाहिए।
- **स्तरों में साझा protected स्थिति।** एक स्तर के constructor में set fields, दो स्तर नीचे एक hook द्वारा बदले, और base class द्वारा पढ़े। कोई उनका स्वामी नहीं।
- **overrides जिन्हें `super` call करना होगा, और एक विशेष स्थिति में।** Fowler एक `super` call याद रखने की आवश्यकता को “Call Super” smell कहते हैं। जब इसे कुछ पंक्तियों से पहले और दूसरों के बाद होना चाहिए, पदानुक्रम एक protocol बन गया है।
- **subclasses जो विरासत में मिले व्यवहार को अक्षम करती हैं।** एक override जो throw करता है या जल्दी लौटता है क्योंकि parent का व्यवहार इस मामले के लिए ग़लत है। वह [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) है, और यह अक्सर एक yo-yo पदानुक्रम में गहरे दिखता है।
- **stepping द्वारा debugging।** developers पढ़ना बंद करते हैं और breakpoints set करते हैं, क्योंकि step through करना पदानुक्रम के बारे में तर्क करने से तेज़ है।

## कारण

- **कोड पुन: उपयोग के लिए उपयोग किया inheritance।** बीस पंक्तियों का पुन: उपयोग करने का सबसे तेज़ तरीका उस class को extend करना है जिसमें वे हैं। इसे कुछ बार दोहराएँ और पदानुक्रम पुन: उपयोग के इतिहास को प्रतिबिंबित करता है, एक सार्थक “is a” संबंध नहीं।
- **template methods पर stacked template methods।** एक स्तर पर एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) स्पष्ट है। हर स्तर पिछले स्तर के hooks में अपने hooks जोड़ना एक उछलता call graph उत्पन्न करता है।
- **विस्तार को प्रोत्साहित करने वाले frameworks।** `AbstractController` या `BaseRepository` जैसी base classes applications को बीच में अपनी परतें जोड़ने के लिए आमंत्रित करती हैं: `AppController`, `SecuredController`, `TenantAwareController`।
- **वर्गीकरण उत्साह।** एक taxonomy को model करना (`Notification` से `EmailNotification` से `TransactionalEmail` से `OrderEmail` से `OrderConfirmationEmail`) क्योंकि यह स्वाभाविक लगता है, भले ही व्यवहार कई स्वतंत्र अक्षों पर बदलता है।
- **दोहराव का डर।** हर साझा पंक्ति एक superclass में खींची जाती है, चाहे classes एक ही कारणों से बदलें या नहीं।

## परिणाम

- **उच्च समझ लागत।** एक method का अर्थ पदानुक्रम में फैला है। एक class पढ़ना आपको थोड़ा बताता है; आपको उन सभी को, dispatch क्रम में, पढ़ना होगा।
- **बदलाव अप्रत्याशित रूप से फैलते हैं।** एक base class hook में बदलाव हर subclass को बदल सकता है, उन सहित जिनके अस्तित्व के बारे में लेखक नहीं जानता था।
- **परीक्षण अप्रत्यक्ष है।** आप यह चुने बिना कि कौन सी concrete subclass instantiate करनी है एक मध्य-स्तरीय class का परीक्षण नहीं कर सकते, और base-class व्यवहार हर leaf के ज़रिए बार-बार परीक्षित होता है।
- **कई अक्षों पर विविधता असंभव है।** inheritance विविधता की एक अक्ष देता है। जब पदानुक्रम को दो चाहिए (channel और सामग्री, मान लीजिए), आपको [समानांतर इनहेरिटेंस पदानुक्रम](../समानांतर-इनहेरिटेंस-पदानुक्रम/) या subclasses का एक संयोजक विस्फोट मिलता है।
- **प्रतिस्थापन क्षमता घटती है।** गहरी subclasses [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) का उल्लंघन करने की प्रवृत्ति रखती हैं, क्योंकि हर स्तर थोड़ा बदलता है जो इसके parent ने वादा किया।

## उदाहरण

एक online store के लिए एक notification सिस्टम। हर स्तर ने कुछ वर्षों में “बस एक चीज़” जोड़ी।

```typescript
interface Message { to: string; subject: string; body: string }

abstract class Notifier {
  protected sent: Message[] = [];
  async send(recipient: string, data: Record<string, string>): Promise<void> {
    if (!this.shouldSend(recipient)) return;
    const message = this.build(recipient, data);
    await this.deliver(this.decorate(message));
    this.afterSend(message);
  }
  protected shouldSend(_recipient: string): boolean { return true; }
  protected decorate(m: Message): Message { return m; }
  protected afterSend(m: Message): void { this.sent.push(m); }
  protected abstract build(recipient: string, data: Record<string, string>): Message;
  protected abstract deliver(m: Message): Promise<void>;
}

abstract class TemplatedNotifier extends Notifier {
  protected abstract template(): string;
  protected build(recipient: string, data: Record<string, string>): Message {
    const body = this.template().replace(/{{(\w+)}}/g, (_, k: string) => data[k] ?? "");
    return { to: recipient, subject: this.subject(data), body };
  }
  protected subject(_data: Record<string, string>): string { return "Update from Shopwise"; }
}

abstract class EmailNotifier extends TemplatedNotifier {
  protected decorate(m: Message): Message {
    return { ...super.decorate(m), body: `${m.body}\n\n-- Shopwise` };
  }
  protected async deliver(m: Message): Promise<void> {
    console.log(`SMTP to ${m.to}: ${m.subject}`);
  }
}

abstract class TransactionalEmailNotifier extends EmailNotifier {
  // Transactional mail ignores marketing opt-outs, but must still respect bounces.
  protected shouldSend(recipient: string): boolean {
    return super.shouldSend(recipient) && !recipient.endsWith("@bounced.invalid");
  }
  protected decorate(m: Message): Message {
    const base = super.decorate(m);
    return { ...base, subject: `[Order] ${base.subject}` };
  }
}

class OrderConfirmationEmail extends TransactionalEmailNotifier {
  protected template(): string { return "Hi {{name}}, order {{orderId}} is confirmed."; }
  protected subject(data: Record<string, string>): string { return `Order ${data.orderId} confirmed`; }
  protected afterSend(m: Message): void {
    super.afterSend(m);
    console.log(`audit: confirmation sent for ${m.to}`);
  }
}

await new OrderConfirmationEmail().send("ana@example.com", { name: "Ana", orderId: "A-1009" });
```

अब एक सरल प्रश्न का उत्तर दें: Ana को कौन सी subject पंक्ति मिलती है? `Notifier.send` (स्तर 1) से शुरू करें, जो `TemplatedNotifier` (स्तर 2) में `build` call करता है, जो `OrderConfirmationEmail` (स्तर 5) में overridden `subject` call करता है। फिर `send` `decorate` call करता है, जो `TransactionalEmailNotifier` (स्तर 4) पर resolve होता है, जो `EmailNotifier` (स्तर 3) में `super.decorate` call करता है, जो वापस `Notifier` (स्तर 1) में `super.decorate` call करता है, और फिर स्तर 4 subject के आगे prefix लगाता है। उत्तर “[Order] Order A-1009 confirmed” है, और इसे खोजने का मतलब पाँच classes को एक ऐसे क्रम में पढ़ना था जिसे उनमें से कोई प्रकट नहीं करता। अब product SMS order पुष्टियाँ माँगता है। SMS को templating और transactional नियम चाहिए लेकिन email हस्ताक्षर नहीं, और पदानुक्रम में उस संयोजन के लिए कोई जगह नहीं।

## रीफ़ैक्टर किया गया समाधान

पदानुक्रम को समतल करें और inheritance को composition से बदलें: [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/)। विविधता की हर अक्ष एक काम के साथ एक छोटा सहयोगी बन जाती है, और भेजने का क्रम एक जगह रहता है जिसे आप ऊपर से नीचे पढ़ सकते हैं। refactorings [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) और [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) हैं, उसके बाद जो भी स्तर ख़ाली बचे उनके लिए [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/)।

```typescript
interface Message { to: string; subject: string; body: string }

interface Template { render(data: Record<string, string>): { subject: string; body: string } }
interface Channel { readonly name: string; format(m: Message): Message; deliver(m: Message): Promise<void> }
interface SendPolicy { allows(recipient: string): boolean }

const orderConfirmation: Template = {
  render: (d) => ({
    subject: `[Order] Order ${d.orderId} confirmed`,
    body: `Hi ${d.name}, order ${d.orderId} is confirmed.`,
  }),
};

const email: Channel = {
  name: "email",
  format: (m) => ({ ...m, body: `${m.body}\n\n-- Shopwise` }),
  deliver: async (m) => console.log(`SMTP to ${m.to}: ${m.subject}`),
};

const sms: Channel = {
  name: "sms",
  format: (m) => ({ ...m, body: m.body.slice(0, 160) }),
  deliver: async (m) => console.log(`SMS to ${m.to}: ${m.body}`),
};

const transactional: SendPolicy = { allows: (r) => !r.endsWith("@bounced.invalid") };

class Notification {
  constructor(
    private readonly template: Template,
    private readonly channel: Channel,
    private readonly policy: SendPolicy,
    private readonly audit: (m: Message, channel: string) => void = () => {},
  ) {}

  // The whole sequence, readable in one screen.
  async send(recipient: string, data: Record<string, string>): Promise<boolean> {
    if (!this.policy.allows(recipient)) return false;
    const { subject, body } = this.template.render(data);
    const message = this.channel.format({ to: recipient, subject, body });
    await this.channel.deliver(message);
    this.audit(message, this.channel.name);
    return true;
  }
}

const log = (m: Message, channel: string) => console.log(`audit: ${channel} confirmation to ${m.to}`);
await new Notification(orderConfirmation, email, transactional, log).send("ana@example.com", { name: "Ana", orderId: "A-1009" });
await new Notification(orderConfirmation, sms, transactional, log).send("+15551234567", { name: "Ana", orderId: "A-1009" });
```

subject पंक्ति अब एक जगह दृश्य है। SMS पुष्टियों को कोई नई class नहीं चाहिए, केवल एक नया `Channel` मान। हर सहयोगी का अकेले unit-test हो सकता है: template एक data record के साथ, नीति कुछ पतों के साथ, channel एक नक़ली transport के साथ। `Notification.send` एकमात्र क्रम तर्क है और एक screen पर फ़िट होता है।

एक मौजूदा पदानुक्रम के लिए चरण:

1. **call graph बनाएँ** उस method के लिए जिससे लोग जूझते हैं, नोट करते हुए कि हर call किस स्तर पर resolve होता है। यह diagram आमतौर पर अपने आप refactoring का मामला बनाता है।
2. **विविधता की अक्षों की पहचान करें।** यहाँ: सामग्री (template), transport (channel), और नियम (नीति)। पदानुक्रम में हर override एक अक्ष से संबंधित है।
3. **एक समय में एक अक्ष को एक interface में निकालें**, उससे शुरू करते हुए जिसके overrides सबसे बिखरे हैं। base class को इसे प्रत्यायोजित करने दें।
4. **overrides को नए interface के implementations में ले जाएँ**, उन्हें subclasses से हटाते हुए।
5. **ख़ाली स्तरों को समेटें** जैसे-जैसे वे अपना आख़िरी override खोते हैं।
6. **inheritance वहाँ रखें जहाँ यह उथला और ईमानदार है**: कई implementations वाला एक interface, या एक अकेले [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) और कोई आगे subclassing वाला एक abstract base, पढ़ना आसान है।

## कब उपयोग करें

गहरे या override-भारी पदानुक्रम कभी-कभी एक उचित चुनाव हैं:

- **फ़्रेमवर्क विस्तार बिंदु जिन्हें आप नियंत्रित नहीं करते।** अगर एक यूआई (उपयोगकर्ता इंटरफ़ेस) टूलकिट को `Element` से `Widget` से `Component` बढ़ाने की आवश्यकता है, तो इसकी गहराई स्वीकार करें और अपने स्वयं के जोड़ को एक स्तर तक रखें।
- **वास्तविक, स्थिर वर्गीकरण।** एक कंपाइलर में अमूर्त सिंटैक्स ट्री नोड प्रकार, या एक ग्राफ़िक्स लाइब्रेरी में एक आकार पदानुक्रम, पठनीय रहते हुए गहरे हो सकते हैं, क्योंकि क्लासें शायद ही कभी उछलते तरीकों से व्यवहार ओवरराइड करती हैं।
- **एक अकेला, अच्छी तरह प्रलेखित [लेयर सुपरटाइप](../लेयर-सुपरटाइप/)** जो हर एंटिटी को सामान्य प्लंबिंग (पहचान, टाइमस्टैम्प) प्रदान करता है, बिना किसी हुक के जिन्हें सबक्लासों को ओवरराइड करना हो।
- **अल्पकालिक कोड** जहाँ पुनर्गठन शेष पढ़ने के समय से अधिक खर्च करता है।

## कब उपयोग न करें

- **जब व्यवहार एक से अधिक अक्षों पर बदलता है।** composition स्वतंत्र विविधता संभालता है; inheritance subclasses के एक संयोजक समूह को मजबूर करता है।
- **जब subclasses को विशिष्ट जगहों पर `super` call करना होगा।** वह एक छिपा protocol है; इसे स्पष्ट सहयोगियों से बदलें।
- **जब base classes कई स्तर नीचे overridden hooks call करती हैं।** वह उछलता call graph है, और वही समस्या है।
- **जब inheritance केवल कोड साझा करने के लिए मौजूद है।** इसके बजाय एक function या एक सहयोगी निकालें; पुन: उपयोग को एक “is a” संबंध की ज़रूरत नहीं।
- **जब आपकी टीम के बाहर की टीमें आपकी classes को subclass करती हैं।** एक base में हर बदलाव उन subclasses के लिए एक संभावित breaking बदलाव बन जाता है जिन्हें आप नहीं देख सकते।

## संबंधित पैटर्न

- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह सिद्धांत जो yo-yo समस्या को रोकता और ठीक करता है।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): एक स्तर पर ठीक; कई स्तरों में stacked, यह उछलता call graph उत्पन्न करता है।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): विविधता को पदानुक्रम से बाहर ले जाने के लिए मूल refactoring।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): उन स्तरों को हटाता है जो अब अपनी जगह नहीं कमाते।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): subclasses जो वह नहीं चाहतीं जो उन्हें विरासत में मिलता है, गहरे पदानुक्रमों का एक बार-बार साथी।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): गहरी override chains प्रतिस्थापन क्षमता के बारे में तर्क करना कठिन और तोड़ना आसान बनाती हैं।
- [समानांतर इनहेरिटेंस पदानुक्रम](../समानांतर-इनहेरिटेंस-पदानुक्रम/): क्या होता है जब विविधता की एक दूसरी अक्ष inheritance में मजबूर की जाती है।
- [लेयर सुपरटाइप](../लेयर-सुपरटाइप/): एक साझा base class का स्वीकार्य, उथला रूप।

## संदर्भ और आगे पढ़ने के लिए

- David Taenzer, Murthy Ganti, और Sunil Podar, “Problems in Object-Oriented Software Reuse”, *ECOOP '89: Proceedings of the Third European Conference on Object-Oriented Programming*, Cambridge University Press, 1989। वह पत्र जिसने समस्या को नाम दिया।
- Wikipedia, “Yo-yo problem”। <https://en.wikipedia.org/wiki/Yo-yo_problem>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। अध्याय 1 class inheritance पर object composition को प्राथमिकता देने के पक्ष में तर्क देता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Subclass with Delegate, Replace Superclass with Delegate, और Collapse Hierarchy। <https://refactoring.com/>
- Martin Fowler, “CallSuper”, martinfowler.com। <https://martinfowler.com/bliki/CallSuper.html>
- Shyam R. Chidamber और Chris F. Kemerer, “A Metrics Suite for Object Oriented Design”, *IEEE Transactions on Software Engineering*, 1994। अन्य मेट्रिक्स के बीच depth of inheritance tree (DIT) परिभाषित करता है।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। inheritance पर composition को प्राथमिकता देने और inheritance के लिए डिज़ाइन करने या इसे प्रतिबंधित करने पर items।
- Wikipedia, “Fragile base class”। <https://en.wikipedia.org/wiki/Fragile_base_class>
