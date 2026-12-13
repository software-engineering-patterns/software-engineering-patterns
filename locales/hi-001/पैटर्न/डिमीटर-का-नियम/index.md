---
title: डिमीटर का नियम
slug: डिमीटर-का-नियम
category: principles
kind: principle
summary: एक मेथड को केवल अपने तत्काल सहयोगियों (उसका अपना ऑब्जेक्ट, उसके पैरामीटर, उसके द्वारा बनाए गए ऑब्जेक्ट, और उसके प्रत्यक्ष कंपोनेंट) से बात करनी चाहिए, कभी उनसे होकर अजनबियों तक नहीं पहुँचना चाहिए।
aliases:
  - डिमीटर का नियम
  - न्यूनतम ज्ञान का सिद्धांत
  - अजनबियों से बात मत करो
  - LoD
  - Principle of Least Knowledge
  - Don't Talk to Strangers
tags:
  - coupling
  - object-oriented-design
  - encapsulation
  - modularity
related:
  - बताएँ-पूछें-नहीं
  - सूचना-छिपाना
  - मैसेज-चेन
  - डेलिगेट-छिपाएँ
  - मिडिल-मैन
  - फ़ीचर-एनवी
  - लो-कपलिंग
  - फ़्लुएंट-इंटरफ़ेस
---
# डिमीटर का नियम

## सारांश

डिमीटर का नियम (LoD) सीमित करता है कि एक मेथड अपने आसपास के ऑब्जेक्ट की संरचना के बारे में क्या जान सकता है। एक मेथड अपने ऑब्जेक्ट पर, अपने पैरामीटर पर, अपने द्वारा बनाए गए ऑब्जेक्ट पर, और सीधे रखे गए ऑब्जेक्ट पर मेथड कॉल कर सकता है। उसे उन कॉल द्वारा लौटाए गए ऑब्जेक्ट पर मेथड कॉल नहीं करने चाहिए, क्योंकि वह कॉलर को आंतरिक संबंधों की एक श्रृंखला से बाँधता है जिसे जानने का उसका कोई काम नहीं। रोज़मर्रा का सार है “केवल अपने तत्काल दोस्तों से बात करो”।

## कथन

Karl Lieberherr और Ian Holland ने अपने 1989 के *IEEE Software* लेख “Assuring Good Style for Object-Oriented Programs” में नियम का ऑब्जेक्ट रूप दिया। संक्षेप में, एक ऑब्जेक्ट `o` के एक मेथड `m` को केवल इन पर मेथड कॉल करने चाहिए:

1. स्वयं `o`;
2. `m` के पैरामीटर;
3. `m` के भीतर बनाए या इंस्टेंस किए गए ऑब्जेक्ट;
4. `o` के प्रत्यक्ष कंपोनेंट ऑब्जेक्ट (उसके फ़ील्ड);
5. `m` के दायरे में, `o` के लिए सुलभ ग्लोबल ऑब्जेक्ट (कुछ सूत्रीकरण इसे शामिल करते हैं, कुछ छोड़ देते हैं)।

बाकी सब एक “अजनबी” है। विशेष रूप से, एक दोस्त को कॉल करने से लौटाया गया ऑब्जेक्ट एक अजनबी है जब तक कि वह भी ऊपर की किसी श्रेणी में न आए। इसके आसपास बने अनौपचारिक नारे हैं “हर इकाई को दूसरी इकाइयों के बारे में केवल सीमित ज्ञान होना चाहिए” और “अजनबियों से बात मत करो”।

## उत्पत्ति

[Law of Demeter](https://en.wikipedia.org/wiki/Law_of_Demeter) Northeastern University के Demeter Project से आता है, Karl Lieberherr के नेतृत्व में अनुकूली प्रोग्रामिंग पर एक शोध प्रयास। Ian Holland ने 1987 में यह नियम प्रस्तावित किया। परियोजना ने अपना नाम कृषि की यूनानी देवी और Zeus की बहन Demeter से लिया; समूह Zeus नामक एक हार्डवेयर विवरण भाषा के लिए उपकरण बना रहा था, और बाद में Demeter-शैली के विकास को सॉफ़्टवेयर बनाने के बजाय उगाने के रूप में वर्णित किया।

नियम पहली बार Lieberherr, Holland और Arthur Riel के OOPSLA 1988 पेपर “Object-Oriented Programming: An Objective Sense of Style” में छपा, जिसने इसे एक भाषा-स्वतंत्र शैली नियम के रूप में प्रस्तुत किया जिसे एक उपकरण यांत्रिक रूप से जाँच सकता है। 1989 के *IEEE Software* लेख ने तर्क का विस्तार किया और दिखाया कि नियम का उल्लंघन करने वाले कोड को उसका पालन करने वाले कोड में कैसे बदलें।

यह विचार Andrew Hunt और David Thomas की *The Pragmatic Programmer* (1999) के ज़रिए व्यापक दर्शकों तक पहुँचा, जिसने इसकी चर्चा अलगाव के शीर्षक के तहत की और श्रृंखलाबद्ध कॉल की “ट्रेन दुर्घटना” की छवि को लोकप्रिय बनाया, और Robert C. Martin की *Clean Code* (2008) के ज़रिए।

## व्याख्या

यह नियम [ढीली कपलिंग](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) प्राप्त करने का एक ठोस नियम है। जब कोड `order.customer.wallet.defaultCard.charge(amount)` लिखता है, तो वह पाँच चीज़ों पर निर्भर होता है: कि ऑर्डर के ग्राहक हैं, ग्राहकों के वॉलेट हैं, वॉलेट के डिफ़ॉल्ट कार्ड हैं, और कार्ड से शुल्क लिया जा सकता है। उनमें से हर एक किसी दूसरी क्लास का एक डिज़ाइन निर्णय है। अगर वॉलेट प्राथमिकता क्रम के साथ कई भुगतान तरीके सपोर्ट करने लगे, या ग्राहक के भुगतान विवरण एक अलग बिलिंग अकाउंट में चले जाएँ, तो श्रृंखला पर चलने वाले हर कॉलर को बदलना पड़ता है।

नियम का पालन करने का मतलब है कि कॉलर अपने तत्काल दोस्त से काम करने को कहता है: `order.chargeCustomer(amount)` या `customer.pay(amount)`। भुगतान कैसे भेजा जाता है इसका ज्ञान एक जगह रहता है। यह ऑब्जेक्ट ग्राफ़ के नेविगेशन पर लागू [सूचना छिपाना](../सूचना-छिपाना/) है: ग्राफ़ का आकार स्वयं छिपाने योग्य एक रहस्य है।

दो और विचार पास बैठते हैं। [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) कहता है कि ऑब्जेक्ट की स्टेट पूछकर उनके लिए निर्णय लेने के बजाय उन्हें बताओ कि क्या करना है; इसका पालन अपने आप नियम को संतुष्ट करने की प्रवृत्ति रखता है। और Fowler की *Refactoring* से [मैसेज चेन](../मैसेज-चेन/) कोड गंध वह है जैसा एक उल्लंघन व्यवहार में दिखता है, [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) मानक सुधार के रूप में।

नियम संरचना के ज्ञान के बारे में है, विराम चिह्नों के बारे में नहीं। बिंदु गिनना एक खराब प्रतिनिधि है। `text.trim().toLowerCase().split(",")` में तीन बिंदु हैं और भावना में कोई उल्लंघन नहीं: हर कॉल एक सुपरिचित, स्थिर टाइप की एक वैल्यू लौटाता है, और किसी दूसरे ऑब्जेक्ट की संरचना के बारे में कुछ नहीं रिसता। इसी तरह, `this` लौटाने वाला एक फ़्लुएंट बिल्डर बार-बार उसी दोस्त से बात कर रहा है। नियम जिसे लक्षित करता है वह दूसरे ऑब्जेक्ट के आंतरिक हिस्सों से होकर नेविगेशन है।

Robert C. Martin *Clean Code* में एक उपयोगी अंतर करते हैं: नियम ऑब्जेक्ट पर लागू होता है, जो डेटा को व्यवहार के पीछे छिपाते हैं, सादी डेटा संरचनाओं पर नहीं, जो डेटा उजागर करने के लिए मौजूद हैं। एक पार्स किए गए कॉन्फ़िगरेशन रिकॉर्ड से `config.database.host` पढ़ना ठीक है, क्योंकि रिकॉर्ड के पास बचाने को कोई व्यवहार नहीं है और उसकी संरचना उसका अनुबंध है।

## उदाहरण

एक सब्सक्रिप्शन बिलिंग जॉब मासिक प्लान नवीनीकृत करता है। यह रहा एक संस्करण जो ऑब्जेक्ट ग्राफ़ से होकर पहुँचता है:

```typescript
class Card {
  constructor(public readonly token: string, public readonly expiresAt: Date) {}
}

class Wallet {
  constructor(public readonly cards: Card[], public defaultCardIndex = 0) {}
}

class Customer {
  constructor(public readonly id: string, public readonly wallet: Wallet) {}
}

class Subscription {
  constructor(
    public readonly id: string,
    public readonly customer: Customer,
    public readonly priceCents: number,
  ) {}
}

interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

// The renewal job knows how wallets store cards, how defaults work, and how expiry is checked.
async function renew(subscription: Subscription, gateway: PaymentGateway, now: Date): Promise<boolean> {
  const wallet = subscription.customer.wallet;
  const card = wallet.cards[wallet.defaultCardIndex];
  if (!card || card.expiresAt <= now) return false;
  const result = await gateway.charge(card.token, subscription.priceCents, subscription.id);
  return result.ok;
}
```

नवीनीकरण फ़ंक्शन `Subscription`, `Customer`, `Wallet` और `Card` पर निर्भर है, साथ ही डिफ़ॉल्ट कार्ड के लिए इंडेक्सिंग परंपरा और समाप्ति के नियम पर। जब व्यवसाय “अगर डिफ़ॉल्ट समाप्त हो गया है तो अगले मान्य कार्ड पर लौटो” जोड़ता है, तो बदलाव हर उस फ़ंक्शन में आता है जो इस रास्ते पर चला: नवीनीकरण, एक बार की ख़रीद, और “अपना कार्ड अपडेट करें” अनुस्मारक ईमेल।

यह रहा वही व्यवहार जहाँ हर ऑब्जेक्ट केवल अपने दोस्तों से बात करता है:

```typescript
interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

type ChargeOutcome = "charged" | "declined" | "no-usable-card";

class Card {
  constructor(private readonly token: string, private readonly expiresAt: Date) {}

  isUsableOn(date: Date): boolean {
    return this.expiresAt > date;
  }

  async charge(gateway: PaymentGateway, amountCents: number, reference: string): Promise<boolean> {
    return (await gateway.charge(this.token, amountCents, reference)).ok;
  }
}

class Wallet {
  constructor(private readonly cards: readonly Card[]) {}

  // Policy lives here: cards are kept in priority order; try each usable one.
  async pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    const usable = this.cards.filter((card) => card.isUsableOn(now));
    if (usable.length === 0) return "no-usable-card";
    for (const card of usable) {
      if (await card.charge(gateway, amountCents, reference)) return "charged";
    }
    return "declined";
  }
}

class Customer {
  constructor(readonly id: string, private readonly wallet: Wallet) {}

  pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    return this.wallet.pay(gateway, amountCents, reference, now);
  }
}

class Subscription {
  constructor(
    readonly id: string,
    private readonly customer: Customer,
    private readonly priceCents: number,
  ) {}

  renew(gateway: PaymentGateway, now: Date): Promise<ChargeOutcome> {
    return this.customer.pay(gateway, this.priceCents, this.id, now);
  }
}

// Usage: the billing job talks only to the subscription.
const gateway: PaymentGateway = {
  async charge(token, amountCents, reference) {
    console.log(`charge ${token} ${amountCents} for ${reference}`);
    return { ok: !token.startsWith("tok_declined") };
  },
};

const subscription = new Subscription(
  "sub_123",
  new Customer("cus_42", new Wallet([
    new Card("tok_declined_visa", new Date("2027-05-01")),
    new Card("tok_mastercard", new Date("2028-01-01")),
  ])),
  12_00,
);

const outcome = await subscription.renew(gateway, new Date("2026-12-11"));
console.log(outcome); // "charged", via the second card
```

हर मेथड केवल अपने फ़ील्ड और पैरामीटर को कॉल करता है। फ़ॉलबैक नियम `Wallet` में रहता है, जहाँ कार्ड हैं, और बिलिंग जॉब नहीं जानता कि वॉलेट या कार्ड मौजूद हैं। ध्यान दें कि `Customer.pay` एक शुद्ध आगे भेजने वाला मेथड है; वह नियम की क़ीमत है, और एक बाद का खंड चर्चा करता है कि वह कब बहुत ऊँची हो जाती है।

## कब उपयोग करें

- जब कॉलर अपना काम करने के लिए दूसरे ऑब्जेक्ट के आंतरिक हिस्सों में दो या अधिक स्तर तक नेविगेट करते हैं।
- जब एक क्लास की आंतरिक संरचना में बदलाव नियमित रूप से असंबंधित कॉलर में बदलावों को मजबूर करता है।
- जब कॉल की वही श्रृंखला कई जगहों पर दिखती है, जो पहले ऑब्जेक्ट पर छूटे व्यवहार का संकेत देती है।
- समृद्ध व्यवहार वाले डोमेन मॉडल में, जहाँ ऑब्जेक्ट को अपने नियमों का मालिक होना चाहिए।
- मॉड्यूल और सर्विस सीमाओं पर, जहाँ कॉलर को एक प्रकाशित इंटरफ़ेस पर निर्भर होना चाहिए, आंतरिक संरचना पर नहीं।
- जब टेस्ट को परीक्षण की जा रही चीज़ तक पहुँचने के लिए गहरे मॉक सेटअप (एक मॉक जो एक मॉक लौटाता है जो एक मॉक लौटाता है) चाहिए।

## कब उपयोग न करें

- सादी डेटा संरचनाओं, रिकॉर्ड और डेटा ट्रांसफ़र ऑब्जेक्ट के लिए जिनकी संरचना उनका प्रकाशित अनुबंध है।
- फ़्लुएंट इंटरफ़ेस और बिल्डर के लिए जो वही ऑब्जेक्ट या एक सुपरिभाषित अगला चरण लौटाते हैं।
- स्ट्रिंग, ऐरे, तारीख़ और प्रॉमिस जैसे स्टैंडर्ड, स्थिर टाइप की वैल्यू पर रूपांतरण के लिए।
- फ़ंक्शनल पाइपलाइन के लिए जहाँ हर चरण आंतरिक स्टेट उजागर करने के बजाय एक नई वैल्यू लौटाता है।
- जब नियम का पालन एक क्लास पर दर्जनों शुद्ध आगे भेजने वाले मेथड थोपेगा जो फिर एक [मिडिल मैन](../मिडिल-मैन/) बन जाती है।
- फेंकने योग्य स्क्रिप्ट और क्वेरी में जहाँ ऑब्जेक्ट ग्राफ़ स्थिर है और कोई कोड बनाए नहीं रखेगा।

## सिद्धांत को लागू करना

- **श्रृंखला खोजें।** एक कॉल के परिणाम पर एक कॉल के परिणाम पर एक कॉल, जहाँ मध्यवर्ती परिणाम डोमेन ऑब्जेक्ट हैं, संकेत है।
- **पूछें कि कॉलर क्या चाहता है।** एक श्रृंखला आमतौर पर एक ऐसे प्रश्न की गणना करती है जिसका उत्तर पहला ऑब्जेक्ट दे सकता था। उसे उस नाम का एक मेथड दें: कार्ड तक चलने के बजाय `subscription.renew()`।
- **व्यवहार को डेटा की ओर ले जाएँ।** अगर एक फ़ंक्शन एक दूर के ऑब्जेक्ट से कई फ़ील्ड पढ़ता है, तो लॉजिक शायद उस ऑब्जेक्ट पर होना चाहिए। यह [फ़ीचर एनवी](../फ़ीचर-एनवी/) का भी इलाज है।
- **Hide Delegate का संयम से उपयोग करें।** Fowler की [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) रीफ़ैक्टरिंग सर्वर पर एक मेथड जोड़ती है जो उसके डेलिगेट को आगे भेजता है। इसे वहाँ लागू करें जहाँ क्लाइंट की ज़रूरत असली और स्थिर हो।
- **जो ज़रूरी है वह पास करें।** एक `Order` पास करने के बजाय ताकि एक फ़ंक्शन `order.customer.address.postalCode` खोद निकाले, पोस्टल कोड पास करें। संकीर्ण पैरामीटर घटाते हैं कि फ़ंक्शन क्या जानता है।
- **अपने टेस्ट डबल पर नज़र रखें।** अगर एक यूनिट टेस्ट को नेस्टेड मॉक चाहिए, तो प्रोडक्शन कोड शायद नियम का उल्लंघन करता है।

## गलत उपयोग और सीमाएँ

सबसे दिखाई देने वाला गलत उपयोग बिंदु गिनना है। `a.b().c()` पर यांत्रिक रूप से प्रतिबंध लगाना बिल्कुल अच्छे कोड (स्ट्रिंग संचालन, कलेक्शन पाइपलाइन, बिल्डर) को अवैध करता है और हर चरण को एक अस्थायी वेरिएबल में असाइन करने जैसे मूर्खतापूर्ण उपायों को आमंत्रित करता है, जो कपलिंग रखता है और श्रृंखला छिपाता है।

विपरीत विफलता हर चीज़ को लपेटना है। अगर एक ग्राहक के बारे में हर प्रश्न `Order` पर एक मेथड बन जाता है, तो `Order` आगे भेजने वाले मेथड की एक बड़ी सतह उगाता है और हर बार `Customer` के एक फ़ीचर पाने पर बदलता है। Fowler की *Refactoring* इसे [मिडिल मैन](../मिडिल-मैन/) गंध मानती है, Remove Middle Man इलाज के रूप में। कोई नियम संतुलन तय नहीं करता; इससे परखें कि कौन-सा पक्ष अधिक बार बदलता है और किन कॉलर को ज्ञान चाहिए।

नियम कुछ आर्किटेक्चरल शैलियों के साथ भी खराब तरह से मेल खाता है। एक पढ़ने-भारी रिपोर्टिंग परत में, एक क्वेरी परिणाम ग्राफ़ में नेविगेट करना पूरा उद्देश्य है, और उसे व्यवहार-समृद्ध ऑब्जेक्ट में बदलने से कुछ नहीं मिलता। और एक सर्विस-आधारित सिस्टम में, नियम की भावना मेथड कॉल के बारे में नियमों के बजाय “दूसरी सर्विस के आंतरिक डेटा मॉडल पर निर्भर मत हो” के रूप में बेहतर व्यक्त होती है।

अंत में, नियम केवल संरचनात्मक कपलिंग को संबोधित करता है। आप इसका पूरी तरह पालन कर सकते हैं और फिर भी कसकर जुड़ा कोड रख सकते हैं, उदाहरण के लिए साझा परिवर्तनशील स्टेट या समय क्रम मान्यताओं के ज़रिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कॉलर कम क्लासों और कम आंतरिक संरचना पर निर्भर हैं | आगे भेजने वाले मेथड जोड़ता है, जो इंटरफ़ेस को फुला सकते हैं |
| आंतरिक पुनर्गठन मालिक क्लास तक स्थानीय रहता है | श्रृंखला में पहले ऑब्जेक्ट पर असंबंधित ज़िम्मेदारियाँ धकेल सकता है |
| व्यवहार को उस डेटा के साथ रहने के लिए प्रोत्साहित करता है जिसका वह उपयोग करता है | बिंदु गिनने वाली व्याख्याएँ हानिरहित कोड पर प्रतिबंध लगाती हैं |
| टेस्ट सरल बनाता है: कम नेस्टेड मॉक और सेटअप | डेटा संरचनाओं और क्वेरी परिणामों के लिए कम स्वाभाविक |
| ऑब्जेक्ट ग्राफ़ को बदलना और रीफ़ैक्टर करना आसान बनाता है | रैपर मेथड धुँधला कर सकते हैं कि काम वास्तव में कहाँ होता है |

केंद्रीय तनाव कॉलर ज्ञान और सर्वर सतह क्षेत्र के बीच है। हर श्रृंखला जिसे आप हटाते हैं, ज्ञान को कई कॉलर से एक क्लास में ले जाती है, जो तब तक अच्छा है जब तक वह क्लास एक स्विचबोर्ड न बन जाए जो हर रिक्वेस्ट आगे भेजे। नियम वहाँ लागू करें जहाँ आंतरिक संरचना के बदलने की संभावना हो और जहाँ कई कॉलर एक ही ज़रूरत साझा करें; जहाँ संरचना स्थिर हो और केवल एक कॉलर को परवाह हो वहाँ एक छोटी, केवल-पढ़ने वाली श्रृंखला सहन करें।

## संबंधित पैटर्न

- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): ऑब्जेक्ट की स्टेट से पूछताछ करने के बजाय उन्हें बताओ कि क्या करना है; इसका पालन आमतौर पर नियम को संतुष्ट करता है।
- [सूचना छिपाना](../सूचना-छिपाना/): व्यापक सिद्धांत; LoD छिपाता है कि एक ऑब्जेक्ट ग्राफ़ कैसे जुड़ा है।
- [मैसेज चेन](../मैसेज-चेन/): वह कोड गंध जो एक उल्लंघन का संकेत देती है।
- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): वह रीफ़ैक्टरिंग जो एक आगे भेजने वाला मेथड जोड़कर एक श्रृंखला हटाती है।
- [मिडिल मैन](../मिडिल-मैन/): विपरीत गंध, जब आगे भेजना अति हो जाए।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): एक मेथड जो दूसरे ऑब्जेक्ट के डेटा में अधिक रुचि रखता है, अक्सर एक श्रृंखला के अंत में मिलता है।
- [लो कपलिंग](../लो-कपलिंग/): वह GRASP सिद्धांत जिसे LoD मेथड कॉल के लिए ठोस बनाता है।
- [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/): एक जानबूझकर डिज़ाइन जहाँ श्रृंखलाबद्ध कॉल नियम का उल्लंघन नहीं करते।

## संदर्भ और आगे पढ़ने के लिए

- Karl J. Lieberherr, Ian M. Holland और Arthur J. Riel, “Object-Oriented Programming: An Objective Sense of Style”, *OOPSLA '88 Proceedings*, ACM, 1988, पृष्ठ 323–334। <https://doi.org/10.1145/62083.62113>
- Karl J. Lieberherr और Ian M. Holland, “Assuring Good Style for Object-Oriented Programs”, *IEEE Software* 6(5), 1989, पृष्ठ 38–48। <https://doi.org/10.1109/52.35588>
- Karl J. Lieberherr, *Adaptive Object-Oriented Software: The Demeter Method with Propagation Patterns*, PWS Publishing, 1996।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, 20th Anniversary Edition, Addison-Wesley, 2019। <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 6, “Objects and Data Structures”।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Message Chains, Middle Man, Hide Delegate और Remove Middle Man को कवर करती है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “TellDontAsk”, martinfowler.com, 2013। <https://martinfowler.com/bliki/TellDontAsk.html>
- David Bock, “The Paperboy, The Wallet, and The Law of Demeter”, नियम पर एक व्यापक रूप से प्रसारित शिक्षण पेपर।
- Wikipedia, “Law of Demeter”। <https://en.wikipedia.org/wiki/Law_of_Demeter>
