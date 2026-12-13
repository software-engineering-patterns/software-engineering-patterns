---
title: स्टेटमेंट खिसकाएँ
slug: स्टेटमेंट-खिसकाएँ
category: refactorings
kind: refactoring
summary: एक कथन या कथनों के एक समूह को एक function के भीतर ऊपर या नीचे ले जाएँ ताकि जो कोड एक साथ काम करता है वह एक साथ बैठे।
aliases:
  - कथन खिसकाएँ
  - दोहराए कंडीशनल टुकड़ों को समेकित करें
  - Slide Statements
  - Consolidate Duplicate Conditional Fragments
tags:
  - refactoring
  - readability
  - functions
  - cohesion
related:
  - फ़ंक्शन-निकालें
  - लूप-विभाजित-करें
  - स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ
  - स्टेटमेंट-को-कॉलर-में-ले-जाएँ
  - चरण-को-विभाजित-करें
  - वेरिएबल-निकालें
  - लंबा-फ़ंक्शन
  - परिवर्तनशील-डेटा
---
# स्टेटमेंट खिसकाएँ

## सारांश

Slide Statements एक कथन, या कथनों के एक छोटे सन्निहित समूह, को उसी function में एक अलग स्थिति पर ले जाता है बिना यह बदले कि function क्या करता है। लक्ष्य उस कोड को एक-दूसरे के बगल में रखना है जो एक साथ काम करता है: एक variable जो इसके पहले उपयोग के ठीक पहले घोषित है, एक गणना के कदम एक block में, एक action के side effects एक स्थान पर। यह एक छोटी [refactoring](https://en.wikipedia.org/wiki/Code_refactoring) है, और यह तैयारी का कदम है जो कई बड़ी को संभव बनाता है, सबसे अधिक [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) को।

## प्रेरणा

कोड पढ़ना आसान है जब संबंधित चीज़ें एक-दूसरे के पास हों। अगर पाँच पंक्तियाँ एक ही data संरचना को छूती हैं और वे असंबंधित काम की चालीस पंक्तियों में फैली हैं, तो पाठक को एक विचार देखने के लिए सभी चालीस को दिमाग़ में रखना पड़ता है। पाँच पंक्तियों को एक साथ slide करें और विचार दृश्य हो जाता है, अक्सर इसके चारों ओर एक ख़ाली पंक्ति के साथ, जो एक मज़बूत संकेत है कि यह एक नाम चाहता है।

सबसे सामान्य मामला घोषणाएँ हैं। कई codebases, विशेष रूप से C या Pascal पर प्रशिक्षित लोगों द्वारा लिखे पुराने, हर variable को function के शीर्ष पर घोषित करते हैं। जब तक आप उस पंक्ति तक पहुँचते हैं जो `discount` का उपयोग करती है, आप भूल चुके होते हैं कि यह कहाँ से आया और क्या बीच में किसी चीज़ ने इसे बदला। एक variable को इसके पहले उपयोग के ठीक पहले घोषित करना इसकी live range को छोटा करता है, कोड का वह हिस्सा जहाँ एक पाठक को इसके मान को track करना पड़ता है। Steve McConnell *Code Complete* में वही तर्क देते हैं: एक variable के संदर्भों के बीच का span छोटा रखें, और इसका live time छोटा रखें।

दूसरा मामला extraction के लिए काम का समूहन है। आप “order की कीमत लगाएँ” को अपने function में खींचना चाहते हैं, लेकिन pricing पंक्तियाँ एक inventory call और एक log कथन के साथ आपस में गुँथी हैं। आप एक ऐसा टुकड़ा नहीं निकाल सकते जो सन्निहित नहीं है। पहले pricing पंक्तियों को एक साथ slide करें, फिर उन्हें निकालें। Martin Fowler की *Refactoring* का दूसरा संस्करण Slide Statements को अपने “Moving Features” अध्याय में [स्टेटमेंट को फ़ंक्शन में ले जाएँ](../स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ/) और [स्टेटमेंट को कॉलर में ले जाएँ](../स्टेटमेंट-को-कॉलर-में-ले-जाएँ/) के साथ रखता है, और वे refactorings भी इस पर निर्भर करती हैं: आप एक कथन को callee में या उससे बाहर ले जाने से पहले उसे एक call के बगल में slide करते हैं।

तीसरा मामला एक conditional के किनारों पर दोहराव है। अगर एक `if` की दोनों branches एक ही कथन के साथ समाप्त होती हैं, तो आप इसे branches से बाहर conditional के ठीक बाद slide कर सकते हैं, और दोहराव ग़ायब हो जाता है। *Refactoring* के पहले संस्करण में इसके लिए एक अलग प्रविष्टि थी, Consolidate Duplicate Conditional Fragments। दूसरा संस्करण इसे Slide Statements में मोड़ता है, यही कारण है कि वह नाम यहाँ एक उपनाम के रूप में दिखता है।

Kent Beck की *Tidy First?* इसी चाल का वर्णन अपनी कई tidyings के अंतर्गत करती है, जिनमें “Reading Order”, “Cohesion Order”, और “Move Declaration and Initialization Together” शामिल हैं। शब्दावली भिन्न है, उद्देश्य वही है: कोड को पुनर्व्यवस्थित करें ताकि एक पाठक इसे उस क्रम में देखे जो इसे समझना सबसे आसान बनाता है।

## प्रक्रिया

sliding का एकमात्र कठिन भाग यह जानना है कि क्या आपको अनुमति है। एक कथन को ले जाना मूल्यांकन का क्रम बदलता है, और क्रम तब मायने रखता है जब एक कथन [data dependencies](https://en.wikipedia.org/wiki/Data_dependency) या [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) के ज़रिए दूसरे पर निर्भर करता है।

1. **टुकड़ा और इसकी लक्ष्य स्थिति चुनें।** तय करें कि कौन से कथन जाते हैं और वे कहाँ जाते हैं। आमतौर पर लक्ष्य “पहले उपयोग के ठीक पहले” या “उन अन्य पंक्तियों के बगल में जो वही काम करती हैं” होता है।
2. **हर उस कथन की हस्तक्षेप के लिए जाँच करें जिसके पार आप slide करेंगे।** हार मान लें, या एक छोटी दूरी slide करें, अगर इनमें से कोई भी लागू होता है:
   - टुकड़ा एक variable का संदर्भ देता है जो इसकी पुरानी और नई स्थिति के बीच घोषित या assign होता है, और आप इसे उस बिंदु से पहले ले जा रहे हैं।
   - दोनों स्थितियों के बीच एक कथन एक variable पढ़ता है जिसे टुकड़ा घोषित या assign करता है, और आप टुकड़े को उसके बाद ले जा रहे हैं।
   - दोनों स्थितियों के बीच एक कथन कुछ ऐसा संशोधित करता है जिसे टुकड़ा पढ़ता है, जैसे एक साझा object की एक property।
   - टुकड़ा कुछ ऐसा संशोधित करता है जिसे बीच का एक कथन पढ़ता है।
   - टुकड़े और बीच के एक कथन दोनों के बाहरी रूप से दृश्य side effects हैं (network calls, database writes, log या audit प्रविष्टियाँ, metrics), और उनका सापेक्ष क्रम function के बाहर किसी के लिए मायने रखता है।
3. **टुकड़े को काटें और इसे लक्ष्य पर paste करें।** आपके editor के “move line up” और “move line down” commands इसे तेज़ बनाते हैं और हर कदम को छोटा रखते हैं।
4. **परीक्षण चलाएँ।** अगर कुछ भी विफल होता है, तो पूर्ववत करें और छोटे कदमों में slide करें जब तक आप हस्तक्षेप करने वाला कथन न पा लें।

हस्तक्षेप जाँच आसान है जब कोड [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) का पालन करता है: एक function जो केवल एक मान की गणना करता और return करता है लगभग किसी भी चीज़ के पार slide कर सकता है, क्योंकि यह न तो state बदलता है न ही छिपी state पर निर्भर करता है। यह कठिन है जब functions अपने arguments या साझा objects को mutate करते हैं, क्योंकि आपको यह जानने के लिए callee पढ़ना पड़ता है कि क्या बदलता है। वह कठिनाई [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) की लागतों में से एक है, और TypeScript के `readonly` modifiers और `const` घोषणाएँ यहाँ आपकी मदद करती हैं compiler को यह साबित करने देकर कि एक मान दो बिंदुओं के बीच नहीं बदल सकता।

async कोड एक अतिरिक्त नज़र का हक़दार है। हर `await` एक बिंदु है जहाँ अन्य काम चल सकता है, इसलिए एक कथन को एक `await` के पार slide करना बदल सकता है कि यह कौन सी state देखता है अगर वह state function के बाहर साझा है।

## उदाहरण

यहाँ एक online store से एक order placement function है। यह काम करता है, लेकिन घोषणाएँ शीर्ष पर इकट्ठी हैं, inventory reservation इसकी ज़रूरत से बहुत पहले होता है, और pricing गणना असंबंधित काम से विभाजित है।

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Customer {
  id: string;
  region: string;
  loyaltyTier: "standard" | "gold";
  paymentMethodId: string;
}

interface Deps {
  ids: { next(): string };
  pricing: { forRegion(region: string): Promise<{ taxRate: number }> };
  inventory: {
    reserve(orderId: string, lines: readonly CartLine[]): Promise<{ id: string }>;
    release(reservationId: string): Promise<void>;
  };
  payments: {
    charge(
      methodId: string,
      amountCents: number,
      reference: string,
    ): Promise<{ ok: true; id: string } | { ok: false; reason: string }>;
  };
  audit: { record(event: string, data: Record<string, unknown>): void };
}

class PaymentDeclinedError extends Error {
  constructor(readonly orderId: string, readonly reason: string) {
    super(`Payment declined for order ${orderId}: ${reason}`);
  }
}

export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();
  const pricing = await deps.pricing.forRegion(customer.region);
  let discountCents = 0;
  const reservation = await deps.inventory.reserve(orderId, cart);

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  deps.audit.record("order.priced", { orderId, subtotalCents });
  if (customer.loyaltyTier === "gold") {
    discountCents = Math.round(subtotalCents * 0.05);
  }
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;

  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

आप pricing को अपने function में निकालना चाहते हैं, लेकिन pricing पंक्तियाँ सन्निहित नहीं हैं। छोटे कदमों में slide करें, हर एक के बाद परीक्षण चलाते हुए।

**चरण 1: discount घोषणा को इसके पहले उपयोग तक नीचे slide करें।** इसकी पुरानी और नई स्थिति के बीच, कुछ भी `discountCents` को नहीं पढ़ता या लिखता, इसलिए चाल सुरक्षित है। एक बार घोषणा `if` के ठीक ऊपर बैठती है, आप देख सकते हैं कि variable हर path पर ठीक एक बार assign होता है, इसलिए यह एक conditional expression के साथ एक `const` बन सकता है। वह अंतिम बदलाव एक छोटा अनुवर्ती है, slide का स्वयं भाग नहीं।

**चरण 2: tax rate lookup को tax गणना के ठीक ऊपर तक नीचे slide करें।** `pricing` केवल एक स्थान पर पढ़ा जाता है। lookup एक query है जिसमें caller के लिए मायने रखने वाले कोई side effects नहीं हैं, इसलिए इसे reservation और subtotal के पार ले जाना सुरक्षित है।

**चरण 3: audit record को pricing block के नीचे slide करें।** यह `orderId` और `subtotalCents` पढ़ता है, जो दोनों पहले से assign हैं। जिन कथनों के पार यह slide करता है वे केवल स्थानीय मानों की गणना करते हैं, इसलिए वे जो पढ़ते हैं उसमें कुछ नहीं बदलता।

**चरण 4: reservation को charge के ठीक पहले तक नीचे slide करें।** यह सोचने वाला कदम है। reservation एक दृश्य प्रभाव वाली एक remote call है: stock warehouse सिस्टम में रोका जाता है। इसे बाद में slide करने का मतलब है कि audit प्रविष्टि अब stock reserve होने के बाद के बजाय पहले लिखी जाती है। इस function में कुछ भी failure branch तक `reservation` को नहीं पढ़ता, इसलिए data dependencies ठीक हैं। दो side effects का क्रम प्रश्न है। यहाँ audit log का उपयोग pricing विश्लेषण के लिए होता है और कोई भी reservations के सापेक्ष इसके क्रम पर निर्भर नहीं करता, इसलिए slide स्वीकार्य है, और इसका एक सुखद अतिरिक्त लाभ है: stock अब कम समय के लिए रोका जाता है। एक ऐसी टीम पर जहाँ audit trail सटीक operation क्रम का एक compliance record है, आप reservation को वहीं छोड़ देंगे जहाँ यह था।

slides के बाद, function तीन स्पष्ट अनुच्छेदों में पढ़ता है:

```typescript
export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const pricing = await deps.pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;
  deps.audit.record("order.priced", { orderId, subtotalCents });

  const reservation = await deps.inventory.reserve(orderId, cart);
  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

pricing अनुच्छेद अब सन्निहित है और इसका एक अकेला output है, `totalCents`, इसलिए [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) सीधा है:

```typescript
async function priceCart(
  cart: readonly CartLine[],
  customer: Customer,
  pricing: Deps["pricing"],
): Promise<{ subtotalCents: number; totalCents: number }> {
  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const { taxRate } = await pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * taxRate);
  return { subtotalCents, totalCents: subtotalCents - discountCents + taxCents };
}

// Usage inside placeOrder:
const { subtotalCents, totalCents } = await priceCart(cart, customer, deps.pricing);
deps.audit.record("order.priced", { orderId, subtotalCents });
```

व्यक्तिगत चालों में से कोई भी चतुर नहीं थी। साथ मिलकर उन्होंने एक function को, जिसे आपको पंक्ति दर पंक्ति trace करना पड़ता था, एक ऐसे में बदल दिया जो “इसकी कीमत लगाएँ, इसे reserve करें, इसे charge करें” के रूप में पढ़ता है, और उन्होंने रास्ते में एक परिवर्तनशील variable हटा दिया।

## कब उपयोग करें

- **जब एक वेरिएबल वहाँ से दूर घोषित है जहाँ इसका पहली बार उपयोग होता है।** घोषणा को नीचे खिसकाएँ ताकि पाठक इससे उस क्षण मिले जब यह मायने रखता है, और ताकि टूल और समीक्षक देख सकें कि यह केवल एक बार असाइन होता है।
- **जब आप एक फ़ंक्शन निकालना चाहते हैं लेकिन टुकड़ा सन्निहित नहीं है।** संबंधित पंक्तियों को एक साथ खिसकाएँ, फिर निकालें।
- **जब एक कंडीशनल की दोनों शाखाएँ एक ही कथन से शुरू या समाप्त होती हैं।** साझा कथन को शाखाओं से बाहर खिसकाएँ और दोहराव हटाएँ।
- **जब एक फ़ंक्शन के अनुच्छेद आपस में गुँथे हैं।** पंक्तियों को उनके काम के अनुसार समूहित करना अक्सर एक [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) को पठनीय बनाने के लिए पर्याप्त है, और यह आपको दिखाता है कि फ़ंक्शन सीमाएँ कहाँ होनी चाहिए।
- **मूव स्टेटमेंट्स इनटू फ़ंक्शन या मूव स्टेटमेंट्स टू कॉलर्स से पहले।** पहले कथन को कॉल के बगल में खिसकाएँ ताकि चाल एक सरल काटना और चिपकाना हो।
- **जब एक संसाधन अपनी ज़रूरत से बहुत पहले प्राप्त किया जाता है।** प्राप्ति को इसके उपयोग के पास खिसकाना, जैसा ऊपर रिज़र्वेशन के साथ, इसे रोके रखने का समय छोटा करता है।

## कब उपयोग न करें

- **जब बीच के एक कथन का एक side effect है जिसका क्रम मायने रखता है।** दो writes, दो remote calls, या एक write और एक log प्रविष्टि का पुनः क्रमण एक वास्तविक व्यवहार बदलाव हो सकता है भले ही कोई variable उन्हें न जोड़े। अगर आप ख़ुद को आश्वस्त नहीं कर सकते कि function के बाहर कोई क्रम की परवाह नहीं करता, तो इसे छोड़ दें।
- **जब आप नहीं बता सकते कि एक call किया गया function क्या mutate करता है।** अगर बीच की एक call एक साझा object लेती है और इसे बदल सकती है, तो उस object के एक read को call के पार slide करना एक जुआ है। पहले callee के प्रभावों को दृश्य बनाएँ, या [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/) का उपयोग करें।
- **जब क्रम प्रदर्शन या शुद्धता के लिए जानबूझकर है।** एक धीमा request जल्दी शुरू करना ताकि यह स्थानीय काम के समानांतर चले, या deadlock से बचने के लिए एक निश्चित क्रम में locks प्राप्त करना, कोड के वहाँ बैठने के अच्छे कारण हैं जहाँ यह है। एक छोटी टिप्पणी छोड़ें ताकि अगला व्यक्ति इसे slide न करे।
- **जब आप एक `await` के पार slide कर रहे हैं जो अन्य कोड को साझा state छूने देता है।** कथन दूसरी तरफ़ अलग मान देख सकता है। इसे वहीं रखें जहाँ यह है जब तक state स्थानीय न हो।
- **जब कोई परीक्षण नहीं हैं और कोड mutation से भरा है।** हस्तक्षेप जाँच यह जानने पर निर्भर करती है कि हर कथन क्या पढ़ता और लिखता है। परीक्षणों के बिना और भारी साझा परिवर्तनशील state के साथ, जोखिम पठनीयता लाभ से अधिक है। पहले characterization tests जोड़ें।
- **जब slide केवल उस कोड में सौंदर्यात्मक है जिसे कोई नहीं बदल रहा।** एक स्थिर module में पंक्तियों का पुनः क्रमण किसी की मदद किए बिना version control इतिहास में churn बनाता है। एक बदलाव के भाग के रूप में slide करें जो आप पहले से कर रहे हैं।

## उलटी रीफ़ैक्टरिंग

Slide Statements अपना ही उलटा है। अगर एक slide ने चीज़ों को बदतर बनाया, तो टुकड़े को वापस slide करें। वही हस्तक्षेप नियम दोनों दिशाओं में लागू होते हैं।

## संबंधित पैटर्न

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): वह refactoring जिसके लिए Slide Statements सबसे अधिक बार तैयारी करता है, एक टुकड़े को सन्निहित बनाकर।
- [लूप विभाजित करें](../लूप-विभाजित-करें/): एक loop को विभाजित करने के बाद, आप आमतौर पर हर नए loop को उस कोड के बगल में slide करते हैं जो इसके परिणाम का उपयोग करता है।
- [स्टेटमेंट को फ़ंक्शन में ले जाएँ](../स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ/): एक कथन को एक call के बगल में slide करें, फिर इसे callee में ले जाएँ।
- [स्टेटमेंट को कॉलर में ले जाएँ](../स्टेटमेंट-को-कॉलर-में-ले-जाएँ/): उलटी दिशा, body के किनारे पर slide करने के बाद एक कथन को एक function से बाहर ले जाना।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): एक बड़ा पुनर्गठन जिसकी ओर sliding और extracting बढ़ते हैं, गणना को प्रभावों से अलग करते हुए।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): एक बार संबंधित पंक्तियाँ एक साथ बैठती हैं, मध्यवर्ती मानों का नामकरण आसान हो जाता है।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): वह smell जिसे sliding नामित अनुच्छेदों में तोड़ने में मदद करता है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह smell जो sliding को जोखिम भरा बनाती है, क्योंकि छिपे writes छिपी निर्भरताएँ बनाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 8, “Moving Features”, Slide Statements और इसकी प्रक्रिया का वर्णन करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Slide Statements”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/slideStatements.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। Consolidate Duplicate Conditional Fragments शामिल है, जिसे दूसरा संस्करण Slide Statements में समाहित करता है।
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023। “Reading Order”, “Cohesion Order”, और “Move Declaration and Initialization Together” tidyings एक अलग कोण से वही चाल हैं।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 10, “General Issues in Using Variables”, variable spans और live times को छोटा रखने के पक्ष में तर्क देता है।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। कोड को परीक्षण के अंतर्गत लाने की तकनीकें ताकि पुनः क्रमण सुरक्षित हो।
- Wikipedia, “Data dependency”। <https://en.wikipedia.org/wiki/Data_dependency>
- Wikipedia, “Code refactoring”। <https://en.wikipedia.org/wiki/Code_refactoring>
