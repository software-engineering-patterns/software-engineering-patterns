---
title: डॉगफ़ूडिंग
slug: डॉगफ़ूडिंग
category: organizational
kind: pattern
summary: एक product बनाने वाले लोग इसे स्वयं उपयोग करते हैं, वास्तविक काम के लिए और ग्राहकों से पहले, ताकि वे इसके दोष और घर्षण पहले महसूस करें।
aliases:
  - डॉगफ़ूडिंग
  - अपना उत्पाद स्वयं उपयोग करना
  - अपना डॉग फ़ूड खाना
  - अपना शैंपेन पीना
  - सेल्फ़-होस्टिंग
  - Dogfooding
  - Eating your own dog food
  - Drinking your own champagne
  - Self-hosting
tags:
  - feedback
  - product-quality
  - release-management
  - engineering-culture
related:
  - कैनरी-रिलीज़
  - फ़ीचर-टॉगल
  - डार्क-लॉन्च
  - गोल्डन-पाथ
  - प्लेटफ़ॉर्म-टीम
  - डेवलपर-एक्सपीरियंस-सर्वे
  - मिनिमम-वायबल-प्रोडक्ट
  - कंटीन्यूअस-डिलीवरी
---
# डॉगफ़ूडिंग

## सारांश

dogfooding का मतलब है कि एक product बनाने वाला संगठन उस product को स्वयं, अपने वास्तविक काम के लिए, और आमतौर पर बाहरी ग्राहकों को मिलने से पहले उपयोग करता है। निर्माता पहले और सबसे माँग वाले users बन जाते हैं। bugs, लापता सुविधाएँ, और दैनिक परेशानियाँ जल्दी सामने आती हैं, उन लोगों के सामने जो उन्हें ठीक कर सकते हैं, बाद में support tickets के रूप में आने के बजाय।

## अन्य नाम

[Eating your own dog food](https://en.wikipedia.org/wiki/Eating_your_own_dog_food), पूरा वाक्यांश। “Drinking your own champagne” और “icecreaming” मित्रवत विकल्पों के रूप में प्रस्तावित किए गए। सेल्फ़-होस्टिंग (Self-hosting) तटस्थ शब्द है, और compilers में इसका एक विशिष्ट अर्थ है: एक [self-hosting compiler](https://en.wikipedia.org/wiki/Self-hosting_(compilers)) ख़ुद को compile करता है। IBM mainframe developers ने “eating our own cooking” उपयोग किया है।

## उद्देश्य

product के निर्माताओं को वास्तविक, निरंतर काम के लिए user की सीट पर बिठाएँ, ताकि गुणवत्ता समस्याएँ और उपयोगिता घर्षण उस टीम पर सीधा, व्यक्तिगत दबाव बनाएँ जो उन्हें हटा सकती है।

## समस्या

एक ऐसी कंपनी पर विचार करें जो एक टीम chat और incident-समन्वय product बनाती है। engineers कड़ी मेहनत करते हैं, परीक्षण suite हरा है, [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) pipeline दिन में कई बार ship करती है। आंतरिक रूप से, हालाँकि, engineers एक प्रतिस्पर्धी के chat उपकरण के ज़रिए समन्वय करते हैं, और on-call incidents एक और product में चलते हैं। टीम में कोई भी अपने product को एक smoke test से अधिक किसी चीज़ के लिए उपयोग नहीं करता।

परिणाम धीरे-धीरे दिखते हैं। लंबे threads में search धीमी है जब एक channel में एक वर्ष का इतिहास हो, लेकिन किसी परीक्षण fixture में एक वर्ष का इतिहास नहीं। एक अस्थिर mobile connection पर सूचनाएँ दो बार आती हैं या बिल्कुल नहीं, जिसे office Wi-Fi पर एक परीक्षण account के साथ कोई नोटिस नहीं करता। “एक incident शुरू करें” प्रवाह में सात चरण हैं, जो एक डिज़ाइन समीक्षा में ठीक लगा और सुबह तीन बजे असहनीय लगता है। हर समस्या अंततः टीम तक एक support ticket के रूप में पहुँचती है, एक support agent से छनकर, कोड लिखे जाने के सप्ताहों बाद, और backlog में उन नई सुविधाओं से प्रतिस्पर्धा करती है जिनका एक product manager demo दे सकता है।

स्वचालित परीक्षण वह सत्यापित करते हैं जिसे निर्दिष्ट करने का आपने सोचा। उपयोगिता अध्ययन और beta programs थोड़े समय के लिए अन्य लोगों को देखते हैं। कोई भी निर्माताओं को product पर तब निर्भर होने का महसूस किया अनुभव नहीं देता जब यह मायने रखता है। टीम को एक प्रतिक्रिया loop चाहिए जो निरंतर, यथार्थवादी, और व्यक्तिगत हो।

## संदर्भ और प्रभावी कारक

- **निर्माताओं के मानसिक models users से भिन्न हैं।** engineers जानते हैं कि हर setting कहाँ है और हर त्रुटि का क्या मतलब है; वास्तविक उपयोग उजागर करता है जो वे अब नहीं देखते।
- **यथार्थवादी स्थितियों का अनुकरण करना कठिन है।** वास्तविक data मात्राएँ, वास्तविक networks, वास्तविक बाधाएँ, और वास्तविक दाँव ऐसी विफलताएँ उत्पन्न करते हैं जो कोई परीक्षण परिवेश नहीं करता।
- **प्रतिक्रिया दूरी के साथ बल खोती है।** एक दोष जिससे आप स्वयं एक बुरे क्षण में टकराते हैं ठीक होता है; एक ticket में वही दोष triage होता है।
- **कर्मचारी ग्राहक नहीं हैं।** वे अधिक तकनीकी, अधिक क्षमाशील, अलग तरह से configured हैं, और कभी-कभी उनके पास वह पहुँच है जो ग्राहकों के पास नहीं।
- **आंतरिक users एक उत्पादकता कर चुकाते हैं।** एक अस्थिर build पूरी कंपनी को धीमा करता है, और एक घटिया उपकरण का मजबूर उपयोग मनोबल को चोट पहुँचाता है।
- **पहले अंदरूनी लोगों को release करने के लिए infrastructure चाहिए।** आपको कर्मचारियों को नए builds तक route करने और संदर्भ के साथ उनकी प्रतिक्रिया पकड़ने का एक तरीका चाहिए।

## समाधान

product को उस काम के लिए अपना default उपकरण बनाएँ जिसके लिए यह डिज़ाइन किया गया है, और अपने लोगों को पहले नए संस्करणों तक route करें।

प्रतिभागी हैं:

- **product टीम**: product बनाने वाले लोग, जो इसे अपने काम के लिए उपयोग करने के लिए प्रतिबद्ध हैं।
- **Dogfood ring**: आंतरिक users की एक आबादी (product टीम, फिर पूरी कंपनी) जो बाहरी ग्राहकों से पहले builds प्राप्त करती है। कई संगठन कई rings उपयोग करते हैं: टीम स्वयं, फिर सभी कर्मचारी, फिर ग्राहकों के एक टुकड़े के लिए एक [कैनरी रिलीज़](../कैनरी-रिलीज़/), फिर सब।
- **Routing तंत्र**: आंतरिक users नया build कैसे पाते हैं, आमतौर पर account या संगठन पर keyed एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/), एक अलग आंतरिक deployment, या installed software के लिए एक pre-release update channel।
- **प्रतिक्रिया channel**: product के अंदर से समस्याएँ रिपोर्ट करने का एक कम-घर्षण तरीका, स्वचालित रूप से संस्करण, परिवेश, और user संदर्भ के साथ tagged।
- **Promotion gate**: स्पष्ट मानदंड जिन्हें एक build को ग्राहकों तक पहुँचने से पहले dogfood ring में पूरा करना होगा, जैसे वास्तविक उपयोग की एक न्यूनतम अवधि और कोई खुली उच्च-गंभीरता आंतरिक reports नहीं।
- **कार्यकारी प्रायोजक**: कोई जो “हम अपना product उपयोग करते हैं” को एक अपेक्षा बनाता है और कभी-कभार आंतरिक व्यवधान की लागत स्वीकार करता है।

dogfooding इस बारे में है कि software *कौन* उपयोग करता है और *क्यों*, न कि यह *कैसे* deploy होता है। canary releases, dark launches, और feature toggles deployment तकनीकें हैं जो dogfooding को व्यावहारिक बनाती हैं; पैटर्न स्वयं यह प्रतिबद्धता है कि निर्माता जो बनाते हैं उस पर निर्भर हों। यह पूछने का भी पूरक है: एक [डेवलपर एक्सपीरियंस सर्वे](../डेवलपर-एक्सपीरियंस-सर्वे/) आपको बताता है कि users क्या रिपोर्ट करते हैं, जबकि dogfooding आपको इसे स्वयं महसूस करने देता है।

## संरचना

```mermaid
flowchart LR
    Build["New build"] --> Ring0["Ring 0: product team"]
    Ring0 --> Gate1{"Promotion gate"}
    Gate1 -- "criteria met" --> Ring1["Ring 1: all employees"]
    Ring1 --> Gate2{"Promotion gate"}
    Gate2 -- "criteria met" --> Canary["Canary: small share of customers"]
    Canary --> All["All customers"]
    Ring0 -. "in-product feedback" .-> Triage["Triage with version and context"]
    Ring1 -. "in-product feedback" .-> Triage
    Triage -. "blocking issues" .-> Gate1
    Triage -. "blocking issues" .-> Gate2
```

एक नया build पहले उसे लिखने वाली टीम के पास पहुँचता है, फिर बाकी कंपनी के पास, फिर ग्राहकों के एक छोटे समूह के पास, और अंत में सबके पास। हर आंतरिक user product के अंदर से समस्याएँ रिपोर्ट कर सकता है, और वे reports build संस्करण रखती हैं ताकि triage उन्हें एक बदलाव से जोड़ सके। promotion gates उपयोग और खुली reports दोनों पढ़ते हैं, इसलिए एक build जिसे किसी ने वास्तव में उपयोग नहीं किया, या जिसमें ज्ञात गंभीर समस्याएँ हैं, आगे नहीं बढ़ता।

## उदाहरण

नीचे का TypeScript chat product के लिए एक ring-आधारित dogfooding setup का application पक्ष है। यह हर user को एक release ring सौंपता है, वास्तविक आंतरिक उपयोग दर्ज करता है, संदर्भ के साथ प्रतिक्रिया पकड़ता है, और तय करता है कि एक build को अगली ring में promote किया जा सकता है या नहीं।

```typescript
type Ring = "team" | "employees" | "canary" | "general";
const RING_ORDER: readonly Ring[] = ["team", "employees", "canary", "general"];

interface User {
  id: string;
  orgId: string;
  isEmployee: boolean;
  teamIds: readonly string[];
}

type Severity = "blocker" | "major" | "minor";

interface FeedbackReport {
  id: string;
  buildId: string;
  userId: string;
  severity: Severity;
  summary: string;
  context: { route: string; platform: string; networkType?: string };
  resolved: boolean;
  createdAt: Date;
}

interface PromotionCriteria {
  minDistinctUsers: number;
  minDaysInRing: number;
  maxOpenBlockers: number;
  maxOpenMajors: number;
}

const PRODUCT_TEAM_ID = "team-chat";

export function ringFor(user: User): Ring {
  if (user.teamIds.includes(PRODUCT_TEAM_ID)) return "team";
  if (user.isEmployee) return "employees";
  return "general"; // canary membership is assigned separately by the deployment system
}

export class DogfoodProgram {
  private readonly usage = new Map<string, Set<string>>(); // buildId -> userIds
  private readonly reports: FeedbackReport[] = [];
  private readonly ringEnteredAt = new Map<string, { ring: Ring; at: Date }>();

  constructor(
    private readonly criteria: Record<Exclude<Ring, "general">, PromotionCriteria>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  release(buildId: string, ring: Ring): void {
    this.ringEnteredAt.set(buildId, { ring, at: this.now() });
  }

  // Called from the product's session start, so only real use counts.
  recordUse(buildId: string, user: User): void {
    if (!user.isEmployee) return;
    const users = this.usage.get(buildId) ?? new Set<string>();
    users.add(user.id);
    this.usage.set(buildId, users);
  }

  report(input: Omit<FeedbackReport, "resolved" | "createdAt">): FeedbackReport {
    const report = { ...input, resolved: false, createdAt: this.now() };
    this.reports.push(report);
    return report;
  }

  resolve(reportId: string): void {
    const r = this.reports.find((x) => x.id === reportId);
    if (r) r.resolved = true;
  }

  canPromote(buildId: string): { ok: boolean; next?: Ring; reasons: string[] } {
    const entry = this.ringEnteredAt.get(buildId);
    if (!entry) return { ok: false, reasons: ["build has not been released to any ring"] };
    if (entry.ring === "general") return { ok: false, reasons: ["already generally available"] };

    const c = this.criteria[entry.ring];
    const reasons: string[] = [];
    const users = this.usage.get(buildId)?.size ?? 0;
    const days = (this.now().getTime() - entry.at.getTime()) / 86_400_000;
    const open = this.reports.filter((r) => r.buildId === buildId && !r.resolved);
    const blockers = open.filter((r) => r.severity === "blocker").length;
    const majors = open.filter((r) => r.severity === "major").length;

    if (users < c.minDistinctUsers) reasons.push(`only ${users} of ${c.minDistinctUsers} internal users`);
    if (days < c.minDaysInRing) reasons.push(`only ${days.toFixed(1)} of ${c.minDaysInRing} days in ring`);
    if (blockers > c.maxOpenBlockers) reasons.push(`${blockers} open blocker(s)`);
    if (majors > c.maxOpenMajors) reasons.push(`${majors} open major issue(s)`);

    const next = RING_ORDER[RING_ORDER.indexOf(entry.ring) + 1];
    return { ok: reasons.length === 0, next, reasons };
  }
}
```

यहाँ एक release manager की script product टीम के साथ कुछ दिनों के बाद build `2026.12.1` जाँच रही है।

```typescript
let clock = new Date("2026-12-01T09:00:00Z");
const program = new DogfoodProgram(
  {
    team: { minDistinctUsers: 15, minDaysInRing: 2, maxOpenBlockers: 0, maxOpenMajors: 2 },
    employees: { minDistinctUsers: 300, minDaysInRing: 5, maxOpenBlockers: 0, maxOpenMajors: 0 },
    canary: { minDistinctUsers: 0, minDaysInRing: 3, maxOpenBlockers: 0, maxOpenMajors: 0 },
  },
  () => clock,
);

program.release("2026.12.1", "team");

for (let i = 0; i < 18; i++) {
  program.recordUse("2026.12.1", {
    id: `eng-${i}`, orgId: "internal", isEmployee: true, teamIds: [PRODUCT_TEAM_ID],
  });
}

const bug = program.report({
  id: "fb-311",
  buildId: "2026.12.1",
  userId: "eng-4",
  severity: "blocker",
  summary: "Incident channel not created when started from mobile on cellular",
  context: { route: "/incidents/new", platform: "ios", networkType: "cellular" },
});

clock = new Date("2026-12-03T10:00:00Z");
console.log(program.canPromote("2026.12.1"));
// { ok: false, next: "employees", reasons: ["1 open blocker(s)"] }

program.resolve(bug.id);
console.log(program.canPromote("2026.12.1"));
// { ok: true, next: "employees", reasons: [] }
```

इस उदाहरण में अवरोधक उस प्रकार का दोष है जिसे खोजने के लिए dogfooding मौजूद है: on call एक engineer, एक phone पर, एक cellular network पर, एक incident शुरू करने की कोशिश करता है। किसी staging परीक्षण ने इसे कवर नहीं किया। gate एक ऐसे build को promote करने से भी मना करता है जिसे किसी ने उपयोग नहीं किया, जो “dogfooding” को चुपचाप “हमने इसे आंतरिक रूप से deploy किया और किसी ने इसे नहीं खोला” बनने से रोकता है।

## कब उपयोग करें

- आपका संगठन स्वयं product का एक विश्वसनीय user है: chat, email, source control, CI, observability, दस्तावेज़ीकरण उपकरण, आंतरिक platforms, developer उपकरण।
- आप एक आंतरिक platform या [गोल्डन पाथ](../गोल्डन-पाथ/) बनाते हैं। एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) जो अपनी सर्विसें अपने platform के ज़रिए deploy करती है stream-aligned टीमों से पहले तेज़ किनारे खोजती है।
- गुणवत्ता समस्याएँ वास्तविक स्थितियों (दीर्घजीवी data, अस्थिर networks, वास्तविक कार्यभार) पर निर्भर हैं जिन्हें परीक्षण और staging पुन: उत्पन्न नहीं करते।
- आप आंतरिक users को नए builds तक सस्ते में route कर सकते हैं, उदाहरण के लिए feature toggles या एक pre-release channel के साथ।
- आप चाहते हैं कि निर्माता उपयोगिता ऋण की तात्कालिकता महसूस करें, न कि केवल tickets में इसके बारे में पढ़ें।

## कब उपयोग न करें

- जब आपके कर्मचारी आपके ग्राहकों के ख़राब प्रतिनिधि हैं: अस्पतालों के लिए एक नैदानिक सिस्टम, बच्चों के लिए एक app, या एक ऐसे बाज़ार और भाषा के लिए product जो आपका स्टाफ़ साझा नहीं करता। इसके बजाय वास्तविक users के साथ अनुसंधान, beta programs, और एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) उपयोग करें, और आंतरिक उपयोग को अधिकतम एक मामूली संकेत मानें।
- उपयोगिता परीक्षण के विकल्प के रूप में। अंदरूनी लोगों ने workarounds सीख लिए हैं; उनकी सहनशीलता आपके ग्राहकों की सहनशीलता नहीं।
- जब पूरी कंपनी पर एक अपरिपक्व product थोपना महत्वपूर्ण काम को ख़तरे में डालेगा, उदाहरण के लिए payroll या सुरक्षा निगरानी को एक alpha build पर निर्भर बनाना। ring सीमित करें या एक fallback रखें।
- जब आंतरिक configuration ग्राहकों से इतना भिन्न है (विशेष अनुमतियाँ, आंतरिक networks, unreleased flags) कि आंतरिक सफलता थोड़ा साबित करती है।
- एक राजनीतिक नियम के रूप में जो असंबंधित काम के लिए बेहतर उपकरणों पर प्रतिबंध लगाता है। आप जो product बनाते हैं उसका dogfooding उपयोगी है; सिद्धांत पर हर प्रतिस्पर्धी के product को मना करना नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वास्तविक स्थितियों में दोष खोजता है जिन्हें परीक्षण चूक जाते हैं | कर्मचारी पक्षपाती users हैं: विशेषज्ञ, क्षमाशील, अलग तरह से configured |
| निर्माताओं को घर्षण ठीक करने की सीधी, महसूस की प्रेरणा देता है | अस्थिर builds पूरे संगठन की उत्पादकता पर कर लगाते हैं |
| प्रतिक्रिया loop को सप्ताहों से घंटों तक छोटा करता है | आंतरिक workflows के लिए अनुकूलन करके अंधे धब्बे बना सकता है |
| ग्राहकों के साथ विश्वसनीयता बनाता है (“हम भी इस पर चलते हैं”) | एक घटिया उपकरण का मजबूर अपनाना मनोबल को चोट पहुँचाता है |
| ring वाले, कम-जोखिम rollouts के साथ स्वाभाविक रूप से जुड़ता है | “Not Invented Here” सोच में फिसल सकता है |

केंद्रीय तनाव यथार्थवाद और प्रतिनिधित्व के बीच है। आंतरिक उपयोग जितना वास्तविक हो सकता है उतना है: वास्तविक दाँव, वास्तविक data, वास्तविक निराशा। यह एक बहुत असामान्य आबादी का एक नमूना भी है। आप dogfooding पर जितना अधिक निर्भर होते हैं, उतना अधिक आप वह product बनाने का जोखिम उठाते हैं जो आपके अपने engineers चाहते हैं। दो प्रकार के सबूत अलग रखें: dogfood निष्कर्षों को दोषों और विश्वसनीयता के बारे में मज़बूत सबूत मानें, और ग्राहक किसे महत्व देते हैं इसके बारे में कमज़ोर सबूत। इसे ग्राहक अनुसंधान और production telemetry के साथ जोड़ें, और उन सुविधाओं पर नज़र रखें जिन्हें केवल अंदरूनी लोग माँगते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आंतरिक build को default बनाएँ, opt-in नहीं।** opt-in dogfood rings उत्साही लोगों को आकर्षित करती हैं जो दर्द सहते हैं; default rings मापती हैं कि हर कोई क्या अनुभव करता है।
- **एक निकास द्वार रखें।** आंतरिक users को महत्वपूर्ण काम के लिए स्थिर build पर वापस जाने दें, और rollbacks को एक संकेत के रूप में गिनें।
- **product के अंदर से रिपोर्ट करें।** एक shortcut जो संस्करण, route, platform, और हाल के logs पकड़ता है एक intranet पृष्ठ पर एक form से कहीं अधिक reports पाता है।
- **[not-invented-here](https://en.wikipedia.org/wiki/Not_invented_here) भटकाव पर नज़र रखें।** dogfooding उस पर लागू होता है जो आप बनाते हैं, आपकी कंपनी द्वारा उपयोग हर उपकरण पर नहीं।
- **आंतरिक विशेषाधिकार हटाएँ।** जहाँ संभव हो dogfood accounts को ग्राहक-जैसी अनुमतियों और settings के साथ चलाएँ, वरना आंतरिक सफलता अनुमति और onboarding bugs छिपाएगी।
- **canary releases से अलग करें।** एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) वास्तविक ग्राहकों को एक छोटे जोखिम में डालता है और metrics देखता है; dogfooding पहले आपके अपने लोगों को उजागर करता है और metrics के साथ उनके निर्णय पर निर्भर करता है। कई टीमें दोनों करती हैं, उस क्रम में।
- **dark launches से अलग करें।** एक [डार्क लॉन्च](../डार्क-लॉन्च/) नए कोड पथों को users के लिए अदृश्य रूप से चलाता है; dogfooding दृश्यमान, जानबूझकर उपयोग है।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट: आमतौर पर बताए इतिहास के अनुसार, manager Paul Maritz के 1988 के email “Eating our own Dogfood” ने शब्द को आंतरिक रूप से लोकप्रिय बनाया, और Dave Cutler के तहत Windows NT टीम ने प्रसिद्ध रूप से अपनी machines पर NT के दैनिक builds चलाए, *Showstopper!* में बताई एक कहानी।
- माइक्रोसॉफ़्ट के 1990 के दशक के मध्य में Exchange में आंतरिक email migration ने “Dogfood” codenamed एक परीक्षण परिवेश उपयोग किया।
- ओरेकल ने कहा है कि यह अपने बड़े server बेड़े में Oracle Linux चलाता है।
- ह्यूलेट-पैकार्ड, Mozilla, Apple, और Atari उन संगठनों में हैं जिनके इसका अभ्यास करने की रिपोर्ट है, बाद के दो प्रारंभिक personal computer युग में।
- डोनाल्ड क्नुथ ने TeX की त्रुटियों पर अपने 1989 के लेख में तर्क दिया कि एक सिस्टम के designer को इसका कार्यान्वयनकर्ता और पहला बड़े पैमाने का user भी होना चाहिए, software में विचार का एक प्रारंभिक कथन।

## संबंधित पैटर्न

- [कैनरी रिलीज़](../कैनरी-रिलीज़/): ग्राहक-सामना करने वाली ring जो अक्सर आंतरिक dogfood rings के बाद आती है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): कर्मचारियों को unreleased व्यवहार तक route करने का सामान्य तंत्र।
- [डार्क लॉन्च](../डार्क-लॉन्च/): नए कोड का अदृश्य production अभ्यास, जहाँ dogfooding दृश्यमान, जानबूझकर उपयोग है।
- [गोल्डन पाथ](../गोल्डन-पाथ/): platform टीमों को अपनी सर्विसें उस पथ पर बनानी चाहिए जो वे प्रदान करती हैं।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): वह टीम प्रकार जो अपना पहला ग्राहक होने से सबसे अधिक लाभान्वित होता है।
- [डेवलपर एक्सपीरियंस सर्वे](../डेवलपर-एक्सपीरियंस-सर्वे/): users से पूछता है कि अनुभव कैसा लगता है; dogfooding निर्माताओं को इसे सीधे महसूस करने देता है।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): जब अंदरूनी लोग प्रतिनिधि नहीं हैं तब वास्तविक बाहरी users से सीखना।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): बार-बार, विश्वसनीय releases आंतरिक rings को व्यावहारिक बनाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Eating your own dog food”। <https://en.wikipedia.org/wiki/Eating_your_own_dog_food>
- Warren Harrison, “Eating Your Own Dog Food”, *IEEE Software*, 2006। प्रथा और वाक्यांश की उत्पत्ति पर एक संपादकीय।
- G. Pascal Zachary, *Showstopper! The Breakneck Race to Create Windows NT and the Next Generation at Microsoft*, Free Press, 1994। <https://en.wikipedia.org/wiki/Showstopper!>
- Joel Spolsky, “What is the Work of Dogs in this Country?”, Joel on Software, 2001। <https://www.joelonsoftware.com/2001/05/05/what-is-the-work-of-dogs-in-this-country/>
- Donald E. Knuth, “The Errors of TeX”, *Software: Practice and Experience*, 1989।
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato, “CanaryRelease”, martinfowler.com, 2014। <https://martinfowler.com/bliki/CanaryRelease.html>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
