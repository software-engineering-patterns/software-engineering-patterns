---
title: लंबे समय तक चलने वाली फ़ीचर ब्रांच
slug: लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच
category: anti-patterns
kind: anti-pattern
summary: एक branch जो हफ़्तों या महीनों तक mainline से अलग रहती है, इसलिए एकीकरण अंत में एक बड़े, जोखिम भरे merge तक टाला जाता है।
aliases:
  - लंबी अवधि की फ़ीचर ब्रांच
  - मर्ज नरक
  - एकीकरण नरक
  - बिग बैंग मर्ज
  - Long-Lived Feature Branch
  - Merge Hell
  - Integration Hell
  - Big Bang Merge
tags:
  - version-control
  - continuous-integration
  - delivery
  - collaboration
related:
  - ट्रंक-आधारित-डेवलपमेंट
  - फ़ीचर-टॉगल
  - कंटीन्यूअस-इंटीग्रेशन
  - ब्रांच-बाय-एब्स्ट्रैक्शन
  - कोड-रिव्यू
  - डार्क-लॉन्च
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - डिप्लॉयमेंट-पाइपलाइन
---
# लंबे समय तक चलने वाली फ़ीचर ब्रांच

## सारांश

एक long-lived feature branch एक [branch](https://en.wikipedia.org/wiki/Branching_(version_control)) है जो एक feature, या एक पूरे project, को हफ़्तों या महीनों तक mainline से अलग रखती है। इस पर काम उत्पादक लगता है क्योंकि कुछ और हस्तक्षेप नहीं करता, लेकिन mainline चलती रहती है। जब branch अंततः merge होती है, टीम एक बड़े, conflict-भरे एकीकरण का सामना करती है जिसका किसी ने परीक्षण नहीं किया, उस बिंदु पर जहाँ समय-सीमा सबसे निकट है। समस्या branching स्वयं नहीं है; यह एकीकरणों के बीच समय की लंबाई है।

## अन्य नाम

मर्ज नरक (merge hell), एकीकरण नरक (integration hell), बिग बैंग मर्ज (big bang merge)। टीमें “नरक की branch” या “epic branch” भी कहती हैं। विपरीत अभ्यास [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/) है, जहाँ branches घंटों या एक-दो दिन रहती हैं।

## लक्षण

- **sprints में मापी branches।** एक epic या एक तिमाही के नाम पर एक branch (`feature/new-checkout`, `q3-platform`) हफ़्तों से खुली है।
- **हज़ारों बदली पंक्तियों वाले pull requests।** समीक्षाएँ सरसरी नज़र से देखी जाती हैं और “LGTM” के साथ स्वीकृत होती हैं क्योंकि कोई बदलाव को अपने दिमाग़ में नहीं रख सकता।
- **merge दिन।** टीम केवल merge करने के लिए समय निर्धारित करती है, कभी-कभी कई दिन। developers rebasing से डरते हैं।
- **“मेरी branch पर काम करता है।”** परीक्षण branch पर पास होते हैं और merge के बाद विफल होते हैं, क्योंकि mainline ने वह कोड बदल दिया जिस पर branch निर्भर है।
- **refactoring डर।** लोग साझा कोड का नाम बदलने या पुनर्गठन से बचते हैं क्योंकि यह उसके लिए conflicts पैदा करेगा जिसकी लंबी branch खुली है।
- **branches के बीच सुधारों का cherry-picking।** एक bug सुधार main पर पहुँचता है और हाथ से feature branch पर कॉपी होता है, या इसका उलटा, और प्रतियाँ बहती हैं।
- **release branch की प्रतीक्षा करती है।** अन्य समाप्त काम ship नहीं हो सकता क्योंकि release एक branch से जुड़ा है जो तैयार नहीं।

## कारण

- **features बहुत बड़ी हैं।** काम को छोटे, merge योग्य चरणों की एक श्रृंखला के बजाय एक बड़े deliverable के रूप में योजनाबद्ध किया जाता है।
- **अधूरे कोड की main पर अनुमति नहीं।** [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) या [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) के बिना, अधूरे काम को छिपाने का एकमात्र तरीका इसे mainline से दूर रखना है।
- **समीक्षा और स्वीकृति बाधाएँ।** जब एक बदलाव merge करवाने में दिनों की प्रतीक्षा लगती है, developers प्रतीक्षाओं की संख्या कम करने के लिए काम को batch करते हैं, जो हर समीक्षा को और बड़ा और धीमा बनाता है।
- **धीमे या अविश्वसनीय builds।** अगर [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) घंटों लेती है या बेतरतीब विफल होती है, लोग अक्सर एकीकृत करने से बचते हैं।
- **ग़लत लागू branching models।** लंबे release चक्रों के लिए डिज़ाइन किए workflows, लंबे समय तक रहने वाली develop और feature branches के साथ, उन टीमों द्वारा अपनाए जाते हैं जो दैनिक deploy करती हैं।
- **अलगाव की इच्छा।** developers दूसरों के बदलावों द्वारा अपना कोड तोड़े बिना काम करने के लिए एक शांत जगह चाहते हैं। अलगाव अल्पावधि में सुरक्षित लगता है और दर्द को अंत तक ले जाता है।

## परिणाम

- **merge लागत branch आयु से तेज़ बढ़ती है।** branching patterns का Martin Fowler का विश्लेषण इंगित करता है कि एकीकृत करने का प्रयास हर तरफ़ के बदलावों के आकार के साथ असमान रूप से बढ़ता है, क्योंकि बदलावों के बीच संभावित अंतःक्रियाओं की संख्या भी बढ़ती है।
- **शब्दार्थ conflicts फिसल जाते हैं।** सबसे बुरे conflicts वे नहीं जिन्हें version control चिह्नित करता है। अगर main एक अवधारणा का नाम बदलता है या एक function का अर्थ बदलता है जबकि branch पुराने अर्थ के नए callers जोड़ती है, तो merge पाठ्य रूप से सफल होता है और runtime पर विफल होता है।
- **केवल नाम में निरंतर एकीकरण।** एक branch पर builds चलाने वाला एक CI (continuous integration) server कुछ भी एकीकृत नहीं करता। [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) का मतलब कम से कम दैनिक सबके काम के साथ एकीकृत करना है।
- **विलंबित प्रतिक्रिया।** users, product owners, और संचालन feature को केवल अंत में देखते हैं, जब दिशा बदलना सबसे महँगा है।
- **refactoring रुकता है।** क्योंकि पुनर्गठन conflicts पैदा करता है, टीमें डिज़ाइन समस्याओं को अकेला छोड़ देती हैं, और codebase सड़ता है।
- **कम delivery प्रदर्शन।** *Accelerate* में Forsgren, Humble, और Kim द्वारा reported शोध ने पाया कि अल्पकालिक branches वाली टीमें (लगभग तीन से कम सक्रिय branches, कम से कम दैनिक merged) delivery और स्थिरता मापों पर बेहतर प्रदर्शन करने की प्रवृत्ति रखती हैं।

## उदाहरण

एक टीम छह हफ़्तों तक `feature/new-checkout` पर एक नया checkout प्रवाह बनाती है। इस बीच, main पर, दूसरी टीम बदलती है कि पैसा कैसे प्रस्तुत किया जाता है: rounding त्रुटियाँ ठीक करने के लिए राशियाँ floating-point dollars से integer cents पर जाती हैं।

```typescript
// main, week 3: amounts become integer cents everywhere, and cartTotal now returns cents.
export interface Cart { id: string; items: { sku: string; price: number; quantity: number }[] }
export const cartTotal = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

// feature/new-checkout, written in week 1 against the old model and never rebased.
export async function submitNewCheckout(cart: Cart, applyGiftCard: (amount: number) => Promise<number>) {
  const total = cartTotal(cart);  // returned dollars in week 1; returns cents after the merge
  const remaining = await applyGiftCard(total);  // the gift-card API still expects dollars
  if (remaining > 0.5) {
    // "charge only if more than 50 cents remains"
    return { status: "charge-required" as const, amount: remaining };
  }
  return { status: "paid-by-gift-card" as const };
}
```

जब branch सप्ताह 6 में merge होती है, Git इस file में कोई conflict रिपोर्ट नहीं करता: function और field नाम नहीं बदले, केवल उनका अर्थ। types अभी भी जाँचते हैं, क्योंकि dollars और cents दोनों `number` हैं। production में, एक $20.00 cart gift-card सर्विस को 2000 dollars के रूप में भेजा जाता है, जो एक $50 gift card को पूरी तरह ख़ाली कर देता है और फिर ग्राहक से शेष $1,950 भुगतान करने को कहता है। एक दैनिक merge ने इकाई बदलाव को तब सामने ला दिया होता जब checkout कोड कुछ दर्जन पंक्तियाँ था, उन लोगों द्वारा लिखा जिन्हें अभी भी याद था क्यों।

## रीफ़ैक्टर किया गया समाधान

छोटे बदलावों को कम से कम दैनिक mainline में एकीकृत करें, और अधूरे काम को एक branch के बजाय एक release switch के पीछे छिपाकर रखें। एक feature toggle runtime पर तय करता है कि क्या नया पथ सक्रिय है; Branch by Abstraction आपको एक घटक को जगह पर बदलने देता है। branches अभी भी मौजूद हैं, समीक्षा के लिए, लेकिन वे घंटों तक रहती हैं।

```typescript
// A branded type turns the dollars-versus-cents mix-up into a compile error.
type Cents = number & { readonly __unit: "cents" };
const cents = (n: number): Cents => Math.round(n) as Cents;

export interface Cart { id: string; customerId: string; items: { sku: string; priceCents: Cents; quantity: number }[] }
export const cartTotalCents = (cart: Cart): Cents =>
  cents(cart.items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0));

export interface FeatureFlags { isEnabled(flag: "new-checkout", ctx: { customerId: string }): boolean }

export interface CheckoutFlow { submit(cart: Cart): Promise<{ status: "paid" | "charge-required"; amount?: Cents }> }

export class LegacyCheckout implements CheckoutFlow {
  async submit(cart: Cart) {
    return { status: "charge-required" as const, amount: cartTotalCents(cart) };
  }
}

// Merged to main in small pieces over several weeks, dark until the flag is on.
export class NewCheckout implements CheckoutFlow {
  constructor(private readonly applyGiftCard: (amount: Cents) => Promise<Cents>) {}
  async submit(cart: Cart) {
    const remaining = await this.applyGiftCard(cartTotalCents(cart));
    return remaining > 50 ? { status: "charge-required" as const, amount: remaining } : { status: "paid" as const };
  }
}

export class CheckoutRouter implements CheckoutFlow {
  constructor(private readonly flags: FeatureFlags, private readonly legacy: CheckoutFlow, private readonly next: CheckoutFlow) {}
  submit(cart: Cart) {
    const useNew = this.flags.isEnabled("new-checkout", { customerId: cart.customerId });
    return (useNew ? this.next : this.legacy).submit(cart);
  }
}

// Usage: staff accounts first, then a percentage rollout.
const staff = new Set(["cust-staff-7"]);
const checkout = new CheckoutRouter(
  { isEnabled: (_flag, ctx) => staff.has(ctx.customerId) },
  new LegacyCheckout(),
  new NewCheckout(async (amount) => cents(Math.max(0, amount - 5_000))),
);
checkout.submit({ id: "cart-1", customerId: "cust-staff-7", items: [{ sku: "MUG-01", priceCents: cents(1_500), quantity: 2 }] })
  .then((r) => console.log(r.status));
```

हर दिन, नया checkout कोड main में merge होता है और बाक़ी सब की तरह उसी pipeline से चलता है। जब पैसा model बदलता है, नया कोड उसी दिन इसके साथ बदलता है। product flag के ज़रिए production में feature आज़मा सकता है, और feature का release इसके deployment से अलग है।

कोड के आसपास का workflow:

1. **feature को slice करें** ऐसे चरणों में जिनमें से हर एक merge करने के लिए सुरक्षित है: एक नया interface, एक ख़ाली implementation, एक endpoint, एक screen।
2. **समीक्षा के लिए branch करें, अलगाव के लिए नहीं।** एक अल्पकालिक branch या एक pull request जो अधिकतम एक दिन रहता है, ठीक से समीक्षा करने के लिए काफ़ी छोटा।
3. **अधूरे व्यवहार को छिपाएँ** एक toggle के साथ, या [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) की तरह एक अमूर्तन के पीछे प्रतिस्थापन बनाएँ।
4. **साझा अनुबंधों को चरणों में बदलें** [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) का उपयोग करते हुए: नया रूप जोड़ें, callers को migrate करें, फिर पुराना हटाएँ।
5. **toggles हटाएँ** एक बार feature पूरी तरह release हो जाए, ताकि वे अपने प्रकार का ऋण न बनें।
6. **एकीकरण को सस्ता बनाएँ।** तेज़ builds, विश्वसनीय परीक्षण, और त्वरित [कोड रिव्यू](../कोड-रिव्यू/) (या pairing) वह हैं जो दैनिक merging को यथार्थवादी बनाते हैं।

## कब उपयोग करें

एक लंबे समय तक रहने वाली branch कभी-कभी एक जानबूझकर, उचित चुनाव है:

- **बाहरी लोगों से ओपन-सोर्स योगदान।** कमिट अधिकारों के बिना योगदानकर्ता फ़ोर्क पर काम करते हैं, और मेंटेनर स्वीकार करते हैं कि एकीकरण तब होता है जब एक पैच तैयार हो।
- **रिलीज़ रखरखाव ब्रांचें।** संस्करण 2.x के लिए एक ब्रांच जो केवल बैकपोर्ट किए सुधार प्राप्त करती है डिज़ाइन से लंबी अवधि की है। यह एक फ़ीचर ब्रांच नहीं है, और कुछ भी थोक में वापस मर्ज होने की उम्मीद नहीं।
- **प्रयोग जिन्हें आप फेंकने की उम्मीद करते हैं।** एक स्पाइक या प्रोटोटाइप ब्रांच जो कभी मर्ज नहीं होगी एकीकरण जोखिम नहीं ढोती।
- **वेंडर या अपस्ट्रीम ट्रैकिंग।** एक ब्रांच जो एक तृतीय-पक्ष कोडबेस को प्रतिबिंबित करती है जिसे आप समय-समय पर सिंक करते हैं।
- **यांत्रिक, स्वचालित बदलाव।** एक बड़ा स्वचालित माइग्रेशन (एक कोडमॉड) कभी-कभी मर्ज करने के बजाय नवीनतम मेन के विरुद्ध फिर से उत्पन्न किया जा सकता है, जो मर्ज लागत हटाता है।

## कब उपयोग न करें

- **जब कई लोग एक ही codebase बदल रहे हैं।** जितना अधिक समवर्ती काम, उतनी तेज़ branch अलग होती है।
- **जब feature साझा models या अनुबंधों को छूती है।** वहीं शब्दार्थ conflicts छिपते हैं।
- **जब आप बार-बार deploy करते हैं।** एक branch जो ship नहीं कर सकती उस प्रवाह को रोकती है जिस पर continuous delivery निर्भर है।
- **जब एकमात्र कारण यह है कि feature अधूरी है।** इसके बजाय एक toggle या एक अमूर्तन का उपयोग करें।
- **जब समीक्षाएँ बाधा हैं।** लंबी branches समीक्षाओं को बदतर बनाती हैं; इसके बजाय समीक्षा प्रक्रिया ठीक करें।

## संबंधित पैटर्न

- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): वह अभ्यास जो long-lived branches को बहुत छोटी वालों और mainline में बार-बार एकीकरण से बदलता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): अधूरे काम को runtime पर छिपाता है ताकि इसे जल्दी merge किया जा सके।
- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): mainline के अंदर एक बड़े घटक को चरण दर चरण बदलता है, एक branch पर नहीं।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): वह अभ्यास जिसे long-lived branches कमज़ोर करती हैं, भले ही एक CI server चल रहा हो।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): साझा interfaces और schemas को पिछड़े-संगत चरणों में बदलता है।
- [डार्क लॉन्च](../डार्क-लॉन्च/): merged लेकिन निष्क्रिय कोड को सुरक्षित रूप से अभ्यास करने के लिए production में ship करता है।
- [कोड रिव्यू](../कोड-रिव्यू/): छोटे बदलावों पर सबसे अच्छा काम करता है; लंबी branches उपयोगी होने के लिए बहुत बड़ी समीक्षाएँ उत्पन्न करती हैं।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): तेज़, विश्वसनीय pipelines बार-बार एकीकरण को व्यावहारिक बनाती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Patterns for Managing Source Code Branches”, martinfowler.com, 2020। mainline, feature branching, एकीकरण आवृत्ति, और उनके लाभ-हानि का एक संपूर्ण विवेचन। <https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler, “FeatureBranch”, martinfowler.com। <https://martinfowler.com/bliki/FeatureBranch.html>
- Martin Fowler, “Continuous Integration”, martinfowler.com, 2024 में संशोधित। <https://martinfowler.com/articles/continuousIntegration.html>
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। <https://martinfowler.com/articles/feature-toggles.html>
- Paul Hammant और योगदानकर्ता, Trunk Based Development। <https://trunkbaseddevelopment.com/>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010।
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018। trunk-based development और delivery प्रदर्शन के बीच संबंध की रिपोर्ट करता है।
- Martin Fowler, “BranchByAbstraction”, martinfowler.com। <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Wikipedia, “Branching (version control)”। <https://en.wikipedia.org/wiki/Branching_(version_control)>
