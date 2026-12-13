---
title: फ़ंक्शनल कोर, इम्पेरेटिव शेल
slug: फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
category: functional
kind: pattern
summary: निर्णयों को सादे मानों पर शुद्ध फ़ंक्शनों में रखें और सारा I/O एक पतली बाहरी परत में धकेलें जो इनपुट इकट्ठा करती है, core को कॉल करती है, और उसके परिणामों को अमल में लाती है।
aliases:
  - फ़ंक्शनल कोर इम्पेरेटिव शेल
  - शुद्ध कोर
  - प्रभावयुक्त शेल
  - इम्प्योरिम सैंडविच
  - Functional Core Imperative Shell
  - Impureim Sandwich
  - Pure Core
  - Effectful Shell
tags:
  - architecture
  - purity
  - testability
  - side-effects
related:
  - प्योर-फ़ंक्शन
  - हम्बल-ऑब्जेक्ट
  - हेक्सागोनल-आर्किटेक्चर
  - फ़्री-मोनाड
  - टैगलेस-फ़ाइनल
  - अपरिवर्तनीय-ऑब्जेक्ट
  - कमांड-क्वेरी-पृथक्करण
  - रिड्यूसर
---
# फ़ंक्शनल कोर, इम्पेरेटिव शेल

## सारांश

एक सुविधा को दो परतों में बाँटें। फ़ंक्शनल core [pure functions](https://en.wikipedia.org/wiki/Pure_function) का एक समूह है जो सादा डेटा लेता है, हर निर्णय लेता है, और सादा डेटा लौटाता है जो वर्णन करता है कि क्या होना चाहिए। imperative shell एक पतली परत है जो घड़ी, डेटाबेस, और नेटवर्क पढ़ती है, core को कॉल करती है, और फिर core द्वारा लौटाए कार्य करती है। लगभग सारा तर्क और लगभग सारे tests core में रहते हैं; shell की कुछ शाखाएँ हैं और यह मुट्ठी भर integration tests से कवर होता है।

## अन्य नाम

इम्प्योरिम सैंडविच (impureim sandwich; आकार के लिए मार्क सीमन का नाम: अशुद्ध पढ़ना, शुद्ध निर्णय, अशुद्ध लिखना)। शुद्ध core, प्रभावयुक्त shell।

## उद्देश्य

सिस्टम के उस हिस्से को जिसमें रोचक निर्णय हैं, [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) से मुक्त रखकर, तुच्छ रूप से टेस्ट योग्य और तर्क करने में आसान बनाएँ, और प्रभावों को एक छोटी बाहरी परत तक सीमित करें जिसका लगभग अपना कोई तर्क नहीं।

## समस्या

एक subscription सर्विस हर रात ग्राहक plans नवीनीकृत करती है। नवीनीकरण job, जैसा पहले लिखा गया, आज देय subscriptions पर लूप करता है, और हर एक के लिए डेटाबेस से ग्राहक की भुगतान विधि पढ़ता है, जाँचता है कि card समाप्त हो गया है या नहीं, grace अवधि निकालने के लिए `Date.now()` कॉल करता है, भुगतान gateway के ज़रिए card पर शुल्क लगाता है, subscription पंक्ति अपडेट करता है, और एक email भेजता है। नियम बढ़ गए हैं: वार्षिक plans को 7-दिन grace अवधि मिलती है, मासिक plans को 3 दिन, एक विफल शुल्क दिन 1 और दिन 3 पर पुनः प्रयास करता है, और एक तीसरी विफलता plan रद्द करती है।

“एक मासिक plan जिसका card दो बार विफल हुआ, अब grace के दिन 3 पर, रद्द है” टेस्ट करने के लिए सही पंक्तियों से भरा एक डेटाबेस, विफल होने के लिए कॉन्फ़िगर किया एक stubbed भुगतान gateway, एक नक़ली घड़ी, और एक email spy चाहिए, सभी सही क्रम में स्थापित। हर टेस्ट एक पंक्ति के assertion के लिए पचास पंक्तियों का setup है। tests धीमे हैं, इसलिए डेवलपर उन्हें शायद ही चलाते हैं, और जब भी SQL बदलता है वे टूट जाते हैं भले ही व्यावसायिक नियम न बदला हो।

नियम और plumbing उलझे हुए हैं। आप एक को दूसरे के बिना टेस्ट नहीं कर सकते।

## संदर्भ और प्रभावी कारक

- **व्यावसायिक नियम अक्सर बदलते हैं और कई तेज़ tests के योग्य हैं।** grace अवधियाँ और पुनः प्रयास अनुसूचियाँ वहाँ हैं जहाँ bugs हैं।
- **I/O धीमा, अविश्वसनीय, और नक़ली बनाने में कठिन है।** डेटाबेस, gateways, और घड़ियाँ tests को धीमा और अनियतात्मक बनाते हैं।
- **mocks tests को कार्यान्वयन से जोड़ते हैं।** “`charge` एक बार कॉल किया, फिर `update`” सत्यापित करना हानिरहित कॉलों को पुनः क्रमित करने पर टूटता है।
- **कुछ निर्णयों को ऐसा डेटा चाहिए जो आपको केवल बीच में मिलता है।** एक शुल्क परिणाम अगला चरण तय करता है, जो एक सख़्त पढ़ो, निर्णय लो, लिखो अनुक्रम के विरुद्ध धकेलता है।
- **डेवलपर ऊपर से नीचे कोड लिखना पसंद करते हैं।** पढ़ना, निर्णय, और लिखना को आपस में बुनना स्वाभाविक पहला मसौदा है।
- **एक ऐसी भाषा में शुद्धता जो इसे लागू नहीं करती** अनुशासन पर निर्भर करती है: TypeScript एक “core” फ़ंक्शन को `fetch` कॉल करने देगा।

## समाधान

हर ऑपरेशन को तीन चरणों में पुनर्गठित करें:

1. **इकट्ठा करें** (shell): निर्णय को ज़रूरी सब कुछ पढ़ें: डेटाबेस से पंक्तियाँ, वर्तमान समय, कॉन्फ़िगरेशन। उसे सादे, अपरिवर्तनीय मानों में बदलें।
2. **निर्णय लें** (core): उन मानों के साथ शुद्ध फ़ंक्शन कॉल करें। वे एक परिणाम लौटाते हैं जो नतीजे का वर्णन करता है, अक्सर commands की एक सूची जैसे “इस card पर शुल्क लगाएँ”, “इस subscription को अतिदेय चिह्नित करें”, “यह email भेजें”।
3. **कार्य करें** (shell): वर्णित commands को, क्रम में, वास्तविक दुनिया के विरुद्ध अमल में लाएँ।

जब एक निर्णय एक कार्य के परिणाम पर निर्भर करता है (पहले शुल्क लगाएँ, फिर सफलता के आधार पर निर्णय लें), तो सैंडविच दोहराएँ: shell शुल्क लगाता है, फिर परिणाम को एक और शुद्ध फ़ंक्शन में वापस पास करता है। core कभी shell को कॉल नहीं करता। निर्भरताएँ भीतर की ओर इंगित करती हैं, जैसे [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) में, लेकिन core ports को भी कॉल नहीं करता: यह मान लौटाता है।

प्रतिभागी हैं:

- **Core फ़ंक्शन**: शुद्ध, नियतात्मक, synchronous। इनपुट और आउटपुट सादा डेटा हैं, आदर्श रूप से [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/)।
- **निर्णय मान**: core द्वारा लौटाया डेटा, अक्सर commands या इवेंट्स का एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union)।
- **Shell**: वह कोड जो बाहरी दुनिया से बात करता है। इसमें जितना संभव हो कम conditionals हैं, आदर्श रूप से निर्णय मानों पर dispatch करने के अलावा कोई नहीं।
- **Composition root**: जहाँ shell को वास्तविक infrastructure से जोड़ा जाता है, जैसे एक HTTP handler, एक निर्धारित job, या एक command-line प्रवेश बिंदु।

गैरी बर्नहार्ट, जिन्होंने पैटर्न का नाम रखा, ने रेखा को सरलता से रखा: core के बहुत से पथ हैं और कोई निर्भरता नहीं, इसलिए आप इसे भारी unit टेस्ट करते हैं; shell की बहुत सी निर्भरताएँ हैं और कुछ पथ, इसलिए आप इसे हल्का integration टेस्ट करते हैं।

## संरचना

```mermaid
flowchart LR
    subgraph Shell[Imperative shell]
        R[Read: DB, clock, config]
        A[Act: charge, update, email]
    end
    subgraph Core[Functional core]
        D[planRenewal: pure function]
    end
    R -->|plain values| D
    D -->|list of actions| A
    A -->|charge outcome| D2[applyChargeResult: pure function]
    D2 -->|more actions| A
```

डेटा प्रति सैंडविच एक दिशा में बहता है। shell पढ़ता है, मान core को सौंपता है, और जो वापस आता है उसे निष्पादित करता है। एक दूसरा, छोटा सैंडविच शुल्क परिणाम संभालता है। `Core` box में कुछ भी `Shell` box से कुछ import नहीं करता।

## उदाहरण

core नवीनीकरण नियम रखता है। यह एक subscription का एक snapshot और वर्तमान समय लेता है और एक निर्णय लौटाता है।

```typescript
// ---- Functional core: no imports from infrastructure, no Date.now(), no await.

type Plan = "monthly" | "annual";

interface Subscription {
  readonly id: string;
  readonly customerEmail: string;
  readonly plan: Plan;
  readonly priceCents: number;
  readonly renewsAt: Date;
  readonly failedAttempts: number;
  readonly cardExpiresAt: Date;
}

type Action =
  | { readonly type: "charge"; readonly subscriptionId: string; readonly amountCents: number }
  | { readonly type: "markPastDue"; readonly subscriptionId: string; readonly failedAttempts: number }
  | { readonly type: "cancel"; readonly subscriptionId: string; readonly reason: string }
  | { readonly type: "renew"; readonly subscriptionId: string; readonly nextRenewal: Date }
  | { readonly type: "email"; readonly to: string; readonly template: "card-expired" | "payment-failed" | "canceled" | "renewed" };

const DAY_MS = 86_400_000;
const GRACE_DAYS: Record<Plan, number> = { monthly: 3, annual: 7 };
const MAX_ATTEMPTS = 3;

export function planRenewal(sub: Subscription, now: Date): Action[] {
  if (now < sub.renewsAt) return [];

  const daysOverdue = Math.floor((now.getTime() - sub.renewsAt.getTime()) / DAY_MS);
  if (daysOverdue > GRACE_DAYS[sub.plan] || sub.failedAttempts >= MAX_ATTEMPTS) {
    return [
      { type: "cancel", subscriptionId: sub.id, reason: "payment not received within grace period" },
      { type: "email", to: sub.customerEmail, template: "canceled" },
    ];
  }
  if (sub.cardExpiresAt <= now) {
    return [{ type: "email", to: sub.customerEmail, template: "card-expired" }];
  }
  return [{ type: "charge", subscriptionId: sub.id, amountCents: sub.priceCents }];
}

export function applyChargeResult(sub: Subscription, succeeded: boolean): Action[] {
  if (succeeded) {
    const months = sub.plan === "annual" ? 12 : 1;
    const next = new Date(sub.renewsAt);
    next.setUTCMonth(next.getUTCMonth() + months);
    return [
      { type: "renew", subscriptionId: sub.id, nextRenewal: next },
      { type: "email", to: sub.customerEmail, template: "renewed" },
    ];
  }
  return [
    { type: "markPastDue", subscriptionId: sub.id, failedAttempts: sub.failedAttempts + 1 },
    { type: "email", to: sub.customerEmail, template: "payment-failed" },
  ];
}
```

shell उद्देश्य से उबाऊ है। यह पढ़ता है, core को कॉल करता है, और कार्य dispatch करता है।

```typescript
// ---- Imperative shell: all I/O lives here.

interface SubscriptionStore {
  dueOnOrBefore(date: Date): Promise<Subscription[]>;
  renew(id: string, nextRenewal: Date): Promise<void>;
  markPastDue(id: string, failedAttempts: number): Promise<void>;
  cancel(id: string, reason: string): Promise<void>;
}
interface PaymentGateway { charge(subscriptionId: string, amountCents: number): Promise<{ ok: boolean }> }
interface Mailer { send(to: string, template: string): Promise<void> }

export async function runNightlyRenewals(
  store: SubscriptionStore,
  payments: PaymentGateway,
  mailer: Mailer,
  clock: () => Date = () => new Date(),
): Promise<void> {
  const now = clock();
  for (const sub of await store.dueOnOrBefore(now)) {
    for (const action of planRenewal(sub, now)) {
      if (action.type === "charge") {
        const { ok } = await payments.charge(action.subscriptionId, action.amountCents);
        for (const followUp of applyChargeResult(sub, ok)) await perform(followUp);
      } else {
        await perform(action);
      }
    }
  }

  async function perform(action: Action): Promise<void> {
    switch (action.type) {
      case "renew": return store.renew(action.subscriptionId, action.nextRenewal);
      case "markPastDue": return store.markPastDue(action.subscriptionId, action.failedAttempts);
      case "cancel": return store.cancel(action.subscriptionId, action.reason);
      case "email": return mailer.send(action.to, action.template);
      case "charge": throw new Error("charge must be handled by the caller");
    }
  }
}
```

नियमों के tests को किसी नक़ली की ज़रूरत नहीं। हर एक इनपुट की एक पंक्ति और अपेक्षित आउटपुट की एक पंक्ति है:

```typescript
import { strict as assert } from "node:assert";

const base: Subscription = {
  id: "sub_42",
  customerEmail: "ana@example.com",
  plan: "monthly",
  priceCents: 1_500,
  renewsAt: new Date("2026-03-01T00:00:00Z"),
  failedAttempts: 2,
  cardExpiresAt: new Date("2028-01-01T00:00:00Z"),
};

// Monthly plan, two failures, day 4: past the 3-day grace period, so cancel.
assert.deepEqual(
  planRenewal(base, new Date("2026-03-05T09:00:00Z")).map((a) => a.type),
  ["cancel", "email"],
);

// Same plan on day 2: try the charge again.
assert.deepEqual(planRenewal(base, new Date("2026-03-03T09:00:00Z"))[0], {
  type: "charge",
  subscriptionId: "sub_42",
  amountCents: 1_500,
});
```

shell को एक वास्तविक डेटाबेस और एक sandbox भुगतान gateway के विरुद्ध एक या दो integration tests मिलते हैं, यह जाँचते हुए कि कार्य अमल में लाए जाते हैं, न कि कौन से कार्य चुने जाते हैं।

## कब उपयोग करें

- एक सुविधा में I/O के साथ मिले ग़ैर-तुच्छ व्यावसायिक नियम (मूल्य निर्धारण, शेड्यूलिंग, पात्रता, workflow संक्रमण) हैं।
- आपके tests धीमे या mock-भारी हैं क्योंकि नियमों को infrastructure के बिना चलाया नहीं जा सकता।
- आप ऐसा नियतात्मक व्यवहार चाहते हैं जिसे आप replay कर सकें: core को वही इनपुट दें और वही निर्णय पाएँ, जो production घटनाओं को debug करने के लिए उपयोगी है।
- काम स्वाभाविक रूप से पढ़ो, निर्णय लो, लिखो में फ़िट होता है: request handlers, batch jobs, संदेश उपभोक्ता, game loops, और UI अपडेट फ़ंक्शन (Elm Architecture उपयोगकर्ता इंटरफ़ेस पर लागू यही पैटर्न है)।
- आप नई libraries या type-स्तर मशीनरी के बिना एक object-oriented code base में फ़ंक्शनल प्रोग्रामिंग की ओर एक कोमल क़दम चाहते हैं।

## कब उपयोग न करें

- कोड लगभग सारा I/O है तुच्छ निर्णयों के साथ, जैसे एक proxy या एक डेटा कॉपी job। एक `if` वाला core विभाजन के लायक़ नहीं।
- निर्णयों को ऐसा डेटा चाहिए जो पहले से load करने के लिए बहुत बड़ा है और stream या आलसी रूप से लाया जाना चाहिए, जैसे एक अरब पंक्तियाँ scan करना। यहाँ एक streaming डिज़ाइन, या [फ़्री मोनाड](../फ़्री-मोनाड/) या [टैगलेस फ़ाइनल](../टैगलेस-फ़ाइनल/) जैसा एक प्रभाव अमूर्तन, बेहतर फ़िट होता है।
- निर्णय तर्क के साथ बुने I/O के कई दौरों पर निर्भर करता है, जैसे एक वार्ता protocol। आप इतने छोटे सैंडविचों के साथ समाप्त होते हैं कि विभाजन मदद करना बंद कर देता है।
- कठोर real-time या बहुत गर्म पथ जहाँ मध्यवर्ती कार्य सूचियाँ बनाना बहुत महँगा है।
- नियम डेटाबेस के स्वामित्व में हैं (stored procedures, बाधाएँ) और application कोड जान-बूझकर पतला है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नियम सादे मानों के साथ टेस्ट होते हैं: तेज़, नियतात्मक, बिना mocks | इनपुट पहले से इकट्ठा करने की ज़रूरत, जो अधिक ला सकता है |
| core कोड स्थानीय रूप से पढ़ने और तर्क करने में आसान है | बहु-चरण workflows को कई सैंडविच चाहिए, जो खंडित लग सकते हैं |
| निर्णय डेटा हैं, इसलिए उन्हें log, audit, या पूर्वावलोकन किया जा सकता है | कार्य types बनाए रखने के लिए एक छोटी शब्दावली जोड़ते हैं |
| कोई framework या library ज़रूरी नहीं | TypeScript शुद्धता लागू नहीं करता; अनुशासन और linting को करना होगा |
| छोटे, संयोजन योग्य फ़ंक्शनों और अपरिवर्तनीय डेटा को प्रोत्साहित करता है | “चलते-चलते करो” कोड के आदी डेवलपरों को आदतें बदलनी होंगी |

केंद्रीय तनाव पहले से इकट्ठा करने और माँग पर लाने के बीच है। एक शुद्ध core केवल उस डेटा से निर्णय ले सकता है जो उसे सौंपा गया, इसलिए shell को अनुमान लगाना होगा कि core को क्या चाहिए। जब वह समूह छोटा और पूर्वानुमेय है, जो अधिकांश व्यावसायिक ऑपरेशन हैं, तो पैटर्न लगभग मुफ़्त है और testability में भारी लाभ देता है। जब ज़रूरी डेटा गहरी श्रृंखलाओं में पहले के निर्णयों पर निर्भर करता है, तो या तो कई सैंडविच स्वीकार करें या एक ऐसे प्रभाव अमूर्तन की ओर बढ़ें जो शुद्ध कोड को डेटा का अनुरोध करने देता है, अधिक मशीनरी की क़ीमत पर।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **समय अंदर पास करें।** `Date.now()` और random number generators इनपुट हैं। उन्हें shell में पढ़ें और arguments के रूप में पास करें।
- **निर्णय लौटाएँ, callbacks नहीं।** tagged कार्यों की एक सूची लौटाना core को निरीक्षण योग्य रखता है। I/O करने वाले closures लौटाना shell को चुपके से वापस लाता है।
- **shell को व्यावसायिक conditionals से मुक्त रखें।** अगर आप shell में `if (sub.plan === "annual")` पाते हैं, तो उसे core में ले जाएँ। यह [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/) जैसा ही अनुशासन है।
- **सीमा लागू करें।** core को उसके अपने module या package में रखें और एक lint नियम से infrastructure modules के imports वर्जित करें।
- **query और command भूमिकाओं का सम्मान करें।** core फ़ंक्शन [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) अर्थ में queries हैं: वे प्रश्नों के उत्तर देते हैं। shell commands जारी करता है।
- **property-आधारित tests के साथ जोड़ें।** शुद्ध फ़ंक्शन आदर्श लक्ष्य हैं: “एक सफल शुल्क हमेशा नवीनीकरण तारीख़ आगे बढ़ाता है” को हज़ारों उत्पन्न subscriptions पर जाँचा जा सकता है।
- **लंबे समय तक रहने वाली स्थिति के लिए एक reducer आकार उपयोग करें।** UI या event-sourced सिस्टमों के लिए, core अक्सर `(state, event) => [state, actions]` है, एक [रिड्यूसर](../रिड्यूसर/) जो commands भी लौटाता है।

## ज्ञात उपयोग

- गैरी बर्नहार्ट के Destroy All Software screencast और उनके “Boundaries” व्याख्यान (2012) ने नाम पेश किया और इसे एक Twitter client के साथ प्रदर्शित किया।
- एल्म आर्किटेक्चर हर Elm application को एक नया मॉडल और commands लौटाने वाले एक शुद्ध `update` फ़ंक्शन के रूप में संरचित करता है, runtime को shell के रूप में।
- रिडक्स reducers स्थिति और actions पर शुद्ध फ़ंक्शन हैं, thunks और sagas जैसे middleware को प्रभावयुक्त shell के रूप में।
- मार्क सीमन का “impureim sandwich” पर लेखन वही संरचना ASP.NET request handlers पर लागू करता है।

## संबंधित पैटर्न

- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): core का निर्माण खंड।
- [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/): उसी सहज प्रवृत्ति वाला testing पैटर्न; टेस्ट करने में कठिन हिस्से को इतना पतला बनाएँ कि उसे मुश्किल से testing चाहिए।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): domain को infrastructure से भी अलग करता है, लेकिन उन ports के ज़रिए जिन्हें domain कॉल करता है; यहाँ core कुछ भी कॉल नहीं करता।
- [फ़्री मोनाड](../फ़्री-मोनाड/) और [टैगलेस फ़ाइनल](../टैगलेस-फ़ाइनल/): भारी तकनीकें जो शुद्ध कोड को गणना के बीच प्रभावों का अनुरोध करने देती हैं जब एक अकेला सैंडविच पर्याप्त न हो।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): सीमा पार करने वाले मानों के लिए स्वाभाविक आकार।
- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): core queries के उत्तर देता है; shell commands जारी करता है।
- [रिड्यूसर](../रिड्यूसर/): event-driven और UI सिस्टमों में core के लिए एक सामान्य आकार।

## संदर्भ और आगे पढ़ने के लिए

- Gary Bernhardt, “Functional Core, Imperative Shell”, Destroy All Software screencast, 2012। <https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell>
- Gary Bernhardt, “Boundaries”, SCNA में व्याख्यान, 2012। <https://www.destroyallsoftware.com/talks/boundaries>
- Mark Seemann, “Impureim sandwich”, ploeh blog, 2020। <https://blog.ploeh.dk/2020/03/02/impureim-sandwich/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। workflows को किनारों पर धकेले गए I/O के साथ शुद्ध pipelines के रूप में दिखाती है। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Alistair Cockburn, “Hexagonal Architecture”, 2005। <https://alistair.cockburn.us/hexagonal-architecture>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, “Humble Object”। <http://xunitpatterns.com/Humble%20Object.html>
- Elm गाइड, “The Elm Architecture”। <https://guide.elm-lang.org/architecture/>
- Wikipedia, “Pure function”। <https://en.wikipedia.org/wiki/Pure_function>
